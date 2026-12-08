import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  DEFAULT_PAYMENT_SECRETS,
  DEFAULT_SITE_CONFIG,
  DEFAULT_VIP_PLANS,
  type AdBannerPlacement,
  type AdBannerRecord,
  type AdminPromptRecord,
  type ManagedPromptGame,
  type PaymentSecretsConfig,
  type PublicAdBanner,
  type SiteConfig,
  type SlipProviderMode,
  type VipCodeRecord,
  type VipOrderRecord,
  type VipPlanConfig,
  type VipPlanId,
  type VipRedemptionLog,
} from '../src/types/admin.ts';
import type { HeatLevel, LikelyCategory, NeverCategory } from '../src/types/party.ts';
import { verifyThaiPaymentSlip } from './slipVerifier.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'wongtaek-admin.json');
const STATE_KEY = 'admin_state_v1';

interface PersistedAdminState {
  config: SiteConfig;
  paymentSecrets: PaymentSecretsConfig;
  vipCodes: VipCodeRecord[];
  orders: VipOrderRecord[];
  usedSlipRefs: string[];
  prompts: AdminPromptRecord[];
  adBanners: AdBannerRecord[];
  redemptions: VipRedemptionLog[];
  seededInitialCodes?: boolean;
}

function createInitialConfig(): SiteConfig {
  return {
    ...DEFAULT_SITE_CONFIG,
    stripeVipUrl: process.env.VITE_STRIPE_VIP_URL ?? DEFAULT_SITE_CONFIG.stripeVipUrl,
    supportContact: process.env.VITE_SUPPORT_CONTACT ?? DEFAULT_SITE_CONFIG.supportContact,
    walletPromptPayId: process.env.WALLET_PROMPTPAY_ID ?? DEFAULT_SITE_CONFIG.walletPromptPayId,
    walletReceiverName: process.env.WALLET_RECEIVER_NAME ?? DEFAULT_SITE_CONFIG.walletReceiverName,
    plans: DEFAULT_VIP_PLANS.map((p) => ({ ...p })),
  };
}

function createInitialPaymentSecrets(): PaymentSecretsConfig {
  const envProvider = (process.env.SLIP_PROVIDER ?? '').trim().toLowerCase();
  const slipProvider: SlipProviderMode =
    envProvider === 'easyslip' || envProvider === 'slipok' ? envProvider : 'manual';
  return {
    ...DEFAULT_PAYMENT_SECRETS,
    slipProvider,
    slipApiKey: process.env.SLIP_API_KEY?.trim() ?? '',
    slipOkBranchId: process.env.SLIPOK_BRANCH_ID?.trim() ?? '',
  };
}

function getEnvSeedCodes(): string[] {
  // If VIP_CODES is explicitly set to empty or NONE, do not seed any default promo code
  if (process.env.VIP_CODES !== undefined) {
    const trimmed = process.env.VIP_CODES.trim();
    if (!trimmed || trimmed.toUpperCase() === 'NONE') return [];
    return trimmed
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
  }
  // In production once ADMIN_PASSWORD is set, avoid auto-seeding a guessable default code
  if (process.env.ADMIN_PASSWORD?.trim()) {
    return [];
  }
  return ['WONGTAEKVIP'];
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizePlans(incoming: unknown, fallback: VipPlanConfig[]): VipPlanConfig[] {
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return fallback.map((p) => ({ ...p }));
  }
  const byId = new Map<string, Partial<VipPlanConfig>>();
  for (const item of incoming) {
    if (item && typeof item === 'object' && typeof (item as VipPlanConfig).id === 'string') {
      byId.set((item as VipPlanConfig).id, item as Partial<VipPlanConfig>);
    }
  }
  return DEFAULT_VIP_PLANS.map((def) => {
    const existing = fallback.find((f) => f.id === def.id) ?? def;
    const patch = byId.get(def.id);
    if (!patch) return { ...existing };
    return {
      id: def.id,
      name:
        typeof patch.name === 'string' && patch.name.trim()
          ? patch.name.trim().slice(0, 40)
          : existing.name,
      subtitle:
        typeof patch.subtitle === 'string'
          ? patch.subtitle.trim().slice(0, 80)
          : existing.subtitle,
      badge:
        typeof patch.badge === 'string' ? patch.badge.trim().slice(0, 24) : existing.badge,
      price: clampInt(patch.price, existing.price, 1, 99999),
      durationDays:
        def.id === 'lifetime'
          ? null
          : clampInt(patch.durationDays, existing.durationDays ?? 1, 1, 3650),
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
    };
  });
}

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeAdImageUrl(raw: string): { ok: boolean; value: string; message?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    if (trimmed.length > 1_300_000) {
      return { ok: false, value: '', message: 'รูปแบนเนอร์มีขนาดใหญ่เกินไป กรุณาใช้รูปขนาดเล็กลง' };
    }
    return { ok: true, value: trimmed };
  }
  const safeUrl = sanitizeHttpUrl(trimmed);
  if (!safeUrl) {
    return { ok: false, value: '', message: 'ลิงก์รูปภาพไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรืออัปโหลดไฟล์รูป)' };
  }
  return { ok: true, value: safeUrl };
}

