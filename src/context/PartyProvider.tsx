import React, { useEffect, useMemo, useState } from 'react';
import type { Player, PunishmentConfig } from '../types/party';
import { createId } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import {
  PartyContext,
  type PartyContextValue,
  PLAYER_AVATARS,
  PUNISHMENT_PRESETS,
} from './PartyContext';

import { normalizeAvatarId } from '../data/avatarCatalog';

const DEFAULT_PLAYERS: Player[] = [
  { id: 'p-1', name: 'ต้น', avatar: 'glasses', penalties: 0 },
  { id: 'p-2', name: 'มุก', avatar: 'cat', penalties: 0 },
  { id: 'p-3', name: 'บอส', avatar: 'crown', penalties: 0 },
  { id: 'p-4', name: 'พลอย', avatar: 'diamond', penalties: 0 },
  { id: 'p-5', name: 'เจมส์', avatar: 'clover', penalties: 0 },
];

interface StoredSettings {
  players: Player[];
  punishment: PunishmentConfig;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  noPointingRule: boolean;
}

const STORAGE_KEY = 'wongtaek_party_settings_v1';

function loadInitialSettings(): StoredSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredSettings>;
      return {
        players:
          Array.isArray(parsed.players) && parsed.players.length > 0
            ? parsed.players.map((p) => ({ ...p, avatar: normalizeAvatarId(p.avatar) }))
            : DEFAULT_PLAYERS,
        punishment: parsed.punishment ?? { preset: 'drink', customText: '' },
        soundEnabled: parsed.soundEnabled ?? true,
        hapticsEnabled: parsed.hapticsEnabled ?? true,
        noPointingRule: parsed.noPointingRule ?? true,
      };
    }
  } catch {
    // Fallback to defaults if storage unavailable
  }
  return {
    players: DEFAULT_PLAYERS,
    punishment: { preset: 'drink', customText: '' },
    soundEnabled: true,
    hapticsEnabled: true,
    noPointingRule: true,
  };
}

export const PartyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<StoredSettings>(() => loadInitialSettings());

  useEffect(() => {
    soundEngine.soundEnabled = settings.soundEnabled;
    soundEngine.hapticsEnabled = settings.hapticsEnabled;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const activePreset = useMemo(
    () =>
      PUNISHMENT_PRESETS.find((p) => p.id === settings.punishment.preset) ?? PUNISHMENT_PRESETS[0],
    [settings.punishment.preset]
  );

  const activePunishmentText =
    settings.punishment.preset === 'custom' && settings.punishment.customText.trim()
      ? settings.punishment.customText.trim()
      : activePreset.shortAction;

  const value = useMemo<PartyContextValue>(
    () => ({
      players: settings.players,
      punishment: settings.punishment,
      activePunishmentText,
      activePunishmentEmoji: activePreset.emoji,
      activePunishmentLabel: activePreset.label,
      soundEnabled: settings.soundEnabled,
      hapticsEnabled: settings.hapticsEnabled,
      noPointingRule: settings.noPointingRule,
      addPlayer: (rawName, avatar) => {
        const name = rawName.trim();
        if (!name) return;
        setSettings((prev) => {
          const pickedAvatar =
            avatar ?? PLAYER_AVATARS[prev.players.length % PLAYER_AVATARS.length];
          return {
            ...prev,
            players: [
              ...prev.players,
              { id: createId('player'), name, avatar: pickedAvatar, penalties: 0 },
            ],
          };
        });
      },
      removePlayer: (id) => {
        setSettings((prev) => ({
          ...prev,
          players: prev.players.filter((p) => p.id !== id),
        }));
      },
      movePlayer: (index, direction) => {
        setSettings((prev) => {
          const nextIndex = index + direction;
          if (nextIndex < 0 || nextIndex >= prev.players.length) return prev;
          const copy = [...prev.players];
          [copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]];
          return { ...prev, players: copy };
        });
      },
      incrementPenalty: (playerId, amount = 1) => {
        soundEngine.playPenalty();
        setSettings((prev) => ({
          ...prev,
          players: prev.players.map((p) =>
            p.id === playerId ? { ...p, penalties: Math.max(0, p.penalties + amount) } : p
          ),
        }));
      },
      resetPenalties: () => {
        setSettings((prev) => ({
          ...prev,
          players: prev.players.map((p) => ({ ...p, penalties: 0 })),
        }));
      },
      setPunishmentPreset: (preset) => {
        setSettings((prev) => ({
          ...prev,
          punishment: { ...prev.punishment, preset },
        }));
      },
      setCustomPunishmentText: (customText) => {
        setSettings((prev) => ({
          ...prev,
          punishment: { ...prev.punishment, customText },
        }));
      },
      toggleSound: () => {
        setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
      },
      toggleHaptics: () => {
        setSettings((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }));
      },
      toggleNoPointingRule: () => {
        setSettings((prev) => ({ ...prev, noPointingRule: !prev.noPointingRule }));
      },
    }),
    [settings, activePunishmentText, activePreset]
  );

  return <PartyContext.Provider value={value}>{children}</PartyContext.Provider>;
};
