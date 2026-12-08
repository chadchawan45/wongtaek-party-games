import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUNISHMENT_PRESETS } from './PartyContext';
import { RoomContext, type RoomConnectionStatus, type RoomContextValue } from './RoomContext';
import { useVip } from './VipContext';
import type {
  ClientMessage,
  RoomPublicState,
  ServerMessage,
  SpyfallSecretPayload,
} from '../types/room';
import { soundEngine } from '../utils/sound';

const SESSION_STORAGE_KEY = 'wongtaek_room_session_v1';

interface SavedRoomSession {
  code: string;
  memberId: string;
}

function loadSavedSession(): SavedRoomSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRoomSession>;
    if (parsed.code && parsed.memberId) {
      return { code: parsed.code, memberId: parsed.memberId };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveSession(session: SavedRoomSession | null): void {
  try {
    if (session) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function getWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export const RoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isVip } = useVip();
  const [status, setStatus] = useState<RoomConnectionStatus>('disconnected');
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [spyfallSecret, setSpyfallSecret] = useState<SpyfallSecretPayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const memberIdRef = useRef<string | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalCloseRef = useRef(false);

  const closeSocket = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
  }, []);

  const connectAndSend = useCallback(
    function openSocketAndSend(initialMsg: ClientMessage) {
      closeSocket();
      intentionalCloseRef.current = false;
      setErrorMessage(null);
      setStatus('connecting');

      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        ws.send(JSON.stringify(initialMsg));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          if (msg.type === 'session_joined') {
            memberIdRef.current = msg.memberId;
            roomCodeRef.current = msg.state.code;
            setMemberId(msg.memberId);
            setRoom(msg.state);
            setErrorMessage(null);
            saveSession({ code: msg.state.code, memberId: msg.memberId });
            soundEngine.playSuccess();
            return;
          }

          if (msg.type === 'room_state') {
            setRoom(msg.state);
            if (msg.state.spyfall.phase !== 'play') {
              setSpyfallSecret(null);
            }
            // Play matching SFX for key synced room events
            switch (msg.event) {
              case 'ohana_card_drawn':
              case 'tod_prompt_drawn':
              case 'never_next_card':
              case 'likely_next_card':
                soundEngine.playCardFlip();
                break;
              case 'ohana_shuffled':
              case 'never_shuffled':
              case 'spyfall_started':
                soundEngine.playShuffle();
                break;
              case 'penalty_added':
                soundEngine.playPenalty();
                break;
              case 'bomb_exploded':
                soundEngine.playBoom();
                break;
              case 'bomb_passed':
              case 'member_joined':
                soundEngine.playTap();
                break;
              case 'spyfall_revealed':
              case 'likely_revealed':
              case 'wheel_landed':
              case 'tod_accepted':
                soundEngine.playSuccess();
                break;
              default:
                break;
            }
            return;
          }

          if (msg.type === 'spyfall_secret') {
            setSpyfallSecret(msg.secret);
            return;
          }

          if (msg.type === 'bomb_tick') {
            // Only tick/vibrate intensely on the phone currently holding the bomb (and subtle tick for others)
            if (msg.holderId === memberIdRef.current) {
              soundEngine.playBombTick(msg.urgency);
            } else {
              soundEngine.playWheelTick();
            }
            return;
          }

          if (msg.type === 'kicked') {
            intentionalCloseRef.current = true;
            saveSession(null);
            memberIdRef.current = null;
            roomCodeRef.current = null;
            setRoom(null);
            setMemberId(null);
            setSpyfallSecret(null);
            setErrorMessage(msg.reason);
            setStatus('disconnected');
            closeSocket();
            return;
          }

          if (msg.type === 'error') {
            setErrorMessage(msg.message);
            if (!roomCodeRef.current) {
              intentionalCloseRef.current = true;
              saveSession(null);
              closeSocket();
              setStatus('disconnected');
            }
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onerror = () => {
        setErrorMessage('เชื่อมต่อเซิร์ฟเวอร์ห้องไม่ได้ กรุณาลองใหม่อีกครั้ง');
      };

      ws.onclose = () => {
        setStatus('disconnected');
        if (!intentionalCloseRef.current && roomCodeRef.current && memberIdRef.current) {
          const savedCode = roomCodeRef.current;
          const savedId = memberIdRef.current;
          reconnectTimerRef.current = window.setTimeout(() => {
            openSocketAndSend({
              type: 'reconnect_room',
              code: savedCode,
              memberId: savedId,
            });
          }, 1500);
        }
      };
    },
    [closeSocket]
  );

  // Auto-reconnect if the phone reloaded while inside a room
  useEffect(() => {
    const saved = loadSavedSession();
    let bootTimer: number | null = null;
    if (saved) {
      bootTimer = window.setTimeout(() => {
        connectAndSend({
          type: 'reconnect_room',
          code: saved.code,
          memberId: saved.memberId,
        });
      }, 0);
    }
    return () => {
      if (bootTimer !== null) window.clearTimeout(bootTimer);
      intentionalCloseRef.current = true;
      closeSocket();
    };
  }, [connectAndSend, closeSocket]);

  const createRoom = useCallback(
    (name: string, avatar: string) => {
      connectAndSend({ type: 'create_room', name, avatar, isVip });
    },
    [connectAndSend, isVip]
  );

  // If the player unlocks VIP while already in a non-VIP room, upgrade the live room automatically
  useEffect(() => {
    if (isVip && room && !room.isVip && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'upgrade_room_vip' } satisfies ClientMessage));
    }
  }, [isVip, room]);

  const joinRoom = useCallback(
    (code: string, name: string, avatar: string) => {
      connectAndSend({ type: 'join_room', code, name, avatar });
    },
    [connectAndSend]
  );

  const sendAction = useCallback((action: ClientMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(action));
  }, []);

  const leaveRoom = useCallback(() => {
    intentionalCloseRef.current = true;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'leave_room' } satisfies ClientMessage));
    }
    saveSession(null);
    memberIdRef.current = null;
    roomCodeRef.current = null;
    setRoom(null);
    setMemberId(null);
    setSpyfallSecret(null);
    setErrorMessage(null);
    closeSocket();
    setStatus('disconnected');
  }, [closeSocket]);

  const activePreset = useMemo(() => {
    const presetId = room?.punishment.preset ?? 'drink';
    return PUNISHMENT_PRESETS.find((p) => p.id === presetId) ?? PUNISHMENT_PRESETS[0];
  }, [room?.punishment.preset]);

  const activePunishmentText =
    room?.punishment.preset === 'custom' && room.punishment.customText.trim()
      ? room.punishment.customText.trim()
      : activePreset.shortAction;

  const me = useMemo(
    () => room?.members.find((m) => m.id === memberId) ?? null,
    [room, memberId]
  );

  const value = useMemo<RoomContextValue>(
    () => ({
      status,
      room,
      memberId,
      me,
      isHost: Boolean(room && memberId && room.hostId === memberId),
      spyfallSecret,
      errorMessage,
      clearError: () => setErrorMessage(null),
      createRoom,
      joinRoom,
      leaveRoom,
      sendAction,
      activePunishmentText,
      activePunishmentEmoji: activePreset.emoji,
      activePunishmentLabel: activePreset.label,
    }),
    [
      status,
      room,
      memberId,
      me,
      spyfallSecret,
      errorMessage,
      createRoom,
      joinRoom,
      leaveRoom,
      sendAction,
      activePunishmentText,
      activePreset,
    ]
  );

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
};
