import type {
  ActiveKingRule,
  CardRank,
  HeatLevel,
  LikelyCategory,
  MostLikelyPrompt,
  NeverCategory,
  NeverPrompt,
  OhanaCardRule,
  PlayingCard,
  PunishmentConfig,
  PunishmentPresetId,
  SpyfallLocation,
  SpyfallPackId,
  TruthOrDarePrompt,
  WheelSlice,
} from './party';

export type RoomGameId =
  | 'lobby'
  | 'ohana'
  | 'spyfall'
  | 'truth-or-dare'
  | 'never-have-i-ever'
  | 'most-likely'
  | 'time-bomb'
  | 'party-wheel';

export interface RoomMember {
  id: string;
  name: string;
  avatar: string;
  penalties: number;
  connected: boolean;
}

export interface RoomOhanaState {
  remainingCount: number;
  currentCard: PlayingCard | null;
  flipSeq: number;
  turnIndex: number;
  lastDrawerId: string | null;
  history: { card: PlayingCard; playerName: string }[];
  queenHolder: string | null;
  jackHolder: string | null;
  kingRules: ActiveKingRule[];
  kingsDrawn: number;
  duelPrompt: string;
  minigameTopic: string;
  tenAction: string;
  rules: Record<CardRank, OhanaCardRule>;
}

export interface SpyfallPublicReveal {
  location: SpyfallLocation;
  assignments: {
    memberId: string;
    name: string;
    avatar: string;
    isSpy: boolean;
    roleTitle: string;
  }[];
  spyGuessedLocationId: string | null;
  spyGuessedCorrectly: boolean | null;
}

export interface RoomSpyfallState {
  phase: 'setup' | 'play' | 'reveal';
  packId: SpyfallPackId;
  spyCount: 1 | 2;
  durationMinutes: number;
  endsAt: number | null;
  pausedRemainingSec: number | null;
  firstQuestionerName: string;
  roundSeq: number;
  reveal: SpyfallPublicReveal | null;
}

export interface SpyfallSecretPayload {
  roundSeq: number;
  isSpy: boolean;
  location: SpyfallLocation | null;
  roleTitle: string;
}

export interface RoomTruthOrDareState {
  selectedLevels: HeatLevel[];
  turnMode: 'random' | 'circle';
  targetMemberId: string | null;
  activePrompt: TruthOrDarePrompt | null;
  promptSeq: number;
  questionsPlayed: number;
  lastOutcome: { playerName: string; accepted: boolean } | null;
  poolCount: number;
}

export interface RoomNeverState {
  category: NeverCategory;
  currentPrompt: NeverPrompt | null;
  cardNumber: number;
  totalCount: number;
  responses: Record<string, 'did' | 'never'>;
}

export interface RoomMostLikelyState {
  category: LikelyCategory;
  currentPrompt: MostLikelyPrompt | null;
  cardNumber: number;
  totalCount: number;
  votes: Record<string, string>; // voterMemberId -> targetMemberId
  revealed: boolean;
}

export type BombSpeed = 'short' | 'normal' | 'long';

export interface RoomTimeBombState {
  speed: BombSpeed;
  phase: 'ready' | 'running' | 'exploded';
  category: string;
  holderId: string | null;
  passes: number;
  urgency: number; // 0..1 updated on passes/ticks
  explodedHolderId: string | null;
  roundSeq: number;
}

export interface RoomPartyWheelState {
  mode: 'punishment' | 'players' | 'custom';
  customSlices: WheelSlice[];
  spinSeq: number;
  targetRotation: number;
  winnerLabel: string | null;
  spinning: boolean;
}

export interface RoomPublicState {
  code: string;
  hostId: string;
  isVip: boolean;
  maxMembers: number;
  questionLimit: number;
  members: RoomMember[];
  punishment: PunishmentConfig;
  noPointingRule: boolean;
  activeGame: RoomGameId;
  ohana: RoomOhanaState;
  spyfall: RoomSpyfallState;
  truthOrDare: RoomTruthOrDareState;
  neverHaveIEver: RoomNeverState;
  mostLikely: RoomMostLikelyState;
  timeBomb: RoomTimeBombState;
  partyWheel: RoomPartyWheelState;
}

