import { createContext, useContext } from 'react';
import type { AdminPromptRecord, PublicAdBanner, SiteConfig } from '../types/admin';

export const FREE_QUESTION_LIMIT = 20;
export const VIP_QUESTION_LIMIT = 50;
export const FREE_MAX_PLAYERS = 5;
export const VIP_MAX_PLAYERS = 16;

export interface VipContextValue {
  isVip: boolean;
  vipCode: string | null;
  vipLabel: string | null;
  vipExpiresAt: string | null;
  vipModalOpen: boolean;
  vipReason: string | null;
  siteConfig: SiteConfig;
  adminPrompts: AdminPromptRecord[];
  adBanners: PublicAdBanner[];
  autoVerifyEnabled: boolean;
  refreshPublicBootstrap: () => Promise<void>;
  openVipModal: (reason?: string) => void;
  closeVipModal: () => void;
  activateVipSession: (info: {
    code?: string | null;
    sessionToken?: string | null;
    label?: string;
    expiresAt?: string | null;
  }) => void;
  redeemCode: (code: string) => Promise<{ ok: boolean; transferred?: boolean; message?: string }>;
  deactivateVip: () => void;
}

export const VipContext = createContext<VipContextValue | null>(null);

export function useVip(): VipContextValue {
  const ctx = useContext(VipContext);
  if (!ctx) throw new Error('useVip must be used within a VipProvider');
  return ctx;
}
