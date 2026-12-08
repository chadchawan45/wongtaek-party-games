import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Megaphone,
  Pause,
  Pencil,
  Play,
  Plus,
  Radio,
  Receipt,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdminOverviewResponse,
  AdminPromptRecord,
  ManagedPromptGame,
  PaymentSecretsConfig,
  SiteConfig,
  SlipProviderMode,
  VipCodeRecord,
  VipOrderRecord,
} from '../types/admin';
import type { HeatLevel, LikelyCategory, NeverCategory } from '../types/party';
import { DEFAULT_TRUTH_OR_DARE, HEAT_LEVEL_META } from '../data/truthOrDareData';
import { DEFAULT_NEVER_PROMPTS, NEVER_CATEGORIES } from '../data/neverHaveIEverData';
import { LIKELY_CATEGORIES, MOST_LIKELY_PROMPTS } from '../data/mostLikelyData';
import { TIME_BOMB_CATEGORIES } from '../data/timeBombData';
import { useVip } from '../context/VipContext';
import { detectPromptPayType } from '../utils/promptPayQr';
import { CopyButton } from './CopyButton';
import { NativeDialog } from './NativeDialog';
import { AdminAdManagerTab } from './AdminAdManagerTab';
import { soundEngine } from '../utils/sound';

interface AdminDashboardProps {
  onBackHome: () => void;
}

type AdminTabId = 'overview' | 'orders' | 'vip' | 'prompts' | 'ads' | 'settings';

const ADMIN_TABS: { id: AdminTabId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'ภาพรวม', icon: <Radio size={15} aria-hidden="true" /> },
  { id: 'orders', label: 'ออเดอร์ & สลิป', icon: <Receipt size={15} aria-hidden="true" /> },
  { id: 'vip', label: 'รหัส VIP', icon: <KeyRound size={15} aria-hidden="true" /> },
  { id: 'prompts', label: 'คลังคำถาม', icon: <Layers size={15} aria-hidden="true" /> },
  { id: 'ads', label: 'โฆษณา & แบนเนอร์', icon: <Megaphone size={15} aria-hidden="true" /> },
  { id: 'settings', label: 'ตั้งค่า & วอเล็ท', icon: <Settings size={15} aria-hidden="true" /> },
];

const GAME_LABELS: Record<string, string> = {
  lobby: 'ล็อบบี้',
  ohana: 'ไพ่วงแตก',
  spyfall: 'สายลับในวง',
  'truth-or-dare': 'กล้าหรือท้า',
  'never-have-i-ever': 'ไม่เคย...เลย',
  'most-likely': 'ใครมีแนวโน้มสุด',
  'time-bomb': 'ระเบิดเวลา',
  'party-wheel': 'วงล้อวัดดวง',
};

const PROMPT_GAMES: { id: ManagedPromptGame; label: string; builtInCount: number }[] = [
  { id: 'truth-or-dare', label: 'กล้าหรือท้า', builtInCount: DEFAULT_TRUTH_OR_DARE.length },
  { id: 'never-have-i-ever', label: 'ไม่เคย...เลย', builtInCount: DEFAULT_NEVER_PROMPTS.length },
  { id: 'most-likely', label: 'ใครมีแนวโน้มสุด', builtInCount: MOST_LIKELY_PROMPTS.length },
  { id: 'time-bomb', label: 'ระเบิดเวลา', builtInCount: TIME_BOMB_CATEGORIES.length },
];

