import type { AnimalAvatarId } from '../components/AnimalAvatars';

export interface AvatarMeta {
  id: AnimalAvatarId;
  label: string;
  bg: string;
}

export const AVATAR_CATALOG: AvatarMeta[] = [
  { id: 'shiba', label: 'ชิบะ', bg: 'linear-gradient(135deg, #fde68a, #f59e0b)' },
  { id: 'cat', label: 'แมวส้ม', bg: 'linear-gradient(135deg, #fed7aa, #ea580c)' },
  { id: 'fox', label: 'จิ้งจอก', bg: 'linear-gradient(135deg, #fdba74, #dc2626)' },
  { id: 'rabbit', label: 'กระต่าย', bg: 'linear-gradient(135deg, #fbcfe8, #ec4899)' },
  { id: 'frog', label: 'กบซ่า', bg: 'linear-gradient(135deg, #fef08a, #14b8a6)' },
  { id: 'panda', label: 'แพนด้า', bg: 'linear-gradient(135deg, #bae6fd, #0284c7)' },
  { id: 'bear', label: 'หมีบราวน์', bg: 'linear-gradient(135deg, #fde68a, #b45309)' },
  { id: 'lion', label: 'สิงโต', bg: 'linear-gradient(135deg, #fef08a, #d97706)' },
  { id: 'tiger', label: 'เสือน้อย', bg: 'linear-gradient(135deg, #fed7aa, #c2410c)' },
  { id: 'pig', label: 'หมูน้อย', bg: 'linear-gradient(135deg, #fce7f3, #db2777)' },
  { id: 'koala', label: 'โคอาล่า', bg: 'linear-gradient(135deg, #a7f3d0, #0d9488)' },
  { id: 'penguin', label: 'เพนกวิน', bg: 'linear-gradient(135deg, #7dd3fc, #2563eb)' },
  { id: 'duck', label: 'เป็ดเหลือง', bg: 'linear-gradient(135deg, #67e8f9, #0891b2)' },
  { id: 'owl', label: 'นกฮูก', bg: 'linear-gradient(135deg, #ddd6fe, #6d28d9)' },
];

export const AVATAR_IDS = AVATAR_CATALOG.map((a) => a.id);

const LEGACY_AVATAR_MAP: Record<string, AnimalAvatarId> = {
  // Previous icon IDs -> adorable animal equivalents
  crown: 'lion',
  flame: 'fox',
  glasses: 'shiba',
  star: 'duck',
  bolt: 'tiger',
  diamond: 'rabbit',
  heart: 'pig',
  music: 'penguin',
  rocket: 'fox',
  moon: 'owl',
  clover: 'frog',
  ghost: 'panda',
  shield: 'bear',
  wine: 'koala',
  skull: 'owl',
  // Older emoji IDs
  '😎': 'shiba',
  '🤠': 'lion',
  '🦊': 'fox',
  '🐻': 'bear',
  '🐸': 'frog',
  '🦁': 'lion',
  '🐙': 'owl',
  '🦄': 'rabbit',
  '👻': 'panda',
  '🤖': 'penguin',
  '🌶️': 'tiger',
  '🍻': 'duck',
  '👑': 'lion',
  '🔥': 'fox',
  '⚡': 'tiger',
  '🎭': 'cat',
};

export function normalizeAvatarId(raw: string): AnimalAvatarId {
  const found = AVATAR_CATALOG.find((a) => a.id === raw);
  if (found) return found.id;
  return LEGACY_AVATAR_MAP[raw] ?? 'shiba';
}

export function getAvatarLabel(raw: string): string {
  const id = normalizeAvatarId(raw);
  return AVATAR_CATALOG.find((a) => a.id === id)?.label ?? 'ชิบะ';
}
