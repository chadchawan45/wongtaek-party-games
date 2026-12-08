import { createContext, useContext } from 'react';
import type {
  ClientMessage,
  RoomMember,
  RoomPublicState,
  SpyfallSecretPayload,
} from '../types/room';

export type RoomConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface RoomContextValue {
  status: RoomConnectionStatus;
  room: RoomPublicState | null;
  memberId: string | null;
  me: RoomMember | null;
  isHost: boolean;
  spyfallSecret: SpyfallSecretPayload | null;
  errorMessage: string | null;
  clearError: () => void;
  createRoom: (name: string, avatar: string) => void;
  joinRoom: (code: string, name: string, avatar: string) => void;
  leaveRoom: () => void;
  sendAction: (action: ClientMessage) => void;
  activePunishmentText: string;
  activePunishmentEmoji: string;
  activePunishmentLabel: string;
}

export const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoom(): RoomContextValue {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoom must be used within a RoomProvider');
  return ctx;
}
