import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_SITE_CONFIG,
  DEFAULT_VIP_PLANS,
  type AdminPromptRecord,
  type PublicAdBanner,
  type PublicBootstrapResponse,
  type SiteConfig,
} from '../types/admin';
import { VipContext, type VipContextValue } from './VipContext';
import { soundEngine } from '../utils/sound';

const VIP_STORAGE_KEY = 'wongtaek_vip_status_v1';

interface StoredVipSession {
  isVip: boolean;
  code: string | null;
  sessionToken: string | null;
  label: string | null;
  expiresAt: string | null;
  activatedAt?: number;
}

const EMPTY_SESSION: StoredVipSession = {
  isVip: false,
  code: null,
  sessionToken: null,
  label: null,
  expiresAt: null,
};

function loadInitialVipSession(): StoredVipSession {
  try {
    const raw = localStorage.getItem(VIP_STORAGE_KEY);
    if (!raw) return EMPTY_SESSION;
    const parsed = JSON.parse(raw) as Partial<StoredVipSession>;
    if (!parsed.isVip) return EMPTY_SESSION;
    if (parsed.expiresAt && Date.now() > Date.parse(parsed.expiresAt)) {
      localStorage.removeItem(VIP_STORAGE_KEY);
      return EMPTY_SESSION;
    }
    return {
      isVip: true,
      code: parsed.code ?? null,
      sessionToken: parsed.sessionToken ?? null,
      label: parsed.label ?? 'VIP วงแตก',
      expiresAt: parsed.expiresAt ?? null,
      activatedAt: parsed.activatedAt,
    };
  } catch {
    return EMPTY_SESSION;
  }
}

function getFallbackConfig(): SiteConfig {
  return {
    ...DEFAULT_SITE_CONFIG,
    stripeVipUrl:
      (import.meta.env.VITE_STRIPE_VIP_URL as string | undefined) ??
      DEFAULT_SITE_CONFIG.stripeVipUrl,
    supportContact:
      (import.meta.env.VITE_SUPPORT_CONTACT as string | undefined) ??
      DEFAULT_SITE_CONFIG.supportContact,
    plans: DEFAULT_VIP_PLANS.map((p) => ({ ...p })),
  };
}

