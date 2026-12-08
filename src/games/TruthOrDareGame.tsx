import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Dices,
  Flame,
  MessageCircleQuestion,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Skull,
  Snowflake,
  Wine,
} from 'lucide-react';
import { DEFAULT_TRUTH_OR_DARE, HEAT_LEVEL_META } from '../data/truthOrDareData';
import type { HeatLevel, TruthOrDarePrompt } from '../types/party';
import { createId, pickRandom } from '../utils/shuffle';
import { buildTruthOrDarePool, mapAdminToTruthOrDare } from '../utils/promptQuota';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { useVip } from '../context/VipContext';
import { PlayerAvatar } from '../components/PartyGraphics';
import { NativeDialog } from '../components/NativeDialog';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface TruthOrDareGameProps {
  onBack: () => void;
}

const CUSTOM_TOD_KEY = 'wongtaek_custom_tod_v1';

function loadCustomPrompts(): TruthOrDarePrompt[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TOD_KEY);
    if (raw) return JSON.parse(raw) as TruthOrDarePrompt[];
  } catch {
    // Ignore
  }
  return [];
}

const HeatIcon: React.FC<{ level: HeatLevel; size?: number }> = ({ level, size = 14 }) => {
  if (level === 'chill') return <Snowflake size={size} aria-hidden="true" />;
  if (level === 'party') return <Wine size={size} aria-hidden="true" />;
  return <Flame size={size} aria-hidden="true" />;
};