function formatShortDate(iso: string | null): string {
  if (!iso) return 'ถาวร';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function getVipCodeStatus(rec: VipCodeRecord): { text: string; tone: 'emerald' | 'amber' | 'rose' } {
  if (!rec.active) return { text: 'ปิดใช้งาน', tone: 'rose' };
  const effectiveExp = rec.activatedExpiresAt ?? rec.expiresAt;
  if (effectiveExp && Date.now() > Date.parse(effectiveExp)) {
    return { text: 'หมดอายุ', tone: 'rose' };
  }
  if (rec.maxUses === 1) {
    return rec.activeSessionToken
      ? { text: 'กำลังใช้งาน (1 เครื่อง)', tone: 'emerald' }
      : { text: 'พร้อมใช้งาน', tone: 'emerald' };
  }
  if (rec.maxUses > 1 && rec.usedCount >= rec.maxUses) {
    return { text: 'ครบสิทธิ์', tone: 'amber' };
  }
  return { text: 'ใช้งานได้', tone: 'emerald' };
}

export const AdminDashboard: React.FC<AdminDashboardProps> = () => {
  const { refreshPublicBootstrap } = useVip();

  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Order slip preview dialog
  const [previewOrder, setPreviewOrder] = useState<VipOrderRecord | null>(null);
  const [orderActionId, setOrderActionId] = useState<string | null>(null);

  // VIP generator form
  const [newCode, setNewCode] = useState('');
  const [newCodeNote, setNewCodeNote] = useState('');
  const [newCodeMaxUses, setNewCodeMaxUses] = useState<number>(1);
  const [newCodeDurationDays, setNewCodeDurationDays] = useState<string>('1');
  const [vipBusy, setVipBusy] = useState(false);

  // Prompt manager form
  const [promptGame, setPromptGame] = useState<ManagedPromptGame>('truth-or-dare');
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [promptText, setPromptText] = useState('');
  const [promptType, setPromptType] = useState<'truth' | 'dare'>('dare');
  const [promptLevel, setPromptLevel] = useState<HeatLevel>('party');
  const [promptNeverCat, setPromptNeverCat] = useState<Exclude<NeverCategory, 'all'>>('drinking');
  const [promptLikelyCat, setPromptLikelyCat] = useState<Exclude<LikelyCategory, 'all'>>('party');
  const [promptBusy, setPromptBusy] = useState(false);

  // Settings form
  const [configDraft, setConfigDraft] = useState<SiteConfig | null>(null);
  const [secretsDraft, setSecretsDraft] = useState<PaymentSecretsConfig | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const tabRefs = useRef<Partial<Record<AdminTabId, HTMLButtonElement | null>>>({});
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as AdminOverviewResponse;
      setOverview(data);
      setConfigDraft((prev) => prev ?? data.config);
      setSecretsDraft((prev) => prev ?? data.paymentSecrets);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch('/api/admin/me', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { authenticated?: boolean }) => {
        if (!active) return;
        const isAuthed = Boolean(data.authenticated);
        setAuthenticated(isAuthed);
        setAuthChecked(true);
        if (isAuthed) {
          void loadOverview();
        }
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (res.ok && data.ok) {
        soundEngine.playSuccess();
        setPassword('');
        setAuthenticated(true);
        await loadOverview();
      } else {
        setLoginError(data.message ?? 'รหัสผ่านไม่ถูกต้อง');
      }
    } catch {
      setLoginError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    soundEngine.playTap();
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setOverview(null);
    setConfigDraft(null);
    setSecretsDraft(null);
  };

  const selectTab = (next: AdminTabId) => {
    soundEngine.playTap();
    setActiveTab(next);
    const el = tabRefs.current[next];
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let targetIdx: number | null = null;
    if (e.key === 'ArrowRight') targetIdx = (idx + 1) % ADMIN_TABS.length;
    else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    else if (e.key === 'Home') targetIdx = 0;
    else if (e.key === 'End') targetIdx = ADMIN_TABS.length - 1;
    if (targetIdx !== null) {
      e.preventDefault();
      const nextTab = ADMIN_TABS[targetIdx].id;
      selectTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  // ==================== ORDER ACTIONS ====================
  const handleApproveOrder = async (orderId: string) => {
    setOrderActionId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/approve`, {
        method: 'POST',
      });
      const data = (await res.json()) as { ok?: boolean; order?: VipOrderRecord };
      if (data.ok && data.order) {
        soundEngine.playSuccess();
        showToast(`อนุมัติแล้ว! ออกรหัส ${data.order.vipCode ?? ''} ส่งลูกค้าอัตโนมัติ`);
        setPreviewOrder(null);
        await loadOverview();
      }
    } finally {
      setOrderActionId(null);
    }
  };

  const handleRejectOrder = async (orderId: string) => {
    setOrderActionId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'ไม่พบยอดโอนหรือสลิปไม่ตรงกับแพ็กเกจ' }),
      });
      if (res.ok) {
        soundEngine.playTap();
        showToast('ปฏิเสธออเดอร์แล้ว');
        setPreviewOrder(null);
        await loadOverview();
      }
    } finally {
      setOrderActionId(null);
    }
  };

  // ==================== VIP CODE ACTIONS ====================
  const handleCreateVipCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setVipBusy(true);
    try {
      const durationDays = newCodeDurationDays ? Number(newCodeDurationDays) : null;
      const res = await fetch('/api/admin/vip-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newCode.trim() || undefined,
          note: newCodeNote.trim(),
          maxUses: newCodeMaxUses,
          durationDays,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; record?: VipCodeRecord; message?: string };
      if (data.ok && data.record) {
        soundEngine.playSuccess();
        setNewCode('');
        setNewCodeNote('');
        showToast(`สร้างรหัส ${data.record.code} แล้ว`);
        await loadOverview();
      } else {
        showToast(data.message ?? 'สร้างรหัสไม่สำเร็จ');
      }
    } finally {
      setVipBusy(false);
    }
  };

  const handleToggleVipCode = async (rec: VipCodeRecord) => {
    soundEngine.playTap();
    await fetch(`/api/admin/vip-codes/${encodeURIComponent(rec.code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !rec.active }),
    });
    showToast(rec.active ? `ปิดใช้งาน ${rec.code} แล้ว` : `เปิดใช้งาน ${rec.code} แล้ว`);
    await loadOverview();
  };

  const handleDeleteVipCode = async (code: string) => {
    soundEngine.playTap();
    await fetch(`/api/admin/vip-codes/${encodeURIComponent(code)}`, { method: 'DELETE' });
    showToast(`ลบรหัส ${code} แล้ว`);
    await loadOverview();
  };

  // ==================== ROOM ACTIONS ====================
  const handleCloseRoom = async (code: string) => {
    soundEngine.playTap();
    await fetch(`/api/admin/rooms/${encodeURIComponent(code)}/close`, { method: 'POST' });
    showToast(`ปิดห้อง #${code} เรียบร้อย`);
    await loadOverview();
  };

  const handleToggleRoomVip = async (code: string, nextVip: boolean) => {
    soundEngine.playSuccess();
    await fetch(`/api/admin/rooms/${encodeURIComponent(code)}/vip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isVip: nextVip }),
    });
    showToast(nextVip ? `อัปเกรดห้อง #${code} เป็น VIP แล้ว` : `ปรับห้อง #${code} กลับโหมดฟรี`);
    await loadOverview();
  };

  // ==================== PROMPT ACTIONS ====================
  const handleSavePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) return;
    setPromptBusy(true);
    try {
      const payload = {
        game: promptGame,
        text: promptText.trim(),
        promptType: promptGame === 'truth-or-dare' ? promptType : undefined,
        level: promptGame === 'truth-or-dare' ? promptLevel : undefined,
        neverCategory: promptGame === 'never-have-i-ever' ? promptNeverCat : undefined,
        likelyCategory: promptGame === 'most-likely' ? promptLikelyCat : undefined,
      };
      const url = editingPromptId
        ? `/api/admin/prompts/${encodeURIComponent(editingPromptId)}`
        : '/api/admin/prompts';
      const method = editingPromptId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (data.ok) {
        soundEngine.playSuccess();
        setPromptText('');
        setEditingPromptId(null);
        showToast(editingPromptId ? 'แก้ไขคำถามเรียบร้อย' : 'เพิ่มคำถามลงคลังเกมแล้ว');
        await Promise.all([loadOverview(), refreshPublicBootstrap()]);
      } else {
        showToast(data.message ?? 'บันทึกไม่สำเร็จ');
      }
    } finally {
      setPromptBusy(false);
    }
  };

  const startEditPrompt = (item: AdminPromptRecord) => {
    soundEngine.playTap();
    setPromptGame(item.game);
    setEditingPromptId(item.id);
    setPromptText(item.text);
    if (item.promptType) setPromptType(item.promptType);
    if (item.level) setPromptLevel(item.level);
    if (item.neverCategory) setPromptNeverCat(item.neverCategory);
    if (item.likelyCategory) setPromptLikelyCat(item.likelyCategory);
  };

  const handleDeletePrompt = async (id: string) => {
    soundEngine.playTap();
    await fetch(`/api/admin/prompts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (editingPromptId === id) {
      setEditingPromptId(null);
      setPromptText('');
    }
    showToast('ลบคำถามแล้ว');
    await Promise.all([loadOverview(), refreshPublicBootstrap()]);
  };

  // ==================== SETTINGS ACTIONS ====================
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configDraft || !secretsDraft) return;
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: configDraft,
          paymentSecrets: secretsDraft,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        config?: SiteConfig;
        paymentSecrets?: PaymentSecretsConfig;
      };
      if (data.ok && data.config) {
        soundEngine.playSuccess();
        setConfigDraft(data.config);
        if (data.paymentSecrets) setSecretsDraft(data.paymentSecrets);
        showToast('บันทึกการตั้งค่าเว็บและวอเล็ทแล้ว (มีผลทันที)');
        await Promise.all([loadOverview(), refreshPublicBootstrap()]);
      }
    } finally {
      setSavingConfig(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="surface-card" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>กำลังตรวจสอบสิทธิ์ผู้ดูแลระบบ...</p>
      </div>
    );
  }

  // ==================== LOGIN SCREEN ====================
  if (!authenticated) {
    return (
      <section className="admin-login-card surface-card" aria-labelledby="admin-login-heading">
        <div className="admin-login-head">
          <span
            className="vector-avatar"
            style={{
              inlineSize: '3rem',
              blockSize: '3rem',
              background: 'linear-gradient(135deg, #ffb703, #f48c06)',
              color: '#160d00',
            }}
          >
            <ShieldCheck size={24} aria-hidden="true" />
          </span>
          <div>
            <h1 id="admin-login-heading" className="game-page-title">
              ระบบหลังบ้าน WONG TAEK
            </h1>
            <p className="game-page-sub">กรอกรหัสผ่านผู้ดูแลเพื่อจัดการออเดอร์, รหัส VIP และคำถาม</p>
          </div>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'grid', gap: '0.85rem' }}>
          <input
            type="text"
            name="username"
            autoComplete="username"
            value="admin"
            readOnly
            hidden
            aria-hidden="true"
            tabIndex={-1}
          />
          <div className="validated-field">
            <label htmlFor="admin-password" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
              รหัสผ่านแอดมิน
            </label>
            <div className="field-row">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                className="text-input"
                placeholder="กรอกรหัสผ่านผู้ดูแล..."
                value={password}
                onChange={(e) => {
                  setLoginError(null);
                  setPassword(e.target.value);
                }}
              />
              <button
                type="button"
                className="nav-pill icon-only"
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {loginError ? (
            <div role="alert" className="rule-chip rule-chip-danger" style={{ whiteSpace: 'normal', padding: '0.55rem 0.85rem' }}>
              <Lock size={14} aria-hidden="true" />
              <span>{loginError}</span>
            </div>
          ) : null}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loginBusy || !password}>
            <ShieldCheck size={18} aria-hidden="true" />
            <span>{loginBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบแอดมิน'}</span>
          </button>
        </form>
      </section>
    );
  }

  const filteredPrompts = (overview?.prompts ?? []).filter((p) => p.game === promptGame);
  const currentPromptGameMeta = PROMPT_GAMES.find((g) => g.id === promptGame) ?? PROMPT_GAMES[0];
  const pendingOrdersCount = overview?.stats.pendingOrders ?? 0;
  const detectedWalletKind = configDraft ? detectPromptPayType(configDraft.walletPromptPayId) : null;

  return (
    <div className="admin-shell">
      {/* Header Bar */}
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <span
            className="vector-avatar"
            style={{
              inlineSize: '2.35rem',
              blockSize: '2.35rem',
              background: 'linear-gradient(135deg, #ffb703, #f48c06)',
              color: '#160d00',
            }}
          >
            <Sliders size={18} aria-hidden="true" />
          </span>
          <div>
            <h1 className="game-page-title">หลังบ้านวงแตก</h1>
            <div className="admin-storage-meta">
              {overview?.storageMode === 'postgres' ? (
                <>
                  <Database size={12} color="#34d399" aria-hidden="true" />
                  <span>PostgreSQL (เก็บข้อมูลถาวร)</span>
                </>
              ) : (
                <>
                  <HardDrive size={12} color="#ffd166" aria-hidden="true" />
                  <span>ไฟล์ในเครื่อง (ใส่ DATABASE_URL เพื่อให้ถาวร)</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="nav-controls">
          <button
            type="button"
            className="nav-pill icon-only"
            aria-label="รีเฟรชข้อมูล"
            onClick={() => {
              soundEngine.playTap();
              void loadOverview();
            }}
          >
            <RefreshCw size={16} aria-hidden="true" className={loadingOverview ? 'spin-icon' : ''} />
          </button>
          <button
            type="button"
            className="nav-pill icon-only"
            style={{ color: '#ff85b3' }}
            aria-label="ออกจากระบบแอดมิน"
            onClick={() => void handleLogout()}
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {overview?.usingDefaultPassword ? (
        <div className="admin-alert-bar" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            กำลังใช้รหัสผ่านเริ่มต้น — แนะนำตั้งค่าตัวแปร <code>ADMIN_PASSWORD</code> บน Render Environment
          </span>
        </div>
      ) : null}

      {/* Accessible Single-Row Scrollable Tablist */}
      <div role="tablist" aria-label="เมนูระบบหลังบ้าน" className="admin-tablist">
        {ADMIN_TABS.map((tab, idx) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`admin-tab-${tab.id}`}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className="admin-tab-btn"
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.id === 'orders' && pendingOrdersCount > 0 ? (
                <span className="admin-tab-badge">{pendingOrdersCount}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & LIVE ROOMS */}
      {activeTab === 'overview' ? (
        <section role="tabpanel" aria-labelledby="admin-tab-overview" className="admin-panel-stack">
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">ยอดขาย VIP รวม</span>
              <strong className="admin-kpi-value" style={{ color: '#ffd166' }}>
                {overview?.stats.totalRevenue ?? 0}฿
              </strong>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">สลิปรออนุมัติ</span>
              <strong className="admin-kpi-value" style={{ color: '#ff7ab0' }}>
                {pendingOrdersCount}
              </strong>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">ห้องออนไลน์สด</span>
              <strong className="admin-kpi-value" style={{ color: '#22d3ee' }}>
                {overview?.stats.liveRooms ?? 0}
              </strong>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">ผู้เล่นในห้องสด</span>
              <strong className="admin-kpi-value" style={{ color: '#34d399' }}>
                {overview?.stats.onlinePlayers ?? 0}
              </strong>
            </div>
          </div>

          <div className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <div className="hub-section-row">
              <h2 id="live-rooms-caption" className="hub-section-title">
                ห้องที่กำลังเปิดเล่นอยู่ตอนนี้
              </h2>
              <span className="hub-section-count">{overview?.rooms.length ?? 0} ห้อง</span>
            </div>

            {overview && overview.rooms.length > 0 ? (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="live-rooms-caption"
                className="admin-table-wrap"
              >
                <table className="admin-table admin-rooms-table">
                  <caption className="sr-only">รายการห้องออนไลน์สด</caption>
                  <thead>
                    <tr>
                      <th scope="col">เลขห้อง</th>
                      <th scope="col">เกมปัจจุบัน</th>
                      <th scope="col">ผู้เล่น</th>
                      <th scope="col">สถานะ</th>
                      <th scope="col">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.rooms.map((r) => (
                      <tr key={r.code}>
                        <th scope="row">
                          <span style={{ fontFamily: 'var(--font-display)', letterSpacing: '0.06em' }}>
                            #{r.code}
                          </span>{' '}
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                            ({r.hostName})
                          </span>
                        </th>
                        <td>{GAME_LABELS[r.activeGame] ?? r.activeGame}</td>
                        <td>
                          {r.connectedCount}/{r.memberCount} (สูงสุด {r.maxMembers})
                        </td>
                        <td>
                          <span className={`rule-chip ${r.isVip ? 'rule-chip-amber' : ''}`}>
                            {r.isVip ? 'VIP' : 'ฟรี'}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className={`btn btn-sm ${r.isVip ? 'btn-secondary' : 'btn-primary'}`}
                              onClick={() => void handleToggleRoomVip(r.code, !r.isVip)}
                            >
                              <Crown size={13} aria-hidden="true" />
                              {r.isVip ? 'ลดเป็นฟรี' : 'ให้ VIP'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-rose btn-sm"
                              onClick={() => void handleCloseRoom(r.code)}
                            >
                              <X size={13} aria-hidden="true" />
                              ปิดห้อง
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                ยังไม่มีห้องออนไลน์เปิดอยู่ในขณะนี้
              </p>
            )}
          </div>

          <div className="surface-card" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="hub-section-title">ประวัติการกรอกรหัส VIP ล่าสุด</h2>
            {overview && overview.recentRedemptions.length > 0 ? (
              <div style={{ display: 'grid', gap: '0.4rem' }}>
                {overview.recentRedemptions.slice(0, 10).map((log) => (
                  <div key={log.id} className="admin-log-row">
                    <span className="inline-player-tag">
                      <span className={`rule-chip ${log.success ? 'rule-chip-cyan' : 'rule-chip-danger'}`}>
                        {log.success ? 'สำเร็จ' : 'ไม่ผ่าน'}
                      </span>
                      <strong style={{ fontFamily: 'monospace' }}>{log.code}</strong>
                      {log.reason ? (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          ({log.reason})
                        </span>
                      ) : null}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {formatShortDate(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                ยังไม่มีประวัติการกรอกรหัส VIP
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 2: ORDERS & SLIPS */}
      {activeTab === 'orders' ? (
        <section role="tabpanel" aria-labelledby="admin-tab-orders" className="admin-panel-stack">
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">ยอดขายรวม</span>
              <strong className="admin-kpi-value" style={{ color: '#ffd166' }}>
                {overview?.stats.totalRevenue ?? 0}฿
              </strong>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">รอตรวจสอบ</span>
              <strong className="admin-kpi-value" style={{ color: '#ff7ab0' }}>
                {overview?.stats.pendingOrders ?? 0}
              </strong>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">อนุมัติแล้ว</span>
              <strong className="admin-kpi-value" style={{ color: '#34d399' }}>
                {overview?.stats.approvedOrders ?? 0}
              </strong>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">โหมดตรวจสลิป</span>
              <strong className="admin-kpi-value" style={{ fontSize: '1.05rem', color: '#22d3ee' }}>
                {overview?.paymentSecrets.slipProvider === 'easyslip'
                  ? 'EasySlip'
                  : overview?.paymentSecrets.slipProvider === 'slipok'
                    ? 'SlipOK'
                    : 'อนุมัติ 1 คลิก'}
              </strong>
            </div>
          </div>

          <div className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <div className="hub-section-row">
              <h2 className="hub-section-title">รายการแจ้งโอน &amp; สลิปทั้งหมด</h2>
              <span className="hub-section-count">{overview?.orders.length ?? 0} รายการ</span>
            </div>

            {overview && overview.orders.length > 0 ? (
              <div className="admin-orders-grid">
                {overview.orders.map((ord) => (
                  <div key={ord.id} className="admin-order-card">
                    <button
                      type="button"
                      className="admin-slip-thumb-btn"
                      aria-label="ดูรูปสลิปขนาดเต็ม"
                      onClick={() => setPreviewOrder(ord)}
                    >
                      <img src={ord.slipDataUrl} alt="สลิปโอนเงิน" className="admin-slip-thumb" />
                    </button>

                    <div style={{ display: 'grid', gap: '0.3rem', minInlineSize: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <strong>
                          {ord.planName} · {ord.amount}฿
                        </strong>
                        <span
                          className={`rule-chip ${
                            ord.status === 'approved'
                              ? 'rule-chip-cyan'
                              : ord.status === 'rejected'
                                ? 'rule-chip-danger'
                                : 'rule-chip-amber'
                          }`}
                        >
                          {ord.status === 'approved'
                            ? 'อนุมัติแล้ว'
                            : ord.status === 'rejected'
                              ? 'ปฏิเสธ'
                              : 'รออนุมัติ'}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatShortDate(ord.createdAt)}
                        {ord.customerNote ? ` · ${ord.customerNote}` : ''}
                        {ord.senderName ? ` · ผู้โอน: ${ord.senderName}` : ''}
                      </div>

                      {ord.vipCode ? (
                        <div style={{ fontSize: '0.82rem', color: '#ffd166' }}>
                          ออกรหัส: <code style={{ fontWeight: 700 }}>{ord.vipCode}</code>
                        </div>
                      ) : null}

                      {ord.status === 'pending' ? (
                        <div className="admin-row-actions" style={{ marginBlockStart: '0.25rem' }}>
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            disabled={orderActionId === ord.id}
                            onClick={() => void handleApproveOrder(ord.id)}
                          >
                            <Check size={14} aria-hidden="true" />
                            อนุมัติ &amp; ส่งรหัส
                          </button>
                          <button
                            type="button"
                            className="btn btn-rose btn-sm"
                            disabled={orderActionId === ord.id}
                            onClick={() => void handleRejectOrder(ord.id)}
                          >
                            <X size={14} aria-hidden="true" />
                            ปฏิเสธ
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                ยังไม่มีรายการแจ้งโอนเข้ามา — เมื่อลูกค้าชำระเงินที่หน้า <code>/vip</code> รายการสลิปจะเด้งขึ้นที่นี่ทันที
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 3: VIP CODES MANAGER */}
      {activeTab === 'vip' ? (
        <section role="tabpanel" aria-labelledby="admin-tab-vip" className="admin-panel-stack">
          <form onSubmit={handleCreateVipCode} className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <h2 className="hub-section-title">สร้างรหัส VIP ใหม่</h2>
            <div className="admin-form-grid">
              <div className="validated-field">
                <label htmlFor="new-vip-code" className="admin-field-label">
                  รหัส (เว้นว่างเพื่อสุ่มอัตโนมัติ)
                </label>
                <input
                  id="new-vip-code"
                  type="text"
                  className="text-input"
                  placeholder="เช่น WT-PARTY99 (หรือปล่อยว่าง)"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  maxLength={32}
                />
              </div>

              <div className="validated-field">
                <label htmlFor="new-vip-note" className="admin-field-label">
                  โน้ตลูกค้า / แหล่งที่มา
                </label>
                <input
                  id="new-vip-note"
                  type="text"
                  className="text-input"
                  placeholder="เช่น คุณต้น โอนวอเล็ท 49.-"
                  value={newCodeNote}
                  onChange={(e) => setNewCodeNote(e.target.value)}
                  maxLength={120}
                />
              </div>

              <div className="validated-field">
                <label htmlFor="new-vip-uses" className="admin-field-label">
                  จำนวนสิทธิ์ใช้งาน
                </label>
                <select
                  id="new-vip-uses"
                  className="select-input"
                  value={newCodeMaxUses}
                  onChange={(e) => setNewCodeMaxUses(Number(e.target.value))}
                >
                  <option value={1}>1 เครื่องพร้อมกัน (ย้ายเครื่องได้)</option>
                  <option value={3}>3 ครั้ง</option>
                  <option value={5}>5 ครั้ง</option>
                  <option value={10}>10 ครั้ง</option>
                  <option value={0}>ไม่จำกัดครั้ง</option>
                </select>
              </div>

              <div className="validated-field">
                <label htmlFor="new-vip-days" className="admin-field-label">
                  ระยะเวลาสิทธิ์ VIP ที่ได้รับ
                </label>
                <select
                  id="new-vip-days"
                  className="select-input"
                  value={newCodeDurationDays}
                  onChange={(e) => setNewCodeDurationDays(e.target.value)}
                >
                  <option value="1">1 วัน (20.-)</option>
                  <option value="7">7 วัน (49.-)</option>
                  <option value="30">30 วัน (89.-)</option>
                  <option value="">ถาวร ไม่มีวันหมดอายุ (199.-)</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={vipBusy}>
              <Plus size={17} aria-hidden="true" />
              <span>{vipBusy ? 'กำลังสร้าง...' : 'สร้างรหัส VIP'}</span>
            </button>
          </form>

          <div className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <div className="hub-section-row">
              <h2 id="vip-codes-caption" className="hub-section-title">
                รายการรหัส VIP ทั้งหมด
              </h2>
              <span className="hub-section-count">{overview?.vipCodes.length ?? 0} รหัส</span>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="vip-codes-caption"
              className="admin-table-wrap"
            >
              <table className="admin-table admin-vip-table">
                <caption className="sr-only">รายการรหัสปลดล็อก VIP</caption>
                <thead>
                  <tr>
                    <th scope="col">รหัส VIP</th>
                    <th scope="col">สถานะ</th>
                    <th scope="col">ใช้แล้ว</th>
                    <th scope="col">อายุสิทธิ์</th>
                    <th scope="col">โน้ต</th>
                    <th scope="col">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.vipCodes ?? []).map((rec) => {
                    const status = getVipCodeStatus(rec);
                    return (
                      <tr key={rec.code}>
                        <th scope="row">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <code
                              id={`vip-code-val-${rec.code}`}
                              style={{ fontSize: '0.92rem', fontWeight: 700, color: '#ffd166' }}
                            >
                              {rec.code}
                            </code>
                            <CopyButton
                              targetId={`vip-code-val-${rec.code}`}
                              label="คัดลอก"
                              ariaLabel={`คัดลอกรหัส ${rec.code}`}
                              className="btn btn-secondary btn-sm"
                            />
                          </div>
                        </th>
                        <td>
                          <span
                            className={`rule-chip ${
                              status.tone === 'emerald'
                                ? 'rule-chip-cyan'
                                : status.tone === 'amber'
                                  ? 'rule-chip-amber'
                                  : 'rule-chip-danger'
                            }`}
                          >
                            {status.text}
                          </span>
                        </td>
                        <td>
                          {rec.maxUses === 1
                            ? rec.transferCount && rec.transferCount > 0
                              ? `ย้ายแล้ว ${rec.transferCount} ครั้ง`
                              : rec.activeSessionToken
                                ? '1 เครื่อง (ย้ายได้)'
                                : 'ยังไม่เปิดใช้'
                            : `${rec.usedCount} / ${rec.maxUses === 0 ? '∞' : rec.maxUses}`}
                        </td>
                        <td>{rec.durationDays ? `${rec.durationDays} วัน` : 'ถาวร'}</td>
                        <td>{rec.note || '—'}</td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => void handleToggleVipCode(rec)}
                            >
                              {rec.active ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                              {rec.active ? 'ปิด' : 'เปิด'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-rose btn-sm"
                              aria-label={`ลบรหัส ${rec.code}`}
                              onClick={() => void handleDeleteVipCode(rec.code)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}

      {/* TAB 4: PROMPTS MANAGER */}
      {activeTab === 'prompts' ? (
        <section role="tabpanel" aria-labelledby="admin-tab-prompts" className="admin-panel-stack">
          <div className="pill-scroll">
            {PROMPT_GAMES.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`filter-pill ${promptGame === g.id ? 'is-active' : ''}`}
                aria-pressed={promptGame === g.id}
                onClick={() => {
                  soundEngine.playTap();
                  setPromptGame(g.id);
                  setEditingPromptId(null);
                  setPromptText('');
                }}
              >
                <span>{g.label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSavePrompt} className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <div className="hub-section-row">
              <h2 className="hub-section-title">
                {editingPromptId ? 'แก้ไขคำถาม' : `เพิ่มคำถามเข้าเกม "${currentPromptGameMeta.label}"`}
              </h2>
              {editingPromptId ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setEditingPromptId(null);
                    setPromptText('');
                  }}
                >
                  ยกเลิกแก้ไข
                </button>
              ) : null}
            </div>

            {promptGame === 'truth-or-dare' ? (
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                <div className="pill-group">
                  <button
                    type="button"
                    className={`filter-pill ${promptType === 'truth' ? 'is-active' : ''}`}
                    aria-pressed={promptType === 'truth'}
                    onClick={() => setPromptType('truth')}
                  >
                    กล้า (Truth)
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${promptType === 'dare' ? 'is-active' : ''}`}
                    aria-pressed={promptType === 'dare'}
                    onClick={() => setPromptType('dare')}
                  >
                    ท้า (Dare)
                  </button>
                </div>
                <div className="pill-group">
                  {(['chill', 'party', 'spicy'] as HeatLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`filter-pill ${promptLevel === lvl ? 'is-active' : ''}`}
                      aria-pressed={promptLevel === lvl}
                      onClick={() => setPromptLevel(lvl)}
                    >
                      {HEAT_LEVEL_META[lvl].label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {promptGame === 'never-have-i-ever' ? (
              <div className="pill-group">
                {NEVER_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`filter-pill ${promptNeverCat === c.id ? 'is-active' : ''}`}
                    aria-pressed={promptNeverCat === c.id}
                    onClick={() => setPromptNeverCat(c.id as Exclude<NeverCategory, 'all'>)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            ) : null}

            {promptGame === 'most-likely' ? (
              <div className="pill-group">
                {LIKELY_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`filter-pill ${promptLikelyCat === c.id ? 'is-active' : ''}`}
                    aria-pressed={promptLikelyCat === c.id}
                    onClick={() => setPromptLikelyCat(c.id as Exclude<LikelyCategory, 'all'>)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            ) : null}

            <textarea
              className="text-area"
              rows={3}
              required
              placeholder={
                promptGame === 'time-bomb'
                  ? 'พิมพ์ชื่อหมวดหมู่คำ เช่น ยี่ห้อรถ, ชื่อจังหวัดภาคใต้...'
                  : 'พิมพ์ข้อความคำถามหรือคำท้าที่จะแสดงให้ผู้เล่นทุกคน...'
              }
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
            />

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={promptBusy || !promptText.trim()}
            >
              {editingPromptId ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
              <span>{editingPromptId ? 'บันทึกการแก้ไข' : 'เพิ่มลงคลังเกมทันที'}</span>
            </button>
          </form>

          <div className="surface-card" style={{ display: 'grid', gap: '0.65rem' }}>
            <div className="hub-section-row">
              <h2 className="hub-section-title">คำถามที่เพิ่มจากหลังบ้าน</h2>
              <span className="hub-section-count">
                เพิ่มเอง {filteredPrompts.length} ข้อ · คลังหลัก {currentPromptGameMeta.builtInCount} ข้อ
              </span>
            </div>

            {filteredPrompts.length > 0 ? (
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {filteredPrompts.map((item) => (
                  <div key={item.id} className="admin-prompt-item">
                    <div style={{ display: 'grid', gap: '0.25rem', minInlineSize: 0 }}>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {item.promptType ? (
                          <span className={`rule-chip ${item.promptType === 'truth' ? 'rule-chip-cyan' : 'rule-chip-danger'}`}>
                            {item.promptType === 'truth' ? 'กล้า' : 'ท้า'}
                          </span>
                        ) : null}
                        {item.level ? (
                          <span className="rule-chip">{HEAT_LEVEL_META[item.level].label}</span>
                        ) : null}
                        {item.neverCategory ? (
                          <span className="rule-chip">
                            {NEVER_CATEGORIES.find((c) => c.id === item.neverCategory)?.label ??
                              item.neverCategory}
                          </span>
                        ) : null}
                        {item.likelyCategory ? (
                          <span className="rule-chip">
                            {LIKELY_CATEGORIES.find((c) => c.id === item.likelyCategory)?.label ??
                              item.likelyCategory}
                          </span>
                        ) : null}
                      </div>
                      <p style={{ margin: 0, fontSize: '0.92rem' }}>{item.text}</p>
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label="แก้ไขคำถาม"
                        onClick={() => startEditPrompt(item)}
                      >
                        <Pencil size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-rose btn-sm"
                        aria-label="ลบคำถาม"
                        onClick={() => void handleDeletePrompt(item.id)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                ยังไม่มีคำถามที่เพิ่มเองในเกมนี้ — คำถามที่เพิ่มตรงนี้จะถูกส่งให้ผู้เล่นทุกคนทันที
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 5: AD BANNERS & AFFILIATES */}
      {activeTab === 'ads' && overview ? (
        <AdminAdManagerTab
          adBanners={overview.adBanners}
          activeAdBanners={overview.stats.activeAdBanners}
          totalAdClicks={overview.stats.totalAdClicks}
          siteConfig={overview.config}
          onRefresh={async () => {
            await Promise.all([loadOverview(), refreshPublicBootstrap()]);
          }}
          onToast={showToast}
        />
      ) : null}

      {/* TAB 6: SITE SETTINGS & WALLET AUTO-PAY */}
      {activeTab === 'settings' && configDraft && secretsDraft ? (
        <section role="tabpanel" aria-labelledby="admin-tab-settings" className="admin-panel-stack">
          <form onSubmit={handleSaveConfig} style={{ display: 'grid', gap: '0.85rem' }}>
            {/* Wallet & Slip Auto-Verify Card */}
            <div className="surface-card" style={{ display: 'grid', gap: '0.8rem' }}>
              <h2 className="hub-section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Wallet size={17} color="#ffd166" aria-hidden="true" />
                ตั้งค่ารับเงิน TrueMoney Wallet / พร้อมเพย์อัตโนมัติ
              </h2>

              <div className="validated-field">
                <label htmlFor="cfg-wallet-id" className="admin-field-label">
                  เลข TrueMoney e-Wallet (15 หลัก) หรือเบอร์พร้อมเพย์ (10 หลัก)
                </label>
                <input
                  id="cfg-wallet-id"
                  type="text"
                  inputMode="numeric"
                  className="text-input"
                  placeholder="เช่น 14000xxxxxxxxxx หรือ 08xxxxxxxx"
                  value={configDraft.walletPromptPayId}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, walletPromptPayId: e.target.value })
                  }
                />
                <span className="field-hint">
                  {detectedWalletKind === 'ewallet'
                    ? 'ตรวจพบ: TrueMoney e-Wallet ID 15 หลัก (พร้อมสร้าง QR ล็อกยอด)'
                    : detectedWalletKind === 'mobile'
                      ? 'ตรวจพบ: เบอร์พร้อมเพย์ 10 หลัก (พร้อมสร้าง QR ล็อกยอด)'
                      : detectedWalletKind === 'natid'
                        ? 'ตรวจพบ: เลขบัตร/นิติบุคคล 13 หลัก (พร้อมสร้าง QR ล็อกยอด)'
                        : 'ดูเลข TrueMoney e-Wallet 15 หลักได้ในแอป TrueMoney → รับเงิน / เติมเงิน → พร้อมเพย์ e-Wallet'}
                </span>
              </div>

              <div className="validated-field">
                <label htmlFor="cfg-wallet-name" className="admin-field-label">
                  ชื่อบัญชีผู้รับเงิน (แสดงใต้ QR และใช้ตรวจเทียบสลิป)
                </label>
                <input
                  id="cfg-wallet-name"
                  type="text"
                  className="text-input"
                  placeholder="เช่น นายสมชาย ใจดี"
                  value={configDraft.walletReceiverName}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, walletReceiverName: e.target.value })
                  }
                />
              </div>

              <div className="validated-field">
                <label htmlFor="cfg-slip-provider" className="admin-field-label">
                  โหมดตรวจสอบสลิป &amp; ส่งรหัสอัตโนมัติ
                </label>
                <select
                  id="cfg-slip-provider"
                  className="select-input"
                  value={secretsDraft.slipProvider}
                  onChange={(e) =>
                    setSecretsDraft({
                      ...secretsDraft,
                      slipProvider: e.target.value as SlipProviderMode,
                    })
                  }
                >
                  <option value="manual">อนุมัติ 1 คลิกในหลังบ้าน (ฟรี 0% — ลูกค้าได้รหัสอัตโนมัติหลังกดอนุมัติ)</option>
                  <option value="easyslip">ออโต้ 100% ผ่าน EasySlip API (ตรวจสลิปใน 2 วิ)</option>
                  <option value="slipok">ออโต้ 100% ผ่าน SlipOK API (ตรวจสลิปใน 2 วิ)</option>
                </select>
              </div>

              {secretsDraft.slipProvider !== 'manual' ? (
                <div className="admin-form-grid">
                  <div className="validated-field">
                    <label htmlFor="cfg-slip-key" className="admin-field-label">
                      {secretsDraft.slipProvider === 'easyslip' ? 'EasySlip Bearer Token' : 'SlipOK API Key'}
                    </label>
                    <input
                      id="cfg-slip-key"
                      type="password"
                      autoComplete="off"
                      className="text-input"
                      placeholder="วาง API Key ที่นี่..."
                      value={secretsDraft.slipApiKey}
                      onChange={(e) =>
                        setSecretsDraft({ ...secretsDraft, slipApiKey: e.target.value })
                      }
                    />
                  </div>
                  {secretsDraft.slipProvider === 'slipok' ? (
                    <div className="validated-field">
                      <label htmlFor="cfg-slipok-branch" className="admin-field-label">
                        SlipOK Branch ID
                      </label>
                      <input
                        id="cfg-slipok-branch"
                        type="text"
                        className="text-input"
                        placeholder="เช่น 12345"
                        value={secretsDraft.slipOkBranchId}
                        onChange={(e) =>
                          setSecretsDraft({ ...secretsDraft, slipOkBranchId: e.target.value })
                        }
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* 4-Plan Pricing Editor */}
            <div className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
              <h2 className="hub-section-title">ราคาแพ็กเกจ VIP ทั้ง 4 แพ็ก</h2>
              <div className="admin-form-grid">
                {configDraft.plans.map((plan, idx) => (
                  <div
                    key={plan.id}
                    style={{
                      padding: '0.7rem',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      display: 'grid',
                      gap: '0.45rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{plan.name}</strong>
                      <span className="rule-chip">
                        {plan.durationDays ? `${plan.durationDays} วัน` : 'ถาวร'}
                      </span>
                    </div>
                    <div className="field-row">
                      <input
                        type="number"
                        min={1}
                        max={99999}
                        className="text-input"
                        aria-label={`ราคา ${plan.name}`}
                        value={plan.price}
                        onChange={(e) => {
                          const nextPlans = configDraft.plans.map((p, i) =>
                            i === idx ? { ...p, price: Number(e.target.value) } : p
                          );
                          setConfigDraft({ ...configDraft, plans: nextPlans });
                        }}
                      />
                      <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                        บาท
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quotas & Site Text */}
            <div className="surface-card" style={{ display: 'grid', gap: '0.8rem' }}>
              <h2 className="hub-section-title">ตั้งค่าโควตา &amp; ข้อความหน้าเว็บ</h2>

              <div className="admin-form-grid">
                <div className="validated-field">
                  <label htmlFor="cfg-free-q" className="admin-field-label">
                    โควตาคำถามฟรี (ข้อ)
                  </label>
                  <input
                    id="cfg-free-q"
                    type="number"
                    min={5}
                    max={100}
                    className="text-input"
                    value={configDraft.freeQuestionLimit}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, freeQuestionLimit: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="validated-field">
                  <label htmlFor="cfg-vip-q" className="admin-field-label">
                    โควตาคำถาม VIP (ข้อ)
                  </label>
                  <input
                    id="cfg-vip-q"
                    type="number"
                    min={10}
                    max={200}
                    className="text-input"
                    value={configDraft.vipQuestionLimit}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, vipQuestionLimit: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="validated-field">
                  <label htmlFor="cfg-free-p" className="admin-field-label">
                    สมาชิกฟรีสูงสุด (คน)
                  </label>
                  <input
                    id="cfg-free-p"
                    type="number"
                    min={2}
                    max={16}
                    className="text-input"
                    value={configDraft.freeMaxPlayers}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, freeMaxPlayers: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="validated-field">
                  <label htmlFor="cfg-vip-p" className="admin-field-label">
                    สมาชิก VIP สูงสุด (คน)
                  </label>
                  <input
                    id="cfg-vip-p"
                    type="number"
                    min={4}
                    max={30}
                    className="text-input"
                    value={configDraft.vipMaxPlayers}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, vipMaxPlayers: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="validated-field">
                <label htmlFor="cfg-price" className="admin-field-label">
                  ป้ายราคาเริ่มต้นในหน้าต่าง VIP
                </label>
                <input
                  id="cfg-price"
                  type="text"
                  className="text-input"
                  placeholder="เช่น เริ่มต้น 20 บาท"
                  value={configDraft.vipPriceText}
                  onChange={(e) => setConfigDraft({ ...configDraft, vipPriceText: e.target.value })}
                />
              </div>

              <div className="validated-field">
                <label htmlFor="cfg-contact" className="admin-field-label">
                  ช่องทางติดต่อสำรอง (LINE / เพจ)
                </label>
                <input
                  id="cfg-contact"
                  type="text"
                  className="text-input"
                  placeholder="เช่น LINE: @wongtaek"
                  value={configDraft.supportContact}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, supportContact: e.target.value })
                  }
                />
              </div>

              <div className="validated-field">
                <label htmlFor="cfg-announce" className="admin-field-label">
                  ข้อความประกาศบนหน้าแรก (เว้นว่างเพื่อซ่อน)
                </label>
                <input
                  id="cfg-announce"
                  type="text"
                  className="text-input"
                  placeholder="เช่น VIP เริ่มต้น 20 บาท ชำระวอเล็ทรับรหัสออโต้!"
                  value={configDraft.announcement}
                  onChange={(e) => setConfigDraft({ ...configDraft, announcement: e.target.value })}
                  maxLength={220}
                />
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={savingConfig}>
                <Save size={18} aria-hidden="true" />
                <span>{savingConfig ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าทั้งหมด'}</span>
              </button>
            </div>
          </form>

          <div className="surface-card" style={{ display: 'grid', gap: '0.4rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Users size={15} color="#ffd166" aria-hidden="true" />
              วิธีตั้งค่าให้ข้อมูลถาวรบน Render (ฟรี 100%)
            </strong>
            <p style={{ margin: 0 }}>
              1. สมัครฐานข้อมูล PostgreSQL ฟรีที่ Neon.tech หรือ Supabase.com แล้วคัดลอก Connection String
            </p>
            <p style={{ margin: 0 }}>
              2. นำไปใส่ใน Render → Environment ชื่อตัวแปร <code>DATABASE_URL</code> และตั้งรหัสแอดมินที่{' '}
              <code>ADMIN_PASSWORD</code>
            </p>
          </div>
        </section>
      ) : null}

      {/* Full-size Slip Preview Dialog */}
      <NativeDialog
        open={Boolean(previewOrder)}
        onClose={() => setPreviewOrder(null)}
        title={previewOrder ? `สลิป ${previewOrder.planName} (${previewOrder.amount}฿)` : 'สลิป'}
        footer={
          previewOrder?.status === 'pending' ? (
            <>
              <button
                type="button"
                className="btn btn-rose btn-sm"
                onClick={() => void handleRejectOrder(previewOrder.id)}
              >
                <X size={15} aria-hidden="true" /> ปฏิเสธ
              </button>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                onClick={() => void handleApproveOrder(previewOrder.id)}
              >
                <Check size={15} aria-hidden="true" /> อนุมัติ &amp; ส่งรหัส
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPreviewOrder(null)}>
              ปิด
            </button>
          )
        }
      >
        {previewOrder ? (
          <div style={{ display: 'grid', gap: '0.7rem', justifyItems: 'center' }}>
            <img
              src={previewOrder.slipDataUrl}
              alt="รูปสลิปขนาดเต็ม"
              style={{ maxInlineSize: '100%', maxBlockSize: '56dvb', borderRadius: 'var(--radius-md)' }}
            />
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
              เวลาแจ้งโอน: {formatShortDate(previewOrder.createdAt)}
              {previewOrder.customerNote ? ` · โน้ต: ${previewOrder.customerNote}` : ''}
              {previewOrder.transRef ? ` · Ref: ${previewOrder.transRef}` : ''}
            </div>
          </div>
        ) : null}
      </NativeDialog>

      <div className={`share-toast ${toastMsg ? 'is-visible' : ''}`} role="status">
        {toastMsg}
      </div>
    </div>
  );
};
