import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SITE_CONFIG,
  DEFAULT_VIP_PLANS,
  type AdminPromptRecord,
  type PublicBootstrapResponse,
  type SiteConfig,
} from '../types/admin';
import { VipContext, type VipContextValue } from './VipContext';
import { soundEngine } from '../utils/sound';

const VIP_STORAGE_KEY = 'wongtaek_vip_status_v1';

interface StoredVipSession {
  isVip: boolean;
  label: string | null;
  expiresAt: string | null;
  activatedAt?: number;
}

function loadInitialVipSession(): StoredVipSession {
  try {
    const raw = localStorage.getItem(VIP_STORAGE_KEY);
    if (!raw) return { isVip: false, label: null, expiresAt: null };
    const parsed = JSON.parse(raw) as Partial<StoredVipSession>;
    if (!parsed.isVip) return { isVip: false, label: null, expiresAt: null };
    if (parsed.expiresAt && Date.now() > Date.parse(parsed.expiresAt)) {
      localStorage.removeItem(VIP_STORAGE_KEY);
      return { isVip: false, label: null, expiresAt: null };
    }
    return {
      isVip: true,
      label: parsed.label ?? 'VIP วงแตก',
      expiresAt: parsed.expiresAt ?? null,
      activatedAt: parsed.activatedAt,
    };
  } catch {
    return { isVip: false, label: null, expiresAt: null };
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
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => getFallbackConfig());
  const [adminPrompts, setAdminPrompts] = useState<AdminPromptRecord[]>([]);
  const [autoVerifyEnabled, setAutoVerifyEnabled] = useState(false);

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

  // Periodically expire timed VIP passes (e.g. 1-day / 7-day / 30-day)
  useEffect(() => {
    if (!session.isVip || !session.expiresAt) return;
    const expiryMs = Date.parse(session.expiresAt);
    if (!Number.isFinite(expiryMs)) return;

    const checkExpiry = () => {
      if (Date.now() > expiryMs) {
        setSession({ isVip: false, label: null, expiresAt: null });
        try {
          localStorage.removeItem(VIP_STORAGE_KEY);
        } catch {
          // Ignore
        }
      }
    };

    const interval = window.setInterval(checkExpiry, 30_000);
    return () => window.clearInterval(interval);
  }, [session.isVip, session.expiresAt]);

  const openVipModal = useCallback((reason?: string) => {
    setVipReason(reason ?? null);
    setVipModalOpen(true);
  }, []);

  const closeVipModal = useCallback(() => {
    setVipModalOpen(false);
    setVipReason(null);
  }, []);

  const activateVipSession = useCallback(
    (info: { label?: string; expiresAt?: string | null }) => {
      const next: StoredVipSession = {
        isVip: true,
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
          label?: string;
          expiresAt?: string | null;
          message?: string;
        };
        if (data.valid) {
          activateVipSession({
            label: data.label ?? 'VIP วงแตก',
            expiresAt: data.expiresAt ?? null,
          });
          return { ok: true };
        }
        return { ok: false, message: data.message ?? 'รหัสไม่ถูกต้อง' };
      } catch {
        return { ok: false, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่' };
      }
    },
    [activateVipSession]
  );

  const deactivateVip = useCallback(() => {
    setSession({ isVip: false, label: null, expiresAt: null });
    try {
      localStorage.removeItem(VIP_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<VipContextValue>(
    () => ({
      isVip: session.isVip,
      vipLabel: session.label,
      vipExpiresAt: session.expiresAt,
      vipModalOpen,
      vipReason,
      siteConfig,
      adminPrompts,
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
      autoVerifyEnabled,
      refreshPublicBootstrap,
      openVipModal,
      closeVipModal,
      activateVipSession,
      redeemCode,
      deactivateVip,
    ]
  );

  return <VipContext.Provider value={value}>{children}</VipContext.Provider>;
};
