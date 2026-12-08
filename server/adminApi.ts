import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  AdBannerPlacement,
  AdminOverviewResponse,
  ManagedPromptGame,
  PaymentSecretsConfig,
  PublicBootstrapResponse,
  SiteConfig,
  VipPlanId,
} from '../src/types/admin.ts';
import type { HeatLevel, LikelyCategory, NeverCategory } from '../src/types/party.ts';
import { adminStore } from './adminStore.ts';
import type { RoomEngine } from './roomEngine.ts';

const DEFAULT_ADMIN_PASSWORD = 'wongtaek2026';
const SESSION_COOKIE_NAME = 'wongtaek_admin_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || DEFAULT_ADMIN_PASSWORD;
}

function isUsingDefaultPassword(): boolean {
  return !process.env.ADMIN_PASSWORD?.trim();
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    `wt-secret-${crypto.createHash('sha256').update(getAdminPassword()).digest('hex')}`
  );
}

function safeEqual(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function signSessionToken(): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const payload = `${expStr}.${nonce}`;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return safeEqual(sig, expectedSig);
}

function parseCookies(req: IncomingMessage): Record<string, string> {
  const raw = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function isAuthenticated(req: IncomingMessage): boolean {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function isHttpsRequest(req: IncomingMessage): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return false;
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: IncomingMessage, maxBytes = 65536): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
      if (body.length > maxBytes) {
        req.destroy();
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve((body ? JSON.parse(body) : {}) as Record<string, unknown>);
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress ?? 'local';
}

function checkLoginRateLimit(ip: string): { allowed: boolean; retryMin?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= 10) {
    return { allowed: false, retryMin: Math.max(1, Math.ceil((entry.resetAt - now) / 60000)) };
  }
  return { allowed: true };
}

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

const VALID_GAMES = new Set<ManagedPromptGame>([
  'truth-or-dare',
  'never-have-i-ever',
  'most-likely',
  'time-bomb',
]);

const VALID_PLANS = new Set<VipPlanId>(['day1', 'day7', 'day30', 'lifetime']);