function normalizePlacement(raw: unknown): AdBannerPlacement {
  if (raw === 'home' || raw === 'game' || raw === 'info' || raw === 'all') return raw;
  return 'all';
}

export class AdminStore {
  private state: PersistedAdminState;
  private pool: pg.Pool | null = null;
  private initPromise: Promise<void> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private mode: 'postgres' | 'file' = 'file';
  private listeners = new Set<() => void>();

  constructor() {
    this.state = {
      config: createInitialConfig(),
      paymentSecrets: createInitialPaymentSecrets(),
      vipCodes: [],
      orders: [],
      usedSlipRefs: [],
      prompts: [],
      adBanners: [],
      redemptions: [],
      seededInitialCodes: false,
    };
    this.loadLocalFileSync();
    this.ensureSeedCodes();
  }

  public get storageMode(): 'postgres' | 'file' {
    return this.mode;
  }

  public isAutoVerifyEnabled(): boolean {
    const s = this.state.paymentSecrets;
    if (s.slipProvider === 'easyslip') return Boolean(s.slipApiKey.trim());
    if (s.slipProvider === 'slipok') {
      return Boolean(s.slipApiKey.trim() && s.slipOkBranchId.trim());
    }
    return false;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  public async ready(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeBackend();
    }
    await this.initPromise;
  }

  private async initializeBackend(): Promise<void> {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    if (!databaseUrl) {
      this.mode = 'file';
      return;
    }

    try {
      const needsSsl =
        !databaseUrl.includes('localhost') &&
        !databaseUrl.includes('127.0.0.1') &&
        !databaseUrl.includes('sslmode=disable');

      const pool = new pg.Pool({
        connectionString: databaseUrl,
        ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
        max: 4,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
      });

      await pool.query(`
        CREATE TABLE IF NOT EXISTS wongtaek_kv (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      const existing = await pool.query<{ value: Partial<PersistedAdminState> }>(
        'SELECT value FROM wongtaek_kv WHERE key = $1',
        [STATE_KEY]
      );

      this.pool = pool;
      this.mode = 'postgres';

      if (existing.rows.length > 0 && existing.rows[0].value) {
        this.mergeLoadedState(existing.rows[0].value);
        this.ensureSeedCodes();
        this.notifyListeners();
      } else {
        await this.persistNow();
      }
      console.log('🗄️  WONG TAEK Admin Store connected to PostgreSQL');
    } catch (err) {
      console.error('⚠️  PostgreSQL connection failed, falling back to local file store:', err);
      this.pool = null;
      this.mode = 'file';
    }
  }

  private loadLocalFileSync(): void {
    try {
      if (!fs.existsSync(DATA_FILE)) return;
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedAdminState>;
      this.mergeLoadedState(parsed);
    } catch {
      // Ignore corrupt/missing local file
    }
  }

  private mergeLoadedState(parsed: Partial<PersistedAdminState>): void {
    if (parsed.config && typeof parsed.config === 'object') {
      const defaults = createInitialConfig();
      this.state.config = {
        ...defaults,
        ...parsed.config,
        plans: sanitizePlans(parsed.config.plans, defaults.plans),
      };
    }
    if (parsed.paymentSecrets && typeof parsed.paymentSecrets === 'object') {
      this.state.paymentSecrets = {
        ...createInitialPaymentSecrets(),
        ...parsed.paymentSecrets,
      };
    }
    if (Array.isArray(parsed.vipCodes)) {
      this.state.vipCodes = parsed.vipCodes.map((c) => ({
        ...c,
        durationDays: c.durationDays ?? null,
        activatedAt: c.activatedAt ?? null,
        activatedExpiresAt: c.activatedExpiresAt ?? null,
        activeSessionToken: c.activeSessionToken ?? null,
        transferCount: c.transferCount ?? 0,
      }));
    }
    if (Array.isArray(parsed.orders)) {
      this.state.orders = parsed.orders.slice(0, 150);
    }
    if (Array.isArray(parsed.usedSlipRefs)) {
      this.state.usedSlipRefs = parsed.usedSlipRefs.slice(0, 2000);
    }
    if (Array.isArray(parsed.prompts)) {
      this.state.prompts = parsed.prompts;
    }
    if (Array.isArray(parsed.adBanners)) {
      this.state.adBanners = parsed.adBanners
        .filter((b) => b && typeof b === 'object' && typeof b.id === 'string' && typeof b.targetUrl === 'string')
        .slice(0, 30)
        .map((b) => ({
          id: b.id,
          title: typeof b.title === 'string' ? b.title.slice(0, 120) : '',
          subtitle: typeof b.subtitle === 'string' ? b.subtitle.slice(0, 180) : '',
          badgeText: typeof b.badgeText === 'string' && b.badgeText.trim() ? b.badgeText.slice(0, 28) : 'สปอนเซอร์',
          ctaText: typeof b.ctaText === 'string' && b.ctaText.trim() ? b.ctaText.slice(0, 28) : 'ดูโปรโมชัน',
          imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl : '',
          targetUrl: sanitizeHttpUrl(b.targetUrl) ?? 'https://wongtaek-party-games.onrender.com/',
          placement: normalizePlacement(b.placement),
          active: typeof b.active === 'boolean' ? b.active : true,
          clicks: typeof b.clicks === 'number' && Number.isFinite(b.clicks) && b.clicks >= 0 ? Math.floor(b.clicks) : 0,
          createdAt: typeof b.createdAt === 'string' ? b.createdAt : new Date().toISOString(),
          lastClickedAt: typeof b.lastClickedAt === 'string' ? b.lastClickedAt : null,
        }));
    }
    if (Array.isArray(parsed.redemptions)) {
      this.state.redemptions = parsed.redemptions.slice(0, 100);
    }
    if (typeof parsed.seededInitialCodes === 'boolean') {
      this.state.seededInitialCodes = parsed.seededInitialCodes;
    } else if (Array.isArray(parsed.vipCodes) && parsed.vipCodes.length > 0) {
      this.state.seededInitialCodes = true;
    }
  }

  private ensureSeedCodes(): void {
    if (this.state.seededInitialCodes) return;
    const now = new Date().toISOString();
    const seedCodes = getEnvSeedCodes();
    for (const code of seedCodes) {
      if (!this.state.vipCodes.some((c) => c.code === code)) {
        this.state.vipCodes.push({
          code,
          label: 'VIP วงแตก (ถาวร)',
          note: 'รหัสเริ่มต้นจากระบบ',
          maxUses: 0,
          usedCount: 0,
          active: true,
          durationDays: null,
          expiresAt: null,
          activatedAt: null,
          activatedExpiresAt: null,
          activeSessionToken: null,
          transferCount: 0,
          createdAt: now,
          lastUsedAt: null,
        });
      }
    }
    this.state.seededInitialCodes = true;
    if (seedCodes.length > 0 && this.mode === 'file') {
      this.schedulePersist();
    }
  }

  private schedulePersist(): void {
    this.writeQueue = this.writeQueue
      .then(() => this.persistNow())
      .catch((err) => {
        console.error('AdminStore persist error:', err);
      });
  }

  private async persistNow(): Promise<void> {
    if (this.pool && this.mode === 'postgres') {
      await this.pool.query(
        `INSERT INTO wongtaek_kv (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [STATE_KEY, JSON.stringify(this.state)]
      );
      return;
    }

    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('Local file store write failed:', err);
    }
  }