export const VipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<StoredVipSession>(() => loadInitialVipSession());
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [vipReason, setVipReason] = useState<string | null>(null);
  const [vipNotice, setVipNotice] = useState<string>('');
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => getFallbackConfig());
  const [adminPrompts, setAdminPrompts] = useState<AdminPromptRecord[]>([]);
  const [adBanners, setAdBanners] = useState<PublicAdBanner[]>([]);
  const [autoVerifyEnabled, setAutoVerifyEnabled] = useState(false);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setVipNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => setVipNotice(''), 4800);
  }, []);

  const clearLocalSession = useCallback(() => {
    setSession(EMPTY_SESSION);
    try {
      localStorage.removeItem(VIP_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const refreshPublicBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<PublicBootstrapResponse>;
      if (data.config) {
        const fb = getFallbackConfig();
        setSiteConfig({
          ...fb,
          ...data.config,
          plans:
            Array.isArray(data.config.plans) && data.config.plans.length > 0
              ? data.config.plans
              : fb.plans,
        });
      }
      if (Array.isArray(data.prompts)) {
        setAdminPrompts(data.prompts);
      }
      if (Array.isArray(data.adBanners)) {
        setAdBanners(data.adBanners);
      }
      if (typeof data.autoVerifyEnabled === 'boolean') {
        setAutoVerifyEnabled(data.autoVerifyEnabled);
      }
    } catch {
      // Offline / static fallback keeps default config safely
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshPublicBootstrap();
    }, 0);
    return () => window.clearTimeout(id);
  }, [refreshPublicBootstrap]);

  // Verify single-active-device session & expiry with server periodically + on tab focus
  useEffect(() => {
    if (!session.isVip) return;

    const verifyLiveSession = async () => {
      if (session.expiresAt && Date.now() > Date.parse(session.expiresAt)) {
        clearLocalSession();
        showNotice('แพ็กเกจ VIP ของคุณหมดอายุแล้ว');
        return;
      }
      if (!session.code) return;

      try {
        const res = await fetch('/api/vip/session/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: session.code,
            sessionToken: session.sessionToken,
          }),
        });
        // Never revoke on transient 5xx/network glitches — only on explicit 200 { valid: false }
        if (!res.ok) return;
        const data = (await res.json()) as {
          valid?: boolean;
          reason?: 'transferred' | 'disabled' | 'expired' | 'not_found';
        };
        if (data.valid === false) {
          clearLocalSession();
          if (data.reason === 'transferred') {
            showNotice('รหัส VIP ถูกย้ายไปใช้งานบนเครื่องอื่นแล้ว (ใช้ได้ทีละ 1 เครื่อง)');
          } else if (data.reason === 'disabled') {
            showNotice('รหัส VIP นี้ถูกปิดใช้งานโดยผู้ดูแลระบบ');
          } else if (data.reason === 'expired') {
            showNotice('แพ็กเกจ VIP ของคุณหมดอายุแล้ว');
          } else {
            showNotice('สิทธิ์ VIP สิ้นสุดลงแล้ว กรุณากรอกรหัสใหม่');
          }
        }
      } catch {
        // Ignore offline errors so momentary Wi-Fi drops don't falsely revoke VIP
      }
    };

    const bootTimer = window.setTimeout(() => void verifyLiveSession(), 400);
    const interval = window.setInterval(() => void verifyLiveSession(), 20_000);
    const onFocus = () => void verifyLiveSession();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void verifyLiveSession();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session.isVip, session.code, session.sessionToken, session.expiresAt, clearLocalSession, showNotice]);

  const openVipModal = useCallback((reason?: string) => {
    setVipReason(reason ?? null);
    setVipModalOpen(true);
  }, []);

  const closeVipModal = useCallback(() => {
    setVipModalOpen(false);
    setVipReason(null);
  }, []);

  const activateVipSession = useCallback(
    (info: {
      code?: string | null;
      sessionToken?: string | null;
      label?: string;
      expiresAt?: string | null;
    }) => {
      const next: StoredVipSession = {
        isVip: true,
        code: info.code ?? null,
        sessionToken: info.sessionToken ?? null,
        label: info.label ?? 'VIP วงแตก',
        expiresAt: info.expiresAt ?? null,
        activatedAt: Date.now(),
      };
      setSession(next);
      try {
        localStorage.setItem(VIP_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      soundEngine.playSuccess();
    },
    []
  );

  const redeemCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) {
        return { ok: false, message: 'กรุณากรอกรหัสปลดล็อก VIP' };
      }
      try {
        const res = await fetch('/api/vip/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = (await res.json()) as {
          valid?: boolean;
          code?: string;
          sessionToken?: string | null;
          transferred?: boolean;
          label?: string;
          expiresAt?: string | null;
          message?: string;
        };
        if (data.valid) {
          activateVipSession({
            code: data.code ?? code.toUpperCase(),
            sessionToken: data.sessionToken ?? null,
            label: data.label ?? 'VIP วงแตก',
            expiresAt: data.expiresAt ?? null,
          });
          return { ok: true, transferred: Boolean(data.transferred) };
        }
        return { ok: false, message: data.message ?? 'รหัสไม่ถูกต้อง' };
      } catch {
        return { ok: false, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่' };
      }
    },
    [activateVipSession]
  );

  const deactivateVip = useCallback(() => {
    clearLocalSession();
  }, [clearLocalSession]);

  const value = useMemo<VipContextValue>(
    () => ({
      isVip: session.isVip,
      vipCode: session.code,
      vipLabel: session.label,
      vipExpiresAt: session.expiresAt,
      vipModalOpen,
      vipReason,
      siteConfig,
      adminPrompts,
      adBanners,
      autoVerifyEnabled,
      refreshPublicBootstrap,
      openVipModal,
      closeVipModal,
      activateVipSession,
      redeemCode,
      deactivateVip,
    }),
    [
      session,
      vipModalOpen,
      vipReason,
      siteConfig,
      adminPrompts,
      adBanners,
      autoVerifyEnabled,
      refreshPublicBootstrap,
      openVipModal,
      closeVipModal,
      activateVipSession,
      redeemCode,
      deactivateVip,
    ]
  );

  return (
    <VipContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined'
        ? createPortal(
            <div
              className={`share-toast vip-notice-toast ${vipNotice ? 'is-visible' : ''}`}
              role="status"
            >
              {vipNotice}
            </div>,
            document.body
          )
        : null}
    </VipContext.Provider>
  );
};
