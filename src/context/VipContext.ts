import { createContext, useContext } from 'react';

export interface VipContextValue {
  isVip: boolean;
  vipModalOpen: boolean;
  vipReason: string | null;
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
