import type { HeatLevel, LikelyCategory, NeverCategory } from './party.ts';
import type { RoomGameId } from './room.ts';

export interface SiteConfig {
  freeQuestionLimit: number;
  vipQuestionLimit: number;
  freeMaxPlayers: number;
  vipMaxPlayers: number;
  vipPriceText: string;
  stripeVipUrl: string;
  supportContact: string;
  announcement: string;
}

export interface VipCodeRecord {
  code: string;
  label: string;
  note: string;
  maxUses: number; // 0 = unlimited
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
  lastUsedAt: string | null;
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

export interface PublicBootstrapResponse {
  config: SiteConfig;
  prompts: AdminPromptRecord[];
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
  };
  rooms: LiveRoomSummary[];
  vipCodes: VipCodeRecord[];
  recentRedemptions: VipRedemptionLog[];
  config: SiteConfig;
  prompts: AdminPromptRecord[];
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  freeQuestionLimit: 20,
  vipQuestionLimit: 50,
  freeMaxPlayers: 5,
  vipMaxPlayers: 16,
  vipPriceText: '59 บาท / ปลดล็อกถาวร',
  stripeVipUrl: '',
  supportContact: 'LINE / ช่องทางติดต่อผู้ดูแลเว็บ',
  announcement: '',
};
