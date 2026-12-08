import type React from 'react';
import {
  Cat,
  Clover,
  Crown,
  Diamond,
  Flame,
  Ghost,
  Glasses,
  Heart,
  Moon,
  Music,
  Rocket,
  Shield,
  Skull,
  Star,
  Wine,
  Zap,
} from 'lucide-react';

export interface AvatarMeta {
  id: string;
  label: string;
  bg: string;
  Icon: React.FC<{ size?: number; strokeWidth?: number }>;
}

export const AVATAR_CATALOG: AvatarMeta[] = [
  { id: 'crown', label: 'มงกุฎ', bg: 'linear-gradient(135deg, #ffb703, #f48c06)', Icon: Crown },
  { id: 'flame', label: 'เปลวไฟ', bg: 'linear-gradient(135deg, #ff3b7f, #f97316)', Icon: Flame },
  { id: 'glasses', label: 'สายชิล', bg: 'linear-gradient(135deg, #22d3ee, #2563eb)', Icon: Glasses },
  { id: 'cat', label: 'แมวเหมียว', bg: 'linear-gradient(135deg, #c084fc, #7c3aed)', Icon: Cat },
  { id: 'star', label: 'ดาวเด่น', bg: 'linear-gradient(135deg, #facc15, #eab308)', Icon: Star },
  { id: 'bolt', label: 'สายฟ้า', bg: 'linear-gradient(135deg, #38bdf8, #6366f1)', Icon: Zap },
  { id: 'diamond', label: 'เพชร', bg: 'linear-gradient(135deg, #f472b6, #db2777)', Icon: Diamond },
  { id: 'heart', label: 'หัวใจ', bg: 'linear-gradient(135deg, #fb7185, #e11d48)', Icon: Heart },
  { id: 'music', label: 'สายตื๊ด', bg: 'linear-gradient(135deg, #34d399, #059669)', Icon: Music },
  { id: 'rocket', label: 'จรวด', bg: 'linear-gradient(135deg, #fb923c, #dc2626)', Icon: Rocket },
  { id: 'moon', label: 'สายดึก', bg: 'linear-gradient(135deg, #818cf8, #4f46e5)', Icon: Moon },
  { id: 'clover', label: 'สายดวง', bg: 'linear-gradient(135deg, #4ade80, #16a34a)', Icon: Clover },
  { id: 'ghost', label: 'สายวาป', bg: 'linear-gradient(135deg, #a78bfa, #ec4899)', Icon: Ghost },
  { id: 'shield', label: 'สายแทงก์', bg: 'linear-gradient(135deg, #2dd4bf, #0284c7)', Icon: Shield },
  { id: 'wine', label: 'คอแข็ง', bg: 'linear-gradient(135deg, #f43f5e, #9333ea)', Icon: Wine },
  { id: 'skull', label: 'สายโหด', bg: 'linear-gradient(135deg, #64748b, #334155)', Icon: Skull },
];

export const AVATAR_IDS = AVATAR_CATALOG.map((a) => a.id);

const LEGACY_EMOJI_MAP: Record<string, string> = {
  '😎': 'glasses',
  '🤠': 'crown',
  '🦊': 'cat',
  '🐻': 'shield',
  '🐸': 'clover',
  '🦁': 'star',
  '🐙': 'moon',
  '🦄': 'diamond',
  '👻': 'ghost',
  '🤖': 'bolt',
  '🌶️': 'flame',
  '🍻': 'wine',
  '👑': 'crown',
  '🔥': 'flame',
  '⚡': 'bolt',
  '🎭': 'music',
};

export function normalizeAvatarId(raw: string): string {
  if (AVATAR_CATALOG.some((a) => a.id === raw)) return raw;
  return LEGACY_EMOJI_MAP[raw] ?? 'crown';
}