export type ClientMessage =
  | { type: 'create_room'; name: string; avatar: string; isVip?: boolean }
  | { type: 'upgrade_room_vip' }
  | { type: 'join_room'; code: string; name: string; avatar: string }
  | { type: 'reconnect_room'; code: string; memberId: string }
  | { type: 'leave_room' }
  | { type: 'select_game'; game: RoomGameId }
  | { type: 'update_punishment'; preset: PunishmentPresetId; customText?: string }
  | { type: 'toggle_no_pointing' }
  | { type: 'add_penalty'; targetMemberId: string; amount?: number }
  | { type: 'reset_penalties' }
  | { type: 'kick_member'; targetMemberId: string }
  // OHANA
  | { type: 'ohana_draw' }
  | { type: 'ohana_shuffle' }
  | { type: 'ohana_roll_helper'; helper: 'duel' | 'minigame' | 'action' }
  | { type: 'ohana_add_king_rule'; text: string }
  | { type: 'ohana_remove_king_rule'; ruleId: string }
  | { type: 'ohana_update_rule'; rank: CardRank; title: string; description: string }
  | { type: 'ohana_reset_rules' }
  // SPYFALL
  | {
      type: 'spyfall_config';
      packId?: SpyfallPackId;
      spyCount?: 1 | 2;
      durationMinutes?: number;
    }
  | { type: 'spyfall_start' }
  | { type: 'spyfall_toggle_pause' }
  | { type: 'spyfall_add_minute' }
  | { type: 'spyfall_spy_guess'; locationId: string }
  | { type: 'spyfall_reveal' }
  | { type: 'spyfall_back_setup' }
  // TRUTH OR DARE
  | { type: 'tod_toggle_level'; level: HeatLevel }
  | { type: 'tod_set_turn_mode'; turnMode: 'random' | 'circle' }
  | { type: 'tod_next_player' }
  | { type: 'tod_choose'; choice: 'truth' | 'dare' | 'random' }
  | { type: 'tod_complete'; accepted: boolean }
  | { type: 'tod_reset_round' }
  | { type: 'tod_add_custom'; promptType: 'truth' | 'dare'; level: HeatLevel; text: string }
  // NEVER HAVE I EVER
  | { type: 'never_set_category'; category: NeverCategory }
  | { type: 'never_next' }
  | { type: 'never_shuffle' }
  | { type: 'never_respond'; answer: 'did' | 'never' }
  | { type: 'never_add_custom'; category: Exclude<NeverCategory, 'all'>; text: string }
  // MOST LIKELY
  | { type: 'likely_set_category'; category: LikelyCategory }
  | { type: 'likely_vote'; targetMemberId: string }
  | { type: 'likely_reveal' }
  | { type: 'likely_next' }
  // TIME BOMB
  | { type: 'bomb_set_speed'; speed: BombSpeed }
  | { type: 'bomb_new_category' }
  | { type: 'bomb_start' }
  | { type: 'bomb_pass' }
  | { type: 'bomb_reset' }
  // PARTY WHEEL
  | { type: 'wheel_set_mode'; mode: 'punishment' | 'players' | 'custom' }
  | { type: 'wheel_add_slice'; label: string }
  | { type: 'wheel_remove_slice'; sliceId: string }
  | { type: 'wheel_spin' };

export type ServerMessage =
  | { type: 'session_joined'; memberId: string; state: RoomPublicState }
  | { type: 'room_state'; state: RoomPublicState; event?: string }
  | { type: 'spyfall_secret'; secret: SpyfallSecretPayload | null }
  | { type: 'bomb_tick'; urgency: number; holderId: string | null }
  | { type: 'kicked'; reason: string }
  | { type: 'error'; message: string };