  // ==================== READS ====================
  public getConfig(): SiteConfig {
    return {
      ...this.state.config,
      plans: this.state.config.plans.map((p) => ({ ...p })),
    };
  }

  public getPaymentSecrets(): PaymentSecretsConfig {
    return { ...this.state.paymentSecrets };
  }

  public getPrompts(): AdminPromptRecord[] {
    return [...this.state.prompts];
  }

  public getVipCodes(): VipCodeRecord[] {
    return [...this.state.vipCodes];
  }

  public getOrders(): VipOrderRecord[] {
    return [...this.state.orders];
  }

  public getOrderById(id: string): VipOrderRecord | null {
    const found = this.state.orders.find((o) => o.id === id);
    return found ? { ...found } : null;
  }

  public getRedemptions(): VipRedemptionLog[] {
    return [...this.state.redemptions];
  }

  // ==================== CONFIG & PAYMENT SECRETS ====================
  public async updateConfig(
    patch: Partial<SiteConfig>,
    secretsPatch?: Partial<PaymentSecretsConfig>
  ): Promise<{ config: SiteConfig; paymentSecrets: PaymentSecretsConfig }> {
    await this.ready();
    const cur = this.state.config;
    const freeQ = clampInt(patch.freeQuestionLimit, cur.freeQuestionLimit, 5, 100);
    const vipQ = Math.max(freeQ, clampInt(patch.vipQuestionLimit, cur.vipQuestionLimit, 10, 200));
    const freeP = clampInt(patch.freeMaxPlayers, cur.freeMaxPlayers, 2, 16);
    const vipP = Math.max(freeP, clampInt(patch.vipMaxPlayers, cur.vipMaxPlayers, 4, 30));

    this.state.config = {
      freeQuestionLimit: freeQ,
      vipQuestionLimit: vipQ,
      freeMaxPlayers: freeP,
      vipMaxPlayers: vipP,
      vipPriceText:
        typeof patch.vipPriceText === 'string'
          ? patch.vipPriceText.trim().slice(0, 80)
          : cur.vipPriceText,
      stripeVipUrl:
        typeof patch.stripeVipUrl === 'string'
          ? patch.stripeVipUrl.trim().slice(0, 300)
          : cur.stripeVipUrl,
      supportContact:
        typeof patch.supportContact === 'string'
          ? patch.supportContact.trim().slice(0, 140)
          : cur.supportContact,
      announcement:
        typeof patch.announcement === 'string'
          ? patch.announcement.trim().slice(0, 220)
          : cur.announcement,
      walletPromptPayId:
        typeof patch.walletPromptPayId === 'string'
          ? patch.walletPromptPayId.trim().slice(0, 32)
          : cur.walletPromptPayId,
      walletReceiverName:
        typeof patch.walletReceiverName === 'string'
          ? patch.walletReceiverName.trim().slice(0, 80)
          : cur.walletReceiverName,
      walletLabel:
        typeof patch.walletLabel === 'string' && patch.walletLabel.trim()
          ? patch.walletLabel.trim().slice(0, 60)
          : cur.walletLabel,
      plans: patch.plans ? sanitizePlans(patch.plans, cur.plans) : cur.plans,
      adStickyInGame:
        typeof patch.adStickyInGame === 'boolean' ? patch.adStickyInGame : cur.adStickyInGame,
      adInterstitialEnabled:
        typeof patch.adInterstitialEnabled === 'boolean'
          ? patch.adInterstitialEnabled
          : cur.adInterstitialEnabled,
      adInterstitialCooldownSec: clampInt(
        patch.adInterstitialCooldownSec,
        cur.adInterstitialCooldownSec,
        15,
        1800
      ),
      adInterstitialSkipSec: clampInt(patch.adInterstitialSkipSec, cur.adInterstitialSkipSec, 1, 10),
      adLobbyEnabled:
        typeof patch.adLobbyEnabled === 'boolean' ? patch.adLobbyEnabled : cur.adLobbyEnabled,
      adHideForRoomVip:
        typeof patch.adHideForRoomVip === 'boolean'
          ? patch.adHideForRoomVip
          : cur.adHideForRoomVip,
    };

    if (secretsPatch && typeof secretsPatch === 'object') {
      const curSec = this.state.paymentSecrets;
      const provider =
        secretsPatch.slipProvider === 'manual' ||
        secretsPatch.slipProvider === 'easyslip' ||
        secretsPatch.slipProvider === 'slipok'
          ? secretsPatch.slipProvider
          : curSec.slipProvider;
      this.state.paymentSecrets = {
        slipProvider: provider,
        slipApiKey:
          typeof secretsPatch.slipApiKey === 'string'
            ? secretsPatch.slipApiKey.trim().slice(0, 200)
            : curSec.slipApiKey,
        slipOkBranchId:
          typeof secretsPatch.slipOkBranchId === 'string'
            ? secretsPatch.slipOkBranchId.trim().slice(0, 64)
            : curSec.slipOkBranchId,
        verifyReceiverName:
          typeof secretsPatch.verifyReceiverName === 'boolean'
            ? secretsPatch.verifyReceiverName
            : curSec.verifyReceiverName,
      };
    }

    this.notifyListeners();
    this.schedulePersist();
    await this.writeQueue;
    return {
      config: this.getConfig(),
      paymentSecrets: this.getPaymentSecrets(),
    };
  }

