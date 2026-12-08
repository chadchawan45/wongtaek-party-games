import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  DEFAULT_SITE_CONFIG,
  type AdminPromptRecord,
  type ManagedPromptGame,
  type SiteConfig,
  type VipCodeRecord,
  type VipRedemptionLog,
} from '../src/types/admin.ts';
import type { HeatLevel, LikelyCategory, NeverCategory } from '../src/types/party.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'wongtaek-admin.json');
const STATE_KEY = 'admin_state_v1';

interface PersistedAdminState {
  config: SiteConfig;
  vipCodes: VipCodeRecord[];
  prompts: AdminPromptRecord[];
  redemptions: VipRedemptionLog[];
}

function createInitialConfig(): SiteConfig {
  return {
    ...DEFAULT_SITE_CONFIG,
    stripeVipUrl: process.env.VITE_STRIPE_VIP_URL ?? DEFAULT_SITE_CONFIG.stripeVipUrl,
    supportContact: process.env.VITE_SUPPORT_CONTACT ?? DEFAULT_SITE_CONFIG.supportContact,
  };
}

function getEnvSeedCodes(): string[] {
  const raw = process.env.VIP_CODES ?? 'WONGTAEKVIP';
  return raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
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
      vipCodes: [],
      prompts: [],
      redemptions: [],
    };
    this.loadLocalFileSync();
    this.ensureSeedCodes();
  }

  public get storageMode(): 'postgres' | 'file' {
    return this.mode;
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
      this.state.config = {
        ...createInitialConfig(),
        ...parsed.config,
      };
    }
    if (Array.isArray(parsed.vipCodes)) {
      this.state.vipCodes = parsed.vipCodes;
    }
    if (Array.isArray(parsed.prompts)) {
      this.state.prompts = parsed.prompts;
    }
    if (Array.isArray(parsed.redemptions)) {
      this.state.redemptions = parsed.redemptions.slice(0, 100);
    }
  }

  private ensureSeedCodes(): void {
    const now = new Date().toISOString();
    let changed = false;
    for (const code of getEnvSeedCodes()) {
      if (!this.state.vipCodes.some((c) => c.code === code)) {
        this.state.vipCodes.push({
          code,
          label: 'VIP วงแตก',
          note: 'รหัสเริ่มต้นจากระบบ',
          maxUses: 0,
          usedCount: 0,
          active: true,
          expiresAt: null,
          createdAt: now,
          lastUsedAt: null,
        });
        changed = true;
      }
    }
    if (changed && this.mode === 'file') {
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
    return { ...this.state.config };
  }

  public getPrompts(): AdminPromptRecord[] {
    return [...this.state.prompts];
  }

  public getVipCodes(): VipCodeRecord[] {
    return [...this.state.vipCodes];
  }

  public getRedemptions(): VipRedemptionLog[] {
    return [...this.state.redemptions];
  }

  // ==================== CONFIG ====================
  public async updateConfig(patch: Partial<SiteConfig>): Promise<SiteConfig> {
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
    };

    this.notifyListeners();
    this.schedulePersist();
    await this.writeQueue;
    return this.getConfig();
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

  public async createVipCode(input: {
    code?: string;
    label?: string;
    note?: string;
    maxUses?: number;
    expiresInDays?: number | null;
  }): Promise<{ ok: boolean; record?: VipCodeRecord; message?: string }> {
    await this.ready();
    let code = (input.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = this.generateRandomCode();
        if (!this.state.vipCodes.some((c) => c.code === candidate)) {
          code = candidate;
          break;
        }
      }
    }
    if (code.length < 4 || code.length > 32) {
      return { ok: false, message: 'รหัสต้องมีความยาว 4–32 ตัวอักษร (A-Z, 0-9, -)' };
    }
    if (this.state.vipCodes.some((c) => c.code === code)) {
      return { ok: false, message: `รหัส ${code} มีอยู่ในระบบแล้ว` };
    }

    const days =
      input.expiresInDays !== null && input.expiresInDays !== undefined && Number(input.expiresInDays) > 0
        ? Math.min(3650, Math.round(Number(input.expiresInDays)))
        : null;
    const now = Date.now();
    const record: VipCodeRecord = {
      code,
      label: (input.label ?? 'VIP วงแตก').trim().slice(0, 48) || 'VIP วงแตก',
      note: (input.note ?? '').trim().slice(0, 120),
      maxUses: clampInt(input.maxUses, 1, 0, 100000),
      usedCount: 0,
      active: true,
      expiresAt: days ? new Date(now + days * 86400_000).toISOString() : null,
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
    label?: string;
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
    if (record.expiresAt && Date.now() > Date.parse(record.expiresAt)) {
      log(false, 'รหัสหมดอายุ');
      return { valid: false, message: 'รหัส VIP นี้หมดอายุแล้ว' };
    }
    if (record.maxUses > 0 && record.usedCount >= record.maxUses) {
      log(false, 'ใช้ครบจำนวนครั้งแล้ว');
      return { valid: false, message: 'รหัส VIP นี้ถูกใช้งานครบจำนวนสิทธิ์แล้ว' };
    }

    record.usedCount += 1;
    record.lastUsedAt = new Date().toISOString();
    log(true);
    await this.writeQueue;
    return { valid: true, label: record.label };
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
}

export const adminStore = new AdminStore();
