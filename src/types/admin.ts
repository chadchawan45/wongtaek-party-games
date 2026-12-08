import type { HeatLevel, LikelyCategory, NeverCategory } from './party.ts';
import type { RoomGameId } from './room.ts';

export type VipPlanId = 'day1' | 'day7' | 'day30' | 'lifetime';
export type SlipProviderMode = 'manual' | 'easyslip' | 'slipok';

export interface VipPlanConfig {
  id: VipPlanId;
  name: string;
  subtitle: string;
  badge: string;
  price: number;
  durationDays: number | null; // null = lifetime
  enabled: boolean;
}

export interface SiteConfig {
  freeQuestionLimit: number;
  vipQuestionLimit: number;
  freeMaxPlayers: number;
  vipMaxPlayers: number;
  vipPriceText: string;
  stripeVipUrl: string;
  supportContact: string;
  announcement: string;
  walletPromptPayId: string;
  walletReceiverName: string;
  walletLabel: string;
  plans: VipPlanConfig[];
  // In-game ad formats (all auto-hidden for VIP)
  adStickyInGame: boolean;
  adInterstitialEnabled: boolean;
  adInterstitialCooldownSec: number;
  adInterstitialSkipSec: number;
  adLobbyEnabled: boolean;
  adHideForRoomVip: boolean;
}

/** Stored strictly server-side and exposed only to authenticated /admin */
export interface PaymentSecretsConfig {
  slipProvider: SlipProviderMode;
  slipApiKey: string;
  slipOkBranchId: string;
  verifyReceiverName: boolean;
}

export interface VipCodeRecord {
  code: string;
  label: string;
  note: string;
  maxUses: number; // 1 = single-device transferable, 0 = unlimited promo, N = N devices
  usedCount: number;
  active: boolean;
  durationDays: number | null; // duration granted to user upon first activation (null = permanent)
  expiresAt: string | null; // code expiry deadline
  activatedAt?: string | null; // first activation timestamp (locks timed-pass countdown)
  activatedExpiresAt?: string | null; // fixed expiry once activated (transferring never resets timer)
  activeSessionToken?: string | null; // currently active device token for 1-device codes
  transferCount?: number; // number of times transferred to another device
  createdAt: string;
  lastUsedAt: string | null;
}

export type OrderStatus = 'pending' | 'approved' | 'rejected';

export interface VipOrderRecord {
  id: string;
  planId: VipPlanId;
  planName: string;
  amount: number;
  durationDays: number | null;
  customerNote: string;
  slipDataUrl: string;
  status: OrderStatus;
  verifyMode: SlipProviderMode;
  transRef: string | null;
  verifiedAmount: number | null;
  senderName: string | null;
  vipCode: string | null;
  vipSessionToken?: string | null;
  vipExpiresAt: string | null;
  rejectReason: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export type ManagedPromptGame =
  | 'truth-or-dare'
  | 'never-have-i-ever'
  | 'most-likely'
  | 'time-bomb';

export interface AdminPromptRecord {
  id: string;
  game: ManagedPromptGame;
  text: string;
  promptType?: 'truth' | 'dare';
  level?: HeatLevel;
  neverCategory?: Exclude<NeverCategory, 'all'>;
  likelyCategory?: Exclude<LikelyCategory, 'all'>;
  createdAt: string;
}

export interface VipRedemptionLog {
  id: string;
  code: string;
  success: boolean;
  reason?: string;
  timestamp: string;
}

export interface LiveRoomSummary {
  code: string;
  activeGame: RoomGameId;
  isVip: boolean;
  memberCount: number;
  connectedCount: number;
  maxMembers: number;
  hostName: string;
  lastActivityAt: number;
}

export type AdBannerPlacement = 'all' | 'home' | 'game' | 'info';

export interface PublicAdBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  ctaText: string;
  imageUrl: string;
  targetUrl: string;
  placement: AdBannerPlacement;
}

export interface AdBannerRecord extends PublicAdBanner {
  active: boolean;
  clicks: number;
  createdAt: string;
  lastClickedAt: string | null;
}

export interface PublicBootstrapResponse {
  config: SiteConfig;
  prompts: AdminPromptRecord[];
  adBanners: PublicAdBanner[];
  autoVerifyEnabled: boolean;
}

export interface AdminOverviewResponse {
  storageMode: 'postgres' | 'file';
  usingDefaultPassword: boolean;
  stats: {
    liveRooms: number;
    onlinePlayers: number;
    activeVipCodes: number;
    totalRedemptions: number;
    adminPromptsCount: number;
    pendingOrders: number;
    approvedOrders: number;
    totalRevenue: number;
    activeAdBanners: number;
    totalAdClicks: number;
  };
  rooms: LiveRoomSummary[];
  vipCodes: VipCodeRecord[];
  orders: VipOrderRecord[];
  recentRedemptions: VipRedemptionLog[];
  config: SiteConfig;
  paymentSecrets: PaymentSecretsConfig;
  prompts: AdminPromptRecord[];
  adBanners: AdBannerRecord[];
}

export const DEFAULT_VIP_PLANS: VipPlanConfig[] = [
  {
    id: 'day1',
    name: 'VIP 1 วัน',
    subtitle: 'ปลดล็อกคืนนี้เต็มอิ่ม 24 ชม.',
    badge: 'ลองเล่น',
    price: 20,
    durationDays: 1,
    enabled: true,
  },
  {
    id: 'day7',
    name: 'VIP 7 วัน',
    subtitle: 'ปาร์ตี้ศุกร์–เสาร์หรือออกทริปยาว',
    badge: 'คุ้มทริป',
    price: 49,
    durationDays: 7,
    enabled: true,
  },
  {
    id: 'day30',
    name: 'VIP 30 วัน',
    subtitle: 'สายตี้ประจำเดือน เล่นยาวไม่สะดุด',
    badge: 'ยอดนิยม',
    price: 89,
    durationDays: 30,
    enabled: true,
  },
  {
    id: 'lifetime',
    name: 'VIP ถาวร',
    subtitle: 'จ่ายครั้งเดียว ปลดล็อกตลอดชีพ',
    badge: 'คุ้มที่สุด',
    price: 199,
    durationDays: null,
    enabled: true,
  },
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  freeQuestionLimit: 20,
  vipQuestionLimit: 50,
  freeMaxPlayers: 5,
  vipMaxPlayers: 16,
  vipPriceText: 'เริ่มต้น 20 บาท',
  stripeVipUrl: '',
  supportContact: 'LINE / ช่องทางติดต่อผู้ดูแลเว็บ',
  announcement: '',
  walletPromptPayId: '',
  walletReceiverName: '',
  walletLabel: 'TrueMoney Wallet / พร้อมเพย์',
  plans: DEFAULT_VIP_PLANS,
  adStickyInGame: true,
  adInterstitialEnabled: true,
  adInterstitialCooldownSec: 240,
  adInterstitialSkipSec: 4,
  adLobbyEnabled: true,
  adHideForRoomVip: true,
};

export const DEFAULT_PAYMENT_SECRETS: PaymentSecretsConfig = {
  slipProvider: 'manual',
  slipApiKey: '',
  slipOkBranchId: '',
  verifyReceiverName: true,
};
