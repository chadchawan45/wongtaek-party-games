import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SITE_CONFIG,
  type AdminPromptRecord,
  type PublicBootstrapResponse,
  type SiteConfig,
} from '../types/admin';
import { VipContext, type VipContextValue } from './VipContext';
import { soundEngine } from '../utils/sound';

const VIP_STORAGE_KEY = 'wongtaek_vip_status_v1';

function loadInitialVip(): boolean {
  try {
    const raw = localStorage.getItem(VIP_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { isVip?: boolean };
    return Boolean(parsed.isVip);
  } catch {
    return false;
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
  };
}

export const VipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isVip, setIsVip] = useState<boolean>(() => loadInitialVip());
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [vipReason, setVipReason] = useState<string | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => getFallbackConfig());
  const [adminPrompts, setAdminPrompts] = useState<AdminPromptRecord[]>([]);

  const refreshPublicBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<PublicBootstrapResponse>;
      if (data.config) {
        setSiteConfig({ ...getFallbackConfig(), ...data.config });
      }
      if (Array.isArray(data.prompts)) {
        setAdminPrompts(data.prompts);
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

  const openVipModal = useCallback((reason?: string) => {
    setVipReason(reason ?? null);
    setVipModalOpen(true);
  }, []);

  const closeVipModal = useCallback(() => {
    setVipModalOpen(false);
    setVipReason(null);
  }, []);

  const redeemCode = useCallback(async (rawCode: string) => {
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
      const data = (await res.json()) as { valid?: boolean; message?: string };
      if (data.valid) {
        setIsVip(true);
        try {
          localStorage.setItem(
            VIP_STORAGE_KEY,
            JSON.stringify({ isVip: true, activatedAt: Date.now() })
          );
        } catch {
          // Ignore storage errors
        }
        soundEngine.playSuccess();
        return { ok: true };
      }
      return { ok: false, message: data.message ?? 'รหัสไม่ถูกต้อง' };
    } catch {
      return { ok: false, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่' };
    }
  }, []);

  const deactivateVip = useCallback(() => {
    setIsVip(false);
    try {
      localStorage.removeItem(VIP_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<VipContextValue>(
    () => ({
      isVip,
      vipModalOpen,
      vipReason,
      siteConfig,
      adminPrompts,
      refreshPublicBootstrap,
      openVipModal,
      closeVipModal,
      redeemCode,
      deactivateVip,
    }),
    [
      isVip,
      vipModalOpen,
      vipReason,
      siteConfig,
      adminPrompts,
      refreshPublicBootstrap,
      openVipModal,
      closeVipModal,
      redeemCode,
      deactivateVip,
    ]
  );

  return <VipContext.Provider value={value}>{children}</VipContext.Provider>;
};
