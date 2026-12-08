import type { WheelSlice } from '../types/party';

export const WHEEL_COLORS = [
  '#ff3b7f',
  '#ffb703',
  '#22d3ee',
  '#a855f7',
  '#10b981',
  '#f97316',
  '#3b82f6',
  '#ec4899',
];

export const DEFAULT_PUNISHMENT_SLICES: WheelSlice[] = [
  { id: 'w-1', label: 'หมดแก้ว! 🍺', color: '#ff3b7f' },
  { id: 'w-2', label: 'รอดตัวเฉย! 😎', color: '#10b981' },
  { id: 'w-3', label: 'ชวนเพื่อน 1 คน', color: '#ffb703' },
  { id: 'w-4', label: 'คนซ้ายโดน! ⬅️', color: '#22d3ee' },
  { id: 'w-5', label: 'โดนทั้งวง! 🔥', color: '#a855f7' },
  { id: 'w-6', label: 'คนขวาโดน! ➡️', color: '#f97316' },
  { id: 'w-7', label: 'รับโทษ 2 เท่า 💀', color: '#ec4899' },
  { id: 'w-8', label: 'สั่งเพื่อน 1 อย่าง 👑', color: '#3b82f6' },
];
