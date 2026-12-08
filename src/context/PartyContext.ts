import { createContext, useContext } from 'react';
import type {
  Player,
  PunishmentConfig,
  PunishmentPreset,
  PunishmentPresetId,
} from '../types/party';

export const PUNISHMENT_PRESETS: PunishmentPreset[] = [
  {
    id: 'drink',
    label: 'สายดื่ม (วงเหล้า)',
    emoji: '🍺',
    shortAction: 'ดื่ม 1 อึก / หมดแก้วตามตกลง',
    description: 'ดื่มเครื่องดื่มในแก้ว 1 อึกใหญ่ หรือหมดแก้วสำหรับบทลงโทษหนัก',
  },
  {
    id: 'water',
    label: 'สายน้ำเปล่า / น้ำอัดลม',
    emoji: '💧',
    shortAction: 'ดื่มน้ำเปล่า 1 อึกใหญ่',
    description: 'เล่นสนุกได้ทุกคนโดยไม่พึ่งแอลกอฮอล์ ดื่มน้ำให้จุกกันไปเลย!',
  },
  {
    id: 'powder',
    label: 'สายทาแป้ง (สไตล์โอฮาน่า)',
    emoji: '🤍',
    shortAction: 'โดนป้ายแป้งหน้าขาว 1 ที',
    description: 'เอกลักษณ์ช่อง OHANA! แพ้ปุ๊บโดนป้ายแป้งที่หน้า ใครขาวสุดฮาสุด',
  },
  {
    id: 'funny',
    label: 'สายฮา / ออกกำลังกาย',
    emoji: '💥',
    shortAction: 'สควอท 5 ที หรือโดนดีดหู 1 ที',
    description: 'บทลงโทษสายฮาแบบไม่ดื่ม จะดีดหู สควอท หรือวิดพื้นก็มันส์!',
  },
  {
    id: 'custom',
    label: 'กำหนดบทลงโทษเอง',
    emoji: '✏️',
    shortAction: 'ทำตามบทลงโทษที่วงตกลง',
    description: 'พิมพ์บทลงโทษประจำแก๊งของคุณเองได้เลย',
  },
];

export const PLAYER_AVATARS = [
  '😎',
  '🤠',
  '🦊',
  '🐻',
  '🐸',
  '🦁',
  '🐙',
  '🦄',
  '👻',
  '🤖',
  '🌶️',
  '🍻',
  '👑',
  '🔥',
  '⚡',
  '🎭',
];

export interface PartyContextValue {
  players: Player[];
  punishment: PunishmentConfig;
  activePunishmentText: string;
  activePunishmentEmoji: string;
  activePunishmentLabel: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  noPointingRule: boolean;
  addPlayer: (name: string, avatar?: string) => void;
  removePlayer: (id: string) => void;
  movePlayer: (index: number, direction: -1 | 1) => void;
  incrementPenalty: (playerId: string, amount?: number) => void;
  resetPenalties: () => void;
  setPunishmentPreset: (preset: PunishmentPresetId) => void;
  setCustomPunishmentText: (text: string) => void;
  toggleSound: () => void;
  toggleHaptics: () => void;
  toggleNoPointingRule: () => void;
}

export const PartyContext = createContext<PartyContextValue | null>(null);

export function useParty(): PartyContextValue {
  const ctx = useContext(PartyContext);
  if (!ctx) throw new Error('useParty must be used within a PartyProvider');
  return ctx;
}