  // ==================== VIP CODES ====================
  private generateRandomCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.randomBytes(8);
    let out = 'WT-';
    for (let i = 0; i < 8; i++) {
      if (i === 4) out += '-';
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }

  private allocateUniqueCode(): string {
    for (let attempt = 0; attempt < 30; attempt++) {
      const candidate = this.generateRandomCode();
      if (!this.state.vipCodes.some((c) => c.code === candidate)) {
        return candidate;
      }
    }
    return `WT-${Date.now().toString(36).toUpperCase()}`;
  }

  public async createVipCode(input: {
    code?: string;
    label?: string;
    note?: string;
    maxUses?: number;
    durationDays?: number | null;
    expiresInDays?: number | null;
  }): Promise<{ ok: boolean; record?: VipCodeRecord; message?: string }> {
    await this.ready();
    let code = (input.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) {
      code = this.allocateUniqueCode();
    }
    if (code.length < 4 || code.length > 32) {
      return { ok: false, message: 'รหัสต้องมีความยาว 4–32 ตัวอักษร (A-Z, 0-9, -)' };
    }
    if (this.state.vipCodes.some((c) => c.code === code)) {
      return { ok: false, message: `รหัส ${code} มีอยู่ในระบบแล้ว` };
    }

    const durationDays =
      input.durationDays !== null && input.durationDays !== undefined && Number(input.durationDays) > 0
        ? Math.min(3650, Math.round(Number(input.durationDays)))
        : null;

    const expDays =
      input.expiresInDays !== null && input.expiresInDays !== undefined && Number(input.expiresInDays) > 0
        ? Math.min(3650, Math.round(Number(input.expiresInDays)))
        : null;

    const now = Date.now();
    const defaultLabel = durationDays ? `VIP ${durationDays} วัน` : 'VIP ถาวร';
    const record: VipCodeRecord = {
      code,
      label: (input.label ?? defaultLabel).trim().slice(0, 48) || defaultLabel,
      note: (input.note ?? '').trim().slice(0, 120),
      maxUses: clampInt(input.maxUses, 1, 0, 100000),
      usedCount: 0,
      active: true,
      durationDays,
      expiresAt: expDays ? new Date(now + expDays * 86400_000).toISOString() : null,
      activatedAt: null,
      activatedExpiresAt: null,
      activeSessionToken: null,
      transferCount: 0,
      createdAt: new Date(now).toISOString(),
      lastUsedAt: null,
    };

    this.state.vipCodes.unshift(record);
    this.schedulePersist();
    await this.writeQueue;
    return { ok: true, record };
  }