export const TruthOrDareGame: React.FC<TruthOrDareGameProps> = () => {
  const { players, incrementPenalty } = useParty();
  const { isVip, siteConfig, adminPrompts, openVipModal } = useVip();

  const [selectedLevels, setSelectedLevels] = useState<HeatLevel[]>(['chill', 'party']);
  const [turnMode, setTurnMode] = useState<'random' | 'circle'>('random');
  const [playerIndex, setPlayerIndex] = useState(0);
  const [isSpinningPlayer, setIsSpinningPlayer] = useState(false);

  const [customPrompts, setCustomPrompts] = useState<TruthOrDarePrompt[]>(() => loadCustomPrompts());
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [questionsPlayed, setQuestionsPlayed] = useState(0);
  const [activePrompt, setActivePrompt] = useState<TruthOrDarePrompt | null>(null);

  const freeLimit = siteConfig.freeQuestionLimit;
  const vipLimit = siteConfig.vipQuestionLimit;
  const questionLimit = isVip ? vipLimit : freeLimit;
  const reachedLimit = questionsPlayed >= questionLimit && !activePrompt;

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newType, setNewType] = useState<'truth' | 'dare'>('dare');
  const [newLevel, setNewLevel] = useState<HeatLevel>('party');
  const [newText, setNewText] = useState('');

  const allBuiltIn = useMemo(
    () => [...mapAdminToTruthOrDare(adminPrompts), ...DEFAULT_TRUTH_OR_DARE],
    [adminPrompts]
  );

  const activePool = useMemo(
    () => buildTruthOrDarePool(allBuiltIn, customPrompts, selectedLevels, isVip, questionLimit),
    [allBuiltIn, customPrompts, selectedLevels, isVip, questionLimit]
  );

  const currentPlayer = players[playerIndex % Math.max(1, players.length)];

  const toggleLevel = (lvl: HeatLevel) => {
    soundEngine.playTap();
    setSelectedLevels((prev) => {
      if (prev.includes(lvl)) {
        return prev.length > 1 ? prev.filter((l) => l !== lvl) : prev;
      }
      return [...prev, lvl];
    });
  };

  const pickNextPlayer = () => {
    if (players.length === 0) return;
    setActivePrompt(null);

    if (turnMode === 'circle') {
      soundEngine.playTap();
      setPlayerIndex((prev) => (prev + 1) % players.length);
      return;
    }

    setIsSpinningPlayer(true);
    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks += 1;
      soundEngine.playWheelTick();
      setPlayerIndex((prev) => (prev + 1 + Math.floor(Math.random() * players.length)) % players.length);
      if (ticks >= 9) {
        window.clearInterval(interval);
        setPlayerIndex(Math.floor(Math.random() * players.length));
        setIsSpinningPlayer(false);
        soundEngine.playSuccess();
      }
    }, 80);
  };

  const drawPrompt = (choice: 'truth' | 'dare' | 'random', isReroll = false) => {
    if (!isReroll && questionsPlayed >= questionLimit) {
      soundEngine.playTap();
      if (!isVip) {
        openVipModal(`โหมดฟรีเล่นได้ ${freeLimit} คำถามต่อรอบ — ปลดล็อก VIP เพื่อเพิ่มเป็น ${vipLimit} คำถาม!`);
      }
      return;
    }
    const type = choice === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : choice;
    const matching = activePool.filter((p) => p.type === type);
    let pool = matching.filter((p) => !usedIds.includes(p.id));
    if (pool.length === 0) {
      pool = matching;
      setUsedIds([]);
    }
    if (pool.length === 0) return;

    const picked = pickRandom(pool, activePrompt ?? undefined);
    soundEngine.playCardFlip();
    setActivePrompt(picked);
    setUsedIds((prev) => [...prev, picked.id]);
    if (!isReroll) {
      setQuestionsPlayed((c) => c + 1);
    }
  };

  const resetRound = () => {
    soundEngine.playShuffle();
    setQuestionsPlayed(0);
    setUsedIds([]);
    setActivePrompt(null);
  };

  const handleComplete = (accepted: boolean) => {
    if (accepted) {
      soundEngine.playSuccess();
    } else if (currentPlayer) {
      incrementPenalty(currentPlayer.id, 1);
    }
    pickNextPlayer();
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;
    const entry: TruthOrDarePrompt = {
      id: createId('tod'),
      type: newType,
      level: newLevel,
      text: clean,
      isCustom: true,
    };
    const next = [entry, ...customPrompts];
    setCustomPrompts(next);
    try {
      localStorage.setItem(CUSTOM_TOD_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    soundEngine.playSuccess();
    setNewText('');
    setAddModalOpen(false);
  };

  return (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <img
            src="/art/truth-dare.jpg"
            alt=""
            width={36}
            height={36}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">กล้าหรือท้า</h1>
        </div>
        <div className="nav-controls">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setTurnMode((m) => (m === 'random' ? 'circle' : 'random'));
            }}
          >
            <Shuffle size={14} aria-hidden="true" />
            {turnMode === 'random' ? 'สุ่มคน' : 'วนวง'}
          </button>
          <button
            type="button"
            className="nav-pill"
            aria-label="เพิ่มโจทย์ลงกอง (VIP)"
            onClick={() => {
              soundEngine.playTap();
              if (!isVip) {
                openVipModal('ปลดล็อก VIP เพื่อเพิ่มคำถามและคำท้าของวงคุณเองลงกองได้ไม่จำกัด!');
                return;
              }
              setAddModalOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            {!isVip ? <Crown size={13} color="#ffd166" aria-hidden="true" /> : null}
          </button>
        </div>
      </div>

      <div className="pill-scroll">
        {(['chill', 'party', 'spicy'] as HeatLevel[]).map((lvl) => {
          const meta = HEAT_LEVEL_META[lvl];
          const active = selectedLevels.includes(lvl);
          return (
            <button
              key={lvl}
              type="button"
              className={`filter-pill ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              onClick={() => toggleLevel(lvl)}
            >
              <HeatIcon level={lvl} />
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>

      <div
        className={`prompt-showcase ${
          activePrompt ? (activePrompt.type === 'truth' ? 'is-truth' : 'is-dare') : ''
        }`}
      >
        <span className="rule-chip">
          ข้อที่ {Math.min(questionsPlayed, questionLimit)} / {questionLimit}
        </span>

        {currentPlayer ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span className="rule-chip rule-chip-amber" style={{ fontSize: '0.96rem', paddingInlineStart: '0.35rem' }}>
              <PlayerAvatar avatar={currentPlayer.avatar} size={22} />
              <span>{currentPlayer.name}</span>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={isSpinningPlayer}
              onClick={pickNextPlayer}
              aria-label="เปลี่ยนคน"
            >
              <Dices size={16} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {reachedLimit ? (
          <>
            <h2 className="prompt-text">
              {isVip
                ? `เล่นครบ ${vipLimit} คำถามแล้ว!`
                : `ครบโควตาฟรี ${freeLimit} คำถามแล้ว!`}
            </h2>
            {!isVip ? (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() =>
                  openVipModal(
                    `ปลดล็อก VIP เพื่อเพิ่มโควตาจาก ${freeLimit} เป็น ${vipLimit} คำถามต่อรอบ!`
                  )
                }
              >
                <Crown size={18} aria-hidden="true" /> ปลดล็อก VIP เล่นเพิ่มได้ถึง {vipLimit} ข้อ
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary btn-block" onClick={resetRound}>
              <RotateCcw size={16} aria-hidden="true" /> สับกองเริ่มรอบใหม่
            </button>
          </>
        ) : !activePrompt ? (
          <>
            <h2 className="prompt-text">จะเลือก กล้า หรือ ท้า?</h2>
            <div className="action-stack two-col">
              <button
                type="button"
                className="btn btn-cyan btn-lg"
                disabled={isSpinningPlayer}
                onClick={() => drawPrompt('truth')}
              >
                <MessageCircleQuestion size={19} aria-hidden="true" /> กล้า (Truth)
              </button>
              <button
                type="button"
                className="btn btn-rose btn-lg"
                disabled={isSpinningPlayer}
                onClick={() => drawPrompt('dare')}
              >
                <Flame size={19} aria-hidden="true" /> ท้า (Dare)
              </button>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              disabled={isSpinningPlayer}
              onClick={() => drawPrompt('random')}
            >
              <Dices size={17} aria-hidden="true" /> สุ่มให้เลย
            </button>
          </>
        ) : (
          <>
            <span
              className={`rule-chip ${
                activePrompt.type === 'truth' ? 'rule-chip-cyan' : 'rule-chip-danger'
              }`}
            >
              {activePrompt.type === 'truth' ? (
                <MessageCircleQuestion size={14} aria-hidden="true" />
              ) : (
                <Flame size={14} aria-hidden="true" />
              )}
              <span>{activePrompt.type === 'truth' ? 'กล้า (TRUTH)' : 'ท้า (DARE)'}</span>
              <span>·</span>
              <HeatIcon level={activePrompt.level} size={13} />
            </span>

            <p className="prompt-text">{activePrompt.text}</p>

            <div className="action-stack two-col">
              <button
                type="button"
                className="btn btn-emerald btn-lg"
                onClick={() => handleComplete(true)}
              >
                <Check size={19} aria-hidden="true" /> ทำสำเร็จ
              </button>
              <button
                type="button"
                className="btn btn-rose btn-lg"
                onClick={() => handleComplete(false)}
              >
                <Skull size={19} aria-hidden="true" /> ไม่กล้า รับโทษ
              </button>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => drawPrompt(activePrompt.type, true)}
            >
              <RefreshCw size={14} aria-hidden="true" /> เปลี่ยนข้อ
            </button>
          </>
        )}
      </div>

      <PenaltyQuickBar />

      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="เพิ่มโจทย์ลงกอง"
      >
        <form onSubmit={handleSaveCustom} style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="pill-group">
            <button
              type="button"
              className={`filter-pill ${newType === 'truth' ? 'is-active' : ''}`}
              aria-pressed={newType === 'truth'}
              onClick={() => setNewType('truth')}
            >
              <MessageCircleQuestion size={14} aria-hidden="true" /> กล้า
            </button>
            <button
              type="button"
              className={`filter-pill ${newType === 'dare' ? 'is-active' : ''}`}
              aria-pressed={newType === 'dare'}
              onClick={() => setNewType('dare')}
            >
              <Flame size={14} aria-hidden="true" /> ท้า
            </button>
          </div>
          <div className="pill-group">
            {(['chill', 'party', 'spicy'] as HeatLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`filter-pill ${newLevel === lvl ? 'is-active' : ''}`}
                aria-pressed={newLevel === lvl}
                onClick={() => setNewLevel(lvl)}
              >
                <HeatIcon level={lvl} /> {HEAT_LEVEL_META[lvl].label}
              </button>
            ))}
          </div>
          <textarea
            className="text-area"
            rows={3}
            placeholder="พิมพ์คำถามหรือคำท้า..."
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={!newText.trim()}>
            เพิ่มลงกอง
          </button>
        </form>
      </NativeDialog>
    </div>
  );
};