export function handleBackendApi(
  req: IncomingMessage,
  res: ServerResponse,
  engine: RoomEngine,
  pathnameOverride?: string
): boolean {
  const pathname =
    pathnameOverride ?? new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`).pathname;

  if (
    !pathname.startsWith('/api/public/') &&
    !pathname.startsWith('/api/vip/') &&
    !pathname.startsWith('/api/admin/')
  ) {
    return false;
  }

  void processApi(req, res, engine, pathname).catch((err) => {
    console.error('API route error:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, message: 'เกิดข้อผิดพลาดในเซิร์ฟเวอร์' });
    }
  });
  return true;
}

async function processApi(
  req: IncomingMessage,
  res: ServerResponse,
  engine: RoomEngine,
  pathname: string
): Promise<void> {
  await adminStore.ready();
  const method = (req.method ?? 'GET').toUpperCase();

  // ==================== PUBLIC BOOTSTRAP ====================
  if (pathname === '/api/public/bootstrap' && method === 'GET') {
    const payload: PublicBootstrapResponse = {
      config: adminStore.getConfig(),
      prompts: adminStore.getPrompts(),
      adBanners: adminStore.getPublicAdBanners(),
      autoVerifyEnabled: adminStore.isAutoVerifyEnabled(),
    };
    sendJson(res, 200, payload);
    return;
  }

  // ==================== PUBLIC AD CLICK TRACKING ====================
  if (pathname === '/api/public/ad-click' && method === 'POST') {
    try {
      const body = await readJsonBody(req, 4096);
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      const recorded = id ? adminStore.recordAdBannerClick(id) : false;
      sendJson(res, 200, { ok: recorded });
    } catch {
      sendJson(res, 400, { ok: false });
    }
    return;
  }

  // ==================== VIP VERIFY ====================
  if (pathname === '/api/vip/verify') {
    if (method !== 'POST') {
      sendJson(res, 405, { valid: false, message: 'Method not allowed' });
      return;
    }
    try {
      const body = await readJsonBody(req);
      const code = typeof body.code === 'string' ? body.code : '';
      const result = await adminStore.verifyAndRedeemVipCode(code);
      sendJson(res, 200, result);
    } catch {
      sendJson(res, 400, { valid: false, message: 'ข้อมูลไม่ถูกต้อง' });
    }
    return;
  }

  // ==================== VIP SESSION CHECK (SINGLE ACTIVE DEVICE) ====================
  if (pathname === '/api/vip/session/check' && method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const code = typeof body.code === 'string' ? body.code : '';
      const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken : null;
      const result = await adminStore.checkVipSession(code, sessionToken);
      sendJson(res, 200, result);
    } catch {
      sendJson(res, 400, { valid: false, reason: 'not_found' });
    }
    return;
  }

  // ==================== VIP WALLET ORDER SUBMIT ====================
  if (pathname === '/api/vip/order' && method === 'POST') {
    try {
      const body = await readJsonBody(req, 1_600_000);
      const planId = typeof body.planId === 'string' ? (body.planId as VipPlanId) : null;
      const slipDataUrl = typeof body.slipDataUrl === 'string' ? body.slipDataUrl : '';
      const customerNote = typeof body.customerNote === 'string' ? body.customerNote : '';
      if (!planId || !VALID_PLANS.has(planId)) {
        sendJson(res, 400, { ok: false, message: 'กรุณาเลือกแพ็กเกจ VIP' });
        return;
      }
      const result = await adminStore.submitVipOrder({ planId, slipDataUrl, customerNote });
      if (!result.ok || !result.order) {
        sendJson(res, 400, { ok: false, message: result.message ?? 'ส่งสลิปไม่สำเร็จ' });
        return;
      }
      sendJson(res, 201, {
        ok: true,
        orderId: result.order.id,
        status: result.order.status,
        planName: result.order.planName,
        amount: result.order.amount,
        vipCode: result.order.vipCode,
        vipSessionToken: result.order.vipSessionToken ?? null,
        vipExpiresAt: result.order.vipExpiresAt,
      });
    } catch {
      sendJson(res, 400, { ok: false, message: 'ขนาดไฟล์สลิปใหญ่เกินไปหรือข้อมูลไม่ถูกต้อง' });
    }
    return;
  }

  // ==================== VIP ORDER STATUS POLLING ====================
  const publicOrderMatch = pathname.match(/^\/api\/vip\/order\/([^/]+)$/);
  if (publicOrderMatch && method === 'GET') {
    const orderId = decodeURIComponent(publicOrderMatch[1]);
    const order = adminStore.getOrderById(orderId);
    if (!order) {
      sendJson(res, 404, { ok: false, message: 'ไม่พบคำสั่งซื้อนี้' });
      return;
    }
    sendJson(res, 200, {
      ok: true,
      orderId: order.id,
      status: order.status,
      planName: order.planName,
      amount: order.amount,
      vipCode: order.vipCode,
      vipSessionToken: order.vipSessionToken ?? null,
      vipExpiresAt: order.vipExpiresAt,
      rejectReason: order.rejectReason,
    });
    return;
  }

  // ==================== ADMIN AUTH ====================
  if (pathname === '/api/admin/me' && method === 'GET') {
    sendJson(res, 200, {
      authenticated: isAuthenticated(req),
      storageMode: adminStore.storageMode,
      usingDefaultPassword: isUsingDefaultPassword(),
    });
    return;
  }

  if (pathname === '/api/admin/login' && method === 'POST') {
    const ip = getClientIp(req);
    const rate = checkLoginRateLimit(ip);
    if (!rate.allowed) {
      sendJson(res, 429, {
        ok: false,
        message: `ลองผิดหลายครั้งเกินไป กรุณารออีกประมาณ ${rate.retryMin} นาที`,
      });
      return;
    }
    try {
      const body = await readJsonBody(req);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!safeEqual(password, getAdminPassword())) {
        recordFailedLogin(ip);
        sendJson(res, 401, { ok: false, message: 'รหัสผ่านแอดมินไม่ถูกต้อง' });
        return;
      }
      loginAttempts.delete(ip);
      const token = signSessionToken();
      const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
      sendJson(
        res,
        200,
        {
          ok: true,
          storageMode: adminStore.storageMode,
          usingDefaultPassword: isUsingDefaultPassword(),
        },
        {
          'Set-Cookie': `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secureFlag}`,
        }
      );
    } catch {
      sendJson(res, 400, { ok: false, message: 'ข้อมูลไม่ถูกต้อง' });
    }
    return;
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    sendJson(
      res,
      200,
      { ok: true },
      {
        'Set-Cookie': `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
      }
    );
    return;
  }

  // ==================== PROTECTED ADMIN ROUTES ====================
  if (!isAuthenticated(req)) {
    sendJson(res, 401, { ok: false, message: 'กรุณาเข้าสู่ระบบแอดมินก่อน' });
    return;
  }

  // GET /api/admin/overview
  if (pathname === '/api/admin/overview' && method === 'GET') {
    const rooms = engine.getLiveRoomsSummary();
    const vipCodes = adminStore.getVipCodes();
    const orders = adminStore.getOrders();
    const prompts = adminStore.getPrompts();
    const adBanners = adminStore.getAdBanners();
    const recentRedemptions = adminStore.getRedemptions();
    const now = Date.now();
    const activeVipCodes = vipCodes.filter(
      (c) =>
        c.active &&
        (!c.expiresAt || Date.parse(c.expiresAt) > now) &&
        (c.maxUses === 0 || c.usedCount < c.maxUses)
    ).length;

    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const approvedOrders = orders.filter((o) => o.status === 'approved');
    const totalRevenue = approvedOrders.reduce((sum, o) => sum + o.amount, 0);
    const activeAdBanners = adBanners.filter((b) => b.active).length;
    const totalAdClicks = adBanners.reduce((sum, b) => sum + b.clicks, 0);

    const overview: AdminOverviewResponse = {
      storageMode: adminStore.storageMode,
      usingDefaultPassword: isUsingDefaultPassword(),
      stats: {
        liveRooms: rooms.length,
        onlinePlayers: rooms.reduce((sum, r) => sum + r.connectedCount, 0),
        activeVipCodes,
        totalRedemptions: vipCodes.reduce((sum, c) => sum + c.usedCount, 0),
        adminPromptsCount: prompts.length,
        pendingOrders,
        approvedOrders: approvedOrders.length,
        totalRevenue,
        activeAdBanners,
        totalAdClicks,
      },
      rooms,
      vipCodes,
      orders,
      recentRedemptions: recentRedemptions.slice(0, 20),
      config: adminStore.getConfig(),
      paymentSecrets: adminStore.getPaymentSecrets(),
      prompts,
      adBanners,
    };
    sendJson(res, 200, overview);
    return;
  }

  // POST /api/admin/orders/:id/approve
  const approveMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/approve$/);
  if (approveMatch && method === 'POST') {
    const orderId = decodeURIComponent(approveMatch[1]);
    const approved = await adminStore.approveOrder(orderId);
    if (!approved) {
      sendJson(res, 404, { ok: false, message: 'ไม่พบออเดอร์หรือออเดอร์นี้ถูกจัดการไปแล้ว' });
      return;
    }
    sendJson(res, 200, { ok: true, order: approved });
    return;
  }

  // POST /api/admin/orders/:id/reject
  const rejectMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/reject$/);
  if (rejectMatch && method === 'POST') {
    const orderId = decodeURIComponent(rejectMatch[1]);
    const body = await readJsonBody(req);
    const reason = typeof body.reason === 'string' ? body.reason : undefined;
    const rejected = await adminStore.rejectOrder(orderId, reason);
    if (!rejected) {
      sendJson(res, 404, { ok: false, message: 'ไม่พบออเดอร์หรือออเดอร์นี้ถูกจัดการไปแล้ว' });
      return;
    }
    sendJson(res, 200, { ok: true, order: rejected });
    return;
  }

  // POST /api/admin/vip-codes
  if (pathname === '/api/admin/vip-codes' && method === 'POST') {
    const body = await readJsonBody(req);
    const result = await adminStore.createVipCode({
      code: typeof body.code === 'string' ? body.code : undefined,
      label: typeof body.label === 'string' ? body.label : undefined,
      note: typeof body.note === 'string' ? body.note : undefined,
      maxUses: body.maxUses !== undefined ? Number(body.maxUses) : 1,
      durationDays:
        body.durationDays !== undefined && body.durationDays !== null && body.durationDays !== ''
          ? Number(body.durationDays)
          : null,
      expiresInDays:
        body.expiresInDays !== undefined && body.expiresInDays !== null && body.expiresInDays !== ''
          ? Number(body.expiresInDays)
          : null,
    });
    sendJson(res, result.ok ? 201 : 400, result);
    return;
  }

  // PATCH/DELETE /api/admin/vip-codes/:code
  const vipCodeMatch = pathname.match(/^\/api\/admin\/vip-codes\/([^/]+)$/);
  if (vipCodeMatch) {
    const codeKey = decodeURIComponent(vipCodeMatch[1]);
    if (method === 'PATCH') {
      const body = await readJsonBody(req);
      const updated = await adminStore.updateVipCode(codeKey, {
        active: typeof body.active === 'boolean' ? body.active : undefined,
        note: typeof body.note === 'string' ? body.note : undefined,
        label: typeof body.label === 'string' ? body.label : undefined,
        maxUses: body.maxUses !== undefined ? Number(body.maxUses) : undefined,
        expiresAt:
          body.expiresAt === null || typeof body.expiresAt === 'string'
            ? (body.expiresAt as string | null)
            : undefined,
      });
      if (!updated) {
        sendJson(res, 404, { ok: false, message: 'ไม่พบรหัส VIP นี้' });
        return;
      }
      sendJson(res, 200, { ok: true, record: updated });
      return;
    }
    if (method === 'DELETE') {
      const removed = await adminStore.deleteVipCode(codeKey);
      sendJson(res, removed ? 200 : 404, { ok: removed });
      return;
    }
  }

  // POST /api/admin/rooms/:code/close
  const closeRoomMatch = pathname.match(/^\/api\/admin\/rooms\/([^/]+)\/close$/);
  if (closeRoomMatch && method === 'POST') {
    const code = decodeURIComponent(closeRoomMatch[1]);
    const closed = engine.closeRoomByAdmin(code);
    sendJson(res, closed ? 200 : 404, { ok: closed });
    return;
  }

  // POST /api/admin/rooms/:code/vip
  const vipRoomMatch = pathname.match(/^\/api\/admin\/rooms\/([^/]+)\/vip$/);
  if (vipRoomMatch && method === 'POST') {
    const code = decodeURIComponent(vipRoomMatch[1]);
    const body = await readJsonBody(req);
    const updated = engine.setRoomVipByAdmin(code, Boolean(body.isVip ?? true));
    sendJson(res, updated ? 200 : 404, { ok: updated });
    return;
  }

  // POST /api/admin/prompts
  if (pathname === '/api/admin/prompts' && method === 'POST') {
    const body = await readJsonBody(req);
    const game = typeof body.game === 'string' ? (body.game as ManagedPromptGame) : null;
    if (!game || !VALID_GAMES.has(game)) {
      sendJson(res, 400, { ok: false, message: 'ประเภทเกมไม่ถูกต้อง' });
      return;
    }
    const result = await adminStore.addPrompt({
      game,
      text: typeof body.text === 'string' ? body.text : '',
      promptType:
        body.promptType === 'truth' || body.promptType === 'dare' ? body.promptType : undefined,
      level:
        body.level === 'chill' || body.level === 'party' || body.level === 'spicy'
          ? (body.level as HeatLevel)
          : undefined,
      neverCategory:
        typeof body.neverCategory === 'string'
          ? (body.neverCategory as Exclude<NeverCategory, 'all'>)
          : undefined,
      likelyCategory:
        typeof body.likelyCategory === 'string'
          ? (body.likelyCategory as Exclude<LikelyCategory, 'all'>)
          : undefined,
    });
    sendJson(res, result.ok ? 201 : 400, result);
    return;
  }

  // PUT/DELETE /api/admin/prompts/:id
  const promptMatch = pathname.match(/^\/api\/admin\/prompts\/([^/]+)$/);
  if (promptMatch) {
    const id = decodeURIComponent(promptMatch[1]);
    if (method === 'PUT') {
      const body = await readJsonBody(req);
      const updated = await adminStore.updatePrompt(id, {
        text: typeof body.text === 'string' ? body.text : undefined,
        promptType:
          body.promptType === 'truth' || body.promptType === 'dare' ? body.promptType : undefined,
        level:
          body.level === 'chill' || body.level === 'party' || body.level === 'spicy'
            ? (body.level as HeatLevel)
            : undefined,
        neverCategory:
          typeof body.neverCategory === 'string'
            ? (body.neverCategory as Exclude<NeverCategory, 'all'>)
            : undefined,
        likelyCategory:
          typeof body.likelyCategory === 'string'
            ? (body.likelyCategory as Exclude<LikelyCategory, 'all'>)
            : undefined,
      });
      if (!updated) {
        sendJson(res, 404, { ok: false, message: 'ไม่พบคำถามนี้' });
        return;
      }
      sendJson(res, 200, { ok: true, record: updated });
      return;
    }
    if (method === 'DELETE') {
      const deleted = await adminStore.deletePrompt(id);
      sendJson(res, deleted ? 200 : 404, { ok: deleted });
      return;
    }
  }

  // POST /api/admin/ads
  if (pathname === '/api/admin/ads' && method === 'POST') {
    try {
      const body = await readJsonBody(req, 1_600_000);
      const result = await adminStore.createAdBanner({
        title: typeof body.title === 'string' ? body.title : '',
        subtitle: typeof body.subtitle === 'string' ? body.subtitle : '',
        badgeText: typeof body.badgeText === 'string' ? body.badgeText : '',
        ctaText: typeof body.ctaText === 'string' ? body.ctaText : '',
        imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : '',
        targetUrl: typeof body.targetUrl === 'string' ? body.targetUrl : '',
        placement:
          body.placement === 'home' ||
          body.placement === 'game' ||
          body.placement === 'info' ||
          body.placement === 'all'
            ? (body.placement as AdBannerPlacement)
            : 'all',
        active: typeof body.active === 'boolean' ? body.active : true,
      });
      sendJson(res, result.ok ? 201 : 400, result);
    } catch {
      sendJson(res, 400, { ok: false, message: 'ขนาดข้อมูลรูปภาพใหญ่เกินไปหรือข้อมูลไม่ถูกต้อง' });
    }
    return;
  }

  // PUT/DELETE /api/admin/ads/:id
  const adMatch = pathname.match(/^\/api\/admin\/ads\/([^/]+)$/);
  if (adMatch) {
    const id = decodeURIComponent(adMatch[1]);
    if (method === 'PUT') {
      try {
        const body = await readJsonBody(req, 1_600_000);
        const result = await adminStore.updateAdBanner(id, {
          title: typeof body.title === 'string' ? body.title : undefined,
          subtitle: typeof body.subtitle === 'string' ? body.subtitle : undefined,
          badgeText: typeof body.badgeText === 'string' ? body.badgeText : undefined,
          ctaText: typeof body.ctaText === 'string' ? body.ctaText : undefined,
          imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
          targetUrl: typeof body.targetUrl === 'string' ? body.targetUrl : undefined,
          placement:
            body.placement === 'home' ||
            body.placement === 'game' ||
            body.placement === 'info' ||
            body.placement === 'all'
              ? (body.placement as AdBannerPlacement)
              : undefined,
          active: typeof body.active === 'boolean' ? body.active : undefined,
          resetClicks: Boolean(body.resetClicks),
        });
        sendJson(res, result.ok ? 200 : 400, result);
      } catch {
        sendJson(res, 400, { ok: false, message: 'ข้อมูลไม่ถูกต้องหรือรูปภาพใหญ่เกินไป' });
      }
      return;
    }
    if (method === 'DELETE') {
      const deleted = await adminStore.deleteAdBanner(id);
      sendJson(res, deleted ? 200 : 404, { ok: deleted });
      return;
    }
  }

  // PUT /api/admin/config
  if (pathname === '/api/admin/config' && method === 'PUT') {
    const body = await readJsonBody(req);
    const configPatch = (body.config ?? body) as Partial<SiteConfig>;
    const secretsPatch = body.paymentSecrets as Partial<PaymentSecretsConfig> | undefined;
    const updated = await adminStore.updateConfig(configPatch, secretsPatch);
    engine.syncConfigToRooms();
    sendJson(res, 200, {
      ok: true,
      config: updated.config,
      paymentSecrets: updated.paymentSecrets,
    });
    return;
  }

  sendJson(res, 404, { ok: false, message: 'ไม่พบ API ที่ร้องขอ' });
}