  public async updateVipCode(
    codeKey: string,
    patch: Partial<Pick<VipCodeRecord, 'active' | 'note' | 'maxUses' | 'label' | 'expiresAt'>>
  ): Promise<VipCodeRecord | null> {
    await this.ready();
    const target = this.state.vipCodes.find((c) => c.code === codeKey.toUpperCase());
    if (!target) return null;

    if (typeof patch.active === 'boolean') target.active = patch.active;
    if (typeof patch.note === 'string') target.note = patch.note.trim().slice(0, 120);
    if (typeof patch.label === 'string' && patch.label.trim()) {
      target.label = patch.label.trim().slice(0, 48);
    }
    if (patch.maxUses !== undefined) {
      target.maxUses = clampInt(patch.maxUses, target.maxUses, 0, 100000);
    }
    if (patch.expiresAt !== undefined) {
      target.expiresAt = patch.expiresAt;
    }

    this.schedulePersist();
    await this.writeQueue;
    return { ...target };
  }

  public async deleteVipCode(codeKey: string): Promise<boolean> {
    await this.ready();
    const upper = codeKey.toUpperCase();
    const before = this.state.vipCodes.length;
    this.state.vipCodes = this.state.vipCodes.filter((c) => c.code !== upper);
    if (this.state.vipCodes.length === before) return false;
    this.schedulePersist();
    await this.writeQueue;
    return true;
  }

