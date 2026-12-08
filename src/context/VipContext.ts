import { createContext, useContext } from 'react';
import type { AdminPromptRecord, SiteConfig } from '../types/admin';

export const FREE_QUESTION_LIMIT = 20;
export const VIP_QUESTION_LIMIT = 50;
export const FREE_MAX_PLAYERS = 5;
export const VIP_MAX_PLAYERS = 16;

export interface VipContextValue {
  isVip: boolean;
  vipModalOpen: boolean;
  vipReason: string | null;
  siteConfig: SiteConfig;
  adminPrompts: AdminPromptRecord[];
  refreshPublicBootstrap: () => Promise<void>;
  openVipModal: (reason?: string) => void;
  closeVipModal: () => void;
  redeemCode: (code: string) => Promise<{ ok: boolean; message?: string }>;
  deactivateVip: () => void;
}

export const VipContext = createContext<VipContextValue | null>(null);

export function useVip(): VipContextValue {
  const ctx = useContext(VipContext);
  if (!ctx) throw new Error('useVip must be used within a VipProvider');
  return ctx;
}
