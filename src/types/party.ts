export type GameId =
  | 'hub'
  | 'ohana'
  | 'spyfall'
  | 'truth-or-dare'
  | 'never-have-i-ever'
  | 'most-likely'
  | 'time-bomb'
  | 'party-wheel';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  penalties: number;
}

export type PunishmentPresetId = 'drink' | 'water' | 'powder' | 'funny' | 'custom';

export interface PunishmentConfig {
  preset: PunishmentPresetId;
  customText: string;
}

export interface PunishmentPreset {
  id: PunishmentPresetId;
  label: string;
  emoji: string;
  shortAction: string;
  description: string;
}

export type CardRank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export interface PlayingCard {
  id: string;
  rank: CardRank;
  suit: CardSuit;
}

export interface OhanaCardRule {
  rank: CardRank;
  title: string;
  badge: string;
  description: string;
  accent: 'rose' | 'amber' | 'cyan' | 'emerald' | 'violet';
  helperType?: 'duel' | 'minigame' | 'action' | 'king' | 'queen' | 'jack';
}

export interface ActiveKingRule {
  id: string;
  text: string;
  author: string;
}

export type SpyfallPackId = 'all' | 'thai' | 'party' | 'daily';

export interface SpyfallLocation {
  id: string;
  name: string;
  emoji: string;
  pack: Exclude<SpyfallPackId, 'all'>;
  roles: string[];
}

export type HeatLevel = 'chill' | 'party' | 'spicy';

export interface TruthOrDarePrompt {
  id: string;
  type: 'truth' | 'dare';
  level: HeatLevel;
  text: string;
  isCustom?: boolean;
}

export type NeverCategory = 'all' | 'drinking' | 'love' | 'chaos' | 'spicy';

export interface NeverPrompt {
  id: string;
  category: Exclude<NeverCategory, 'all'>;
  text: string;
  isCustom?: boolean;
}

export type LikelyCategory = 'all' | 'party' | 'love' | 'funny' | 'wild';

export interface MostLikelyPrompt {
  id: string;
  category: Exclude<LikelyCategory, 'all'>;
  text: string;
}

export interface WheelSlice {
  id: string;
  label: string;
  color: string;
}
