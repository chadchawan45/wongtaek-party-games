import React from 'react';
import { Droplets, Pencil, Sparkles, Wine, Zap } from 'lucide-react';
import type { CardSuit, PunishmentPresetId } from '../types/party';
import { AVATAR_CATALOG, normalizeAvatarId } from '../data/avatarCatalog';
import { AnimalFaceSvg } from './AnimalAvatars';

export const PlayerAvatar: React.FC<{ avatar: string; size?: number }> = ({
  avatar,
  size = 28,
}) => {
  const id = normalizeAvatarId(avatar);
  const meta = AVATAR_CATALOG.find((a) => a.id === id) ?? AVATAR_CATALOG[0];
  const facePx = Math.round(size * 0.88);

  return (
    <span
      className="vector-avatar"
      aria-hidden="true"
      style={{
        inlineSize: `${size}px`,
        blockSize: `${size}px`,
        background: meta.bg,
        overflow: 'hidden',
      }}
    >
      <AnimalFaceSvg id={id} size={facePx} />
    </span>
  );
};

export const PunishmentIcon: React.FC<{ preset: PunishmentPresetId; size?: number }> = ({
  preset,
  size = 16,
}) => {
  switch (preset) {
    case 'drink':
      return <Wine size={size} aria-hidden="true" />;
    case 'water':
      return <Droplets size={size} aria-hidden="true" />;
    case 'powder':
      return <Sparkles size={size} aria-hidden="true" />;
    case 'funny':
      return <Zap size={size} aria-hidden="true" />;
    case 'custom':
    default:
      return <Pencil size={size} aria-hidden="true" />;
  }
};

export const SuitSvg: React.FC<{ suit: CardSuit; size?: number }> = ({ suit, size = 24 }) => {
  switch (suit) {
    case 'hearts':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2L20.5 12L12 22L3.5 12L12 2Z" />
        </svg>
      );
    case 'spades':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2C9 6.5 3.5 9.8 3.5 14.2C3.5 16.9 5.5 18.8 7.9 18.8C9.3 18.8 10.4 18.1 11.1 17.2C10.9 19.2 10 20.8 8.4 22H15.6C14 20.8 13.1 19.2 12.9 17.2C13.6 18.1 14.7 18.8 16.1 18.8C18.5 18.8 20.5 16.9 20.5 14.2C20.5 9.8 15 6.5 12 2Z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.5C9.7 2.5 7.9 4.3 7.9 6.6C7.9 7.5 8.2 8.3 8.7 9C8.2 8.8 7.6 8.6 6.9 8.6C4.6 8.6 2.8 10.4 2.8 12.7C2.8 15 4.6 16.8 6.9 16.8C8.6 16.8 10 15.8 10.6 14.4C10.4 17.3 9.5 19.9 8.2 21.5H15.8C14.5 19.9 13.6 17.3 13.4 14.4C14 15.8 15.4 16.8 17.1 16.8C19.4 16.8 21.2 15 21.2 12.7C21.2 10.4 19.4 8.6 17.1 8.6C16.4 8.6 15.8 8.8 15.3 9C15.8 8.3 16.1 7.5 16.1 6.6C16.1 4.3 14.3 2.5 12 2.5Z" />
        </svg>
      );
  }
};

export const WheelPointerSvg: React.FC = () => (
  <svg
    width="34"
    height="38"
    viewBox="0 0 34 38"
    fill="none"
    aria-hidden="true"
    className="wheel-pointer-svg"
  >
    <path
      d="M17 36L3 10C1.8 7.8 3.4 5 6 5H28C30.6 5 32.2 7.8 31 10L17 36Z"
      fill="url(#ptrGrad)"
      stroke="#fff7d6"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <circle cx="17" cy="13" r="3.5" fill="#160d00" />
    <defs>
      <linearGradient id="ptrGrad" x1="17" y1="5" x2="17" y2="36" gradientUnits="userSpaceOnUse">
        <stop stopColor="#ffd166" />
        <stop offset="1" stopColor="#ff3b7f" />
      </linearGradient>
    </defs>
  </svg>
);