  public async verifyAndRedeemVipCode(rawCode: string): Promise<{
    valid: boolean;
    code?: string;
    sessionToken?: string | null;
    transferred?: boolean;
    label?: string;
    durationDays?: number | null;
    expiresAt?: string | null;
    message?: string;
  }> {
    await this.ready();
    const code = rawCode.trim().toUpperCase();
    const log = (success: boolean, reason?: string) => {
      this.state.redemptions.unshift({
        id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: code || '(ว่าง)',
        success,
        reason,
        timestamp: new Date().toISOString(),
      });
      if (this.state.redemptions.length > 80) {
        this.state.redemptions.length = 80;
      }
      this.schedulePersist();
    };

    if (!code) {
      return { valid: false, message: 'กรุณากรอกรหัสปลดล็อก VIP' };
    }

    const record = this.state.vipCodes.find((c) => c.code === code);
    if (!record) {
      log(false, 'ไม่พบรหัส');
      return { valid: false, message: 'รหัส VIP ไม่ถูกต้อง ลองตรวจสอบตัวอักษรอีกครั้ง' };
    }
    if (!record.active) {
      log(false, 'รหัสถูกปิดใช้งาน');
      return { valid: false, message: 'รหัส VIP นี้ถูกปิดใช้งานแล้ว' };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Check locked activation expiry first (prevents extending timed passes by transferring)
    const effectiveExpiry = record.activatedExpiresAt ?? record.expiresAt;
    if (effectiveExpiry && nowMs > Date.parse(effectiveExpiry)) {
      log(false, 'รหัสหมดอายุ');
      return { valid: false, message: 'รหัส VIP นี้หมดอายุแล้ว' };
    }

    // Single-device transferable mode (maxUses === 1):
    // Allows moving the code to a new phone at any time while automatically revoking the previous phone.
    if (record.maxUses === 1) {
      const wasActiveElsewhere = Boolean(record.activeSessionToken || record.usedCount >= 1);
      const newSessionToken = crypto.randomBytes(16).toString('hex');

      if (!record.activatedAt) {
        record.activatedAt = nowIso;
        record.activatedExpiresAt = record.durationDays
          ? new Date(nowMs + record.durationDays * 86400_000).toISOString()
          : record.expiresAt;
      }

      record.activeSessionToken = newSessionToken;
      record.lastUsedAt = nowIso;
      if (wasActiveElsewhere) {
        record.transferCount = (record.transferCount ?? 0) + 1;
        if (record.usedCount < 1) record.usedCount = 1;
      } else {
        record.usedCount = 1;
      }

      log(true, wasActiveElsewhere ? `ย้ายเครื่อง (ครั้งที่ ${record.transferCount})` : undefined);
      await this.writeQueue;
      return {
        valid: true,
        code: record.code,
        sessionToken: newSessionToken,
        transferred: wasActiveElsewhere,
        label: record.label,
        durationDays: record.durationDays,
        expiresAt: record.activatedExpiresAt ?? null,
      };
    }

    // Multi-use / promo code (maxUses === 0 or maxUses > 1)
    if (record.maxUses > 1 && record.usedCount >= record.maxUses) {
      log(false, 'ใช้ครบจำนวนครั้งแล้ว');
      return { valid: false, message: 'รหัส VIP นี้ถูกใช้งานครบจำนวนสิทธิ์แล้ว' };
    }

    record.usedCount += 1;
    record.lastUsedAt = nowIso;

    const grantedExpiresAt = record.durationDays
      ? new Date(nowMs + record.durationDays * 86400_000).toISOString()
      : record.expiresAt;

    log(true);
    await this.writeQueue;
    return {
      valid: true,
      code: record.code,
      sessionToken: null,
      transferred: false,
      label: record.label,
      durationDays: record.durationDays,
      expiresAt: grantedExpiresAt,
    };
  }

  public async checkVipSession(
    rawCode: string,
    sessionToken: string | null
  ): Promise<{
    valid: boolean;
    reason?: 'transferred' | 'disabled' | 'expired' | 'not_found';
    expiresAt?: string | null;
  }> {
    await this.ready();
    const code = rawCode.trim().toUpperCase();
    if (!code) return { valid: false, reason: 'not_found' };

    const record = this.state.vipCodes.find((c) => c.code === code);
    if (!record) return { valid: false, reason: 'not_found' };
    if (!record.active) return { valid: false, reason: 'disabled' };

    const effectiveExpiry = record.activatedExpiresAt ?? record.expiresAt;
    if (effectiveExpiry && Date.now() > Date.parse(effectiveExpiry)) {
      return { valid: false, reason: 'expired' };
    }

    if (record.maxUses === 1) {
      if (!sessionToken || !record.activeSessionToken || record.activeSessionToken !== sessionToken) {
        return { valid: false, reason: 'transferred' };
      }
    }

    return { valid: true, expiresAt: effectiveExpiry ?? null };
  }

  // ==================== VIP WALLET ORDERS ====================
  private issueCodeForOrder(
    order: VipOrderRecord
  ): { vipCode: string; vipSessionToken: string; vipExpiresAt: string | null } {
    const code = this.allocateUniqueCode();
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const vipExpiresAt = order.durationDays
      ? new Date(now + order.durationDays * 86400_000).toISOString()
      : null;

    const codeRec: VipCodeRecord = {
      code,
      label: order.planName,
      note: `ออเดอร์ ${order.planName} (${order.amount}฿)${order.senderName ? ` · ${order.senderName}` : order.customerNote ? ` · ${order.customerNote}` : ''}`,
      maxUses: 1,
      usedCount: 1,
      active: true,
      durationDays: order.durationDays,
      expiresAt: vipExpiresAt,
      activatedAt: nowIso,
      activatedExpiresAt: vipExpiresAt,
      activeSessionToken: sessionToken,
      transferCount: 0,
      createdAt: nowIso,
      lastUsedAt: nowIso,
    };
    this.state.vipCodes.unshift(codeRec);
    this.state.redemptions.unshift({
      id: `rd-${now}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      success: true,
      reason: `ชำระเงิน ${order.amount}฿ (${order.verifyMode})`,
      timestamp: nowIso,
    });
    if (this.state.redemptions.length > 80) {
      this.state.redemptions.length = 80;
    }
    return { vipCode: code, vipSessionToken: sessionToken, vipExpiresAt };
  }

  public async submitVipOrder(input: {
    planId: VipPlanId;
    slipDataUrl: string;
    customerNote?: string;
  }): Promise<{ ok: boolean; order?: VipOrderRecord; message?: string }> {
    await this.ready();
    const plan = this.state.config.plans.find((p) => p.id === input.planId && p.enabled);
    if (!plan) {
      return { ok: false, message: 'ไม่พบแพ็กเกจที่เลือก' };
    }

    const slip = input.slipDataUrl.trim();
    if (!slip.startsWith('data:image/') || slip.length > 1_200_000) {
      return { ok: false, message: 'กรุณาแนบรูปสลิปการโอนเงิน (JPG/PNG/WEBP ขนาดไม่เกิน 1MB)' };
    }

    const nowIso = new Date().toISOString();
    const orderId = `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const customerNote = (input.customerNote ?? '').trim().slice(0, 80);

    // Auto-verify via EasySlip / SlipOK if configured
    if (this.isAutoVerifyEnabled()) {
      const result = await verifyThaiPaymentSlip({
        slipDataUrl: slip,
        expectedAmount: plan.price,
        expectedReceiverName: this.state.config.walletReceiverName,
        secrets: this.state.paymentSecrets,
      });

      if (!result.ok || !result.transRef) {
        return {
          ok: false,
          message: result.errorMessage ?? 'ตรวจสอบสลิปไม่ผ่าน กรุณาลองใหม่อีกครั้ง',
        };
      }

      if (this.state.usedSlipRefs.includes(result.transRef)) {
        return {
          ok: false,
          message: 'สลิปนี้ถูกใช้งานไปแล้ว ไม่สามารถใช้ซ้ำได้',
        };
      }

      const order: VipOrderRecord = {
        id: orderId,
        planId: plan.id,
        planName: plan.name,
        amount: plan.price,
        durationDays: plan.durationDays,
        customerNote,
        slipDataUrl: slip,
        status: 'approved',
        verifyMode: this.state.paymentSecrets.slipProvider,
        transRef: result.transRef,
        verifiedAmount: result.amount ?? plan.price,
        senderName: result.senderName ?? null,
        vipCode: null,
        vipExpiresAt: null,
        rejectReason: null,
        createdAt: nowIso,
        resolvedAt: nowIso,
      };

      const issued = this.issueCodeForOrder(order);
      order.vipCode = issued.vipCode;
      order.vipSessionToken = issued.vipSessionToken;
      order.vipExpiresAt = issued.vipExpiresAt;

      this.state.usedSlipRefs.unshift(result.transRef);
      if (this.state.usedSlipRefs.length > 2000) {
        this.state.usedSlipRefs.length = 2000;
      }
      this.state.orders.unshift(order);
      if (this.state.orders.length > 150) {
        this.state.orders.length = 150;
      }
      this.schedulePersist();
      await this.writeQueue;
      return { ok: true, order };
    }

    // Manual 1-click approval mode (ready immediately with zero third-party fees)
    const pendingOrder: VipOrderRecord = {
      id: orderId,
      planId: plan.id,
      planName: plan.name,
      amount: plan.price,
      durationDays: plan.durationDays,
      customerNote,
      slipDataUrl: slip,
      status: 'pending',
      verifyMode: 'manual',
      transRef: null,
      verifiedAmount: null,
      senderName: null,
      vipCode: null,
      vipExpiresAt: null,
      rejectReason: null,
      createdAt: nowIso,
      resolvedAt: null,
    };

    this.state.orders.unshift(pendingOrder);
    if (this.state.orders.length > 150) {
      this.state.orders.length = 150;
    }
    this.schedulePersist();
    await this.writeQueue;
    return { ok: true, order: pendingOrder };
  }

  public async approveOrder(orderId: string): Promise<VipOrderRecord | null> {
    await this.ready();
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order || order.status !== 'pending') return null;

    const issued = this.issueCodeForOrder(order);
    order.status = 'approved';
    order.vipCode = issued.vipCode;
    order.vipSessionToken = issued.vipSessionToken;
    order.vipExpiresAt = issued.vipExpiresAt;
    order.resolvedAt = new Date().toISOString();

    this.schedulePersist();
    await this.writeQueue;
    return { ...order };
  }

  public async rejectOrder(orderId: string, reason?: string): Promise<VipOrderRecord | null> {
    await this.ready();
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order || order.status !== 'pending') return null;

    order.status = 'rejected';
    order.rejectReason = (reason ?? 'ไม่พบยอดโอนหรือสลิปไม่ถูกต้อง').trim().slice(0, 140);
    order.resolvedAt = new Date().toISOString();

    this.schedulePersist();
    await this.writeQueue;
    return { ...order };
  }

  // ==================== PROMPTS ====================
  public async addPrompt(input: {
    game: ManagedPromptGame;
    text: string;
    promptType?: 'truth' | 'dare';
    level?: HeatLevel;
    neverCategory?: Exclude<NeverCategory, 'all'>;
    likelyCategory?: Exclude<LikelyCategory, 'all'>;
  }): Promise<{ ok: boolean; record?: AdminPromptRecord; message?: string }> {
    await this.ready();
    let text = input.text.trim().slice(0, 240);
    if (!text) return { ok: false, message: 'กรุณาพิมพ์ข้อความคำถาม' };

    if (input.game === 'never-have-i-ever' && !text.startsWith('ฉันไม่เคย')) {
      text = `ฉันไม่เคย... ${text}`;
    }

    const record: AdminPromptRecord = {
      id: `adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      game: input.game,
      text,
      promptType: input.game === 'truth-or-dare' ? input.promptType ?? 'dare' : undefined,
      level: input.game === 'truth-or-dare' ? input.level ?? 'party' : undefined,
      neverCategory:
        input.game === 'never-have-i-ever' ? input.neverCategory ?? 'drinking' : undefined,
      likelyCategory:
        input.game === 'most-likely' ? input.likelyCategory ?? 'party' : undefined,
      createdAt: new Date().toISOString(),
    };

    this.state.prompts.unshift(record);
    this.notifyListeners();
    this.schedulePersist();
    await this.writeQueue;
    return { ok: true, record };
  }

  public async updatePrompt(
    id: string,
    patch: Partial<Omit<AdminPromptRecord, 'id' | 'createdAt'>>
  ): Promise<AdminPromptRecord | null> {
    await this.ready();
    const target = this.state.prompts.find((p) => p.id === id);
    if (!target) return null;

    if (typeof patch.text === 'string' && patch.text.trim()) {
      let clean = patch.text.trim().slice(0, 240);
      if (target.game === 'never-have-i-ever' && !clean.startsWith('ฉันไม่เคย')) {
        clean = `ฉันไม่เคย... ${clean}`;
      }
      target.text = clean;
    }
    if (target.game === 'truth-or-dare') {
      if (patch.promptType) target.promptType = patch.promptType;
      if (patch.level) target.level = patch.level;
    }
    if (target.game === 'never-have-i-ever' && patch.neverCategory) {
      target.neverCategory = patch.neverCategory;
    }
    if (target.game === 'most-likely' && patch.likelyCategory) {
      target.likelyCategory = patch.likelyCategory;
    }

    this.notifyListeners();
    this.schedulePersist();
    await this.writeQueue;
    return { ...target };
  }

  public async deletePrompt(id: string): Promise<boolean> {
    await this.ready();
    const before = this.state.prompts.length;
    this.state.prompts = this.state.prompts.filter((p) => p.id !== id);
    if (this.state.prompts.length === before) return false;
    this.notifyListeners();
    this.schedulePersist();
    await this.writeQueue;
    return true;
  }

  // ==================== AD BANNERS / AFFILIATES ====================
  public getAdBanners(): AdBannerRecord[] {
    return this.state.adBanners.map((b) => ({ ...b }));
  }

  public getPublicAdBanners(): PublicAdBanner[] {
    return this.state.adBanners
      .filter((b) => b.active)
      .map((b) => ({
        id: b.id,
        title: b.title,
        subtitle: b.subtitle,
        badgeText: b.badgeText,
        ctaText: b.ctaText,
        imageUrl: b.imageUrl,
        targetUrl: b.targetUrl,
        placement: b.placement,
      }));
  }

  public async createAdBanner(input: {
    title: string;
    subtitle?: string;
    badgeText?: string;
    ctaText?: string;
    imageUrl?: string;
    targetUrl: string;
    placement?: AdBannerPlacement;
    active?: boolean;
  }): Promise<{ ok: boolean; record?: AdBannerRecord; message?: string }> {
    await this.ready();
    if (this.state.adBanners.length >= 30) {
      return { ok: false, message: 'สร้างป้ายแบนเนอร์ได้สูงสุด 30 รายการ กรุณาลบรายการเก่าออกก่อน' };
    }
    const title = input.title.trim().slice(0, 120);
    if (!title) {
      return { ok: false, message: 'กรุณาใส่ชื่อหรือหัวข้อโฆษณา' };
    }
    const safeTarget = sanitizeHttpUrl(input.targetUrl);
    if (!safeTarget) {
      return { ok: false, message: 'กรุณาใส่ลิงก์ปลายทางที่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)' };
    }
    const imgCheck = sanitizeAdImageUrl(input.imageUrl ?? '');
    if (!imgCheck.ok) {
      return { ok: false, message: imgCheck.message };
    }

    const record: AdBannerRecord = {
      id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      subtitle: (input.subtitle ?? '').trim().slice(0, 180),
      badgeText: (input.badgeText ?? '').trim().slice(0, 28) || 'สปอนเซอร์',
      ctaText: (input.ctaText ?? '').trim().slice(0, 28) || 'ดูโปรโมชัน',
      imageUrl: imgCheck.value,
      targetUrl: safeTarget,
      placement: normalizePlacement(input.placement),
      active: input.active ?? true,
      clicks: 0,
      createdAt: new Date().toISOString(),
      lastClickedAt: null,
    };

    this.state.adBanners.unshift(record);
    this.schedulePersist();
    await this.writeQueue;
    return { ok: true, record: { ...record } };
  }

  public async updateAdBanner(
    id: string,
    patch: {
      title?: string;
      subtitle?: string;
      badgeText?: string;
      ctaText?: string;
      imageUrl?: string;
      targetUrl?: string;
      placement?: AdBannerPlacement;
      active?: boolean;
      resetClicks?: boolean;
    }
  ): Promise<{ ok: boolean; record?: AdBannerRecord; message?: string }> {
    await this.ready();
    const target = this.state.adBanners.find((b) => b.id === id);
    if (!target) return { ok: false, message: 'ไม่พบป้ายแบนเนอร์นี้' };

    if (typeof patch.title === 'string') {
      const clean = patch.title.trim().slice(0, 120);
      if (!clean) return { ok: false, message: 'กรุณาใส่ชื่อหรือหัวข้อโฆษณา' };
      target.title = clean;
    }
    if (typeof patch.subtitle === 'string') {
      target.subtitle = patch.subtitle.trim().slice(0, 180);
    }
    if (typeof patch.badgeText === 'string') {
      target.badgeText = patch.badgeText.trim().slice(0, 28) || 'สปอนเซอร์';
    }
    if (typeof patch.ctaText === 'string') {
      target.ctaText = patch.ctaText.trim().slice(0, 28) || 'ดูโปรโมชัน';
    }
    if (typeof patch.targetUrl === 'string') {
      const safeTarget = sanitizeHttpUrl(patch.targetUrl);
      if (!safeTarget) {
        return { ok: false, message: 'ลิงก์ปลายทางไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)' };
      }
      target.targetUrl = safeTarget;
    }
    if (typeof patch.imageUrl === 'string') {
      const imgCheck = sanitizeAdImageUrl(patch.imageUrl);
      if (!imgCheck.ok) {
        return { ok: false, message: imgCheck.message };
      }
      target.imageUrl = imgCheck.value;
    }
    if (patch.placement !== undefined) {
      target.placement = normalizePlacement(patch.placement);
    }
    if (typeof patch.active === 'boolean') {
      target.active = patch.active;
    }
    if (patch.resetClicks) {
      target.clicks = 0;
      target.lastClickedAt = null;
    }

    this.schedulePersist();
    await this.writeQueue;
    return { ok: true, record: { ...target } };
  }

  public async deleteAdBanner(id: string): Promise<boolean> {
    await this.ready();
    const before = this.state.adBanners.length;
    this.state.adBanners = this.state.adBanners.filter((b) => b.id !== id);
    if (this.state.adBanners.length === before) return false;
    this.schedulePersist();
    await this.writeQueue;
    return true;
  }

  public recordAdBannerClick(id: string): boolean {
    const target = this.state.adBanners.find((b) => b.id === id && b.active);
    if (!target) return false;
    target.clicks += 1;
    target.lastClickedAt = new Date().toISOString();
    this.schedulePersist();
    return true;
  }
}

export const adminStore = new AdminStore();
