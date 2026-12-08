import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Dices, Flame, Plus, Shuffle, Skull } from 'lucide-react';
import { DEFAULT_TRUTH_OR_DARE, HEAT_LEVEL_META } from '../data/truthOrDareData';
import type { HeatLevel, TruthOrDarePrompt } from '../types/party';
import { createId, pickRandom } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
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
    // Ignore storage errors
  }
  return [];
}

export const TruthOrDareGame: React.FC<TruthOrDareGameProps> = ({ onBack }) => {
  const { players, incrementPenalty, activePunishmentEmoji, activePunishmentText } = useParty();

  const [selectedLevels, setSelectedLevels] = useState<HeatLevel[]>(['chill', 'party']);
  const [turnMode, setTurnMode] = useState<'random' | 'circle'>('random');
  const [playerIndex, setPlayerIndex] = useState(0);
  const [isSpinningPlayer, setIsSpinningPlayer] = useState(false);

  const [customPrompts, setCustomPrompts] = useState<TruthOrDarePrompt[]>(() => loadCustomPrompts());
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [activePrompt, setActivePrompt] = useState<TruthOrDarePrompt | null>(null);

  // Add custom prompt modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newType, setNewType] = useState<'truth' | 'dare'>('dare');
  const [newLevel, setNewLevel] = useState<HeatLevel>('party');
  const [newText, setNewText] = useState('');

  const allPrompts = useMemo(
    () => [...customPrompts, ...DEFAULT_TRUTH_OR_DARE],
    [customPrompts]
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

    // Animated random spin across players
    setIsSpinningPlayer(true);
    let ticks = 0;
    const totalTicks = 10;
    const interval = window.setInterval(() => {
      ticks += 1;
      soundEngine.playWheelTick();
      setPlayerIndex((prev) => (prev + 1 + Math.floor(Math.random() * players.length)) % players.length);
      if (ticks >= totalTicks) {
        window.clearInterval(interval);
        const finalIdx = Math.floor(Math.random() * players.length);
        setPlayerIndex(finalIdx);
        setIsSpinningPlayer(false);
        soundEngine.playSuccess();
      }
    }, 85);
  };

  const drawPrompt = (choice: 'truth' | 'dare' | 'random') => {
    const type = choice === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : choice;
    const matching = allPrompts.filter(
      (p) => p.type === type && selectedLevels.includes(p.level)
    );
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
      // Ignore storage error
    }
    soundEngine.playSuccess();
    setNewText('');
    setAddModalOpen(false);
  };

  const poolCount = allPrompts.filter((p) => selectedLevels.includes(p.level)).length;

  return (
    <div>
      {/* Header */}
      <div className="game-header-bar">
        <div className="game-header-left">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              onBack();
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            หน้าหลัก
          </button>
          <div>
            <h1 className="game-page-title">🔥 กล้าหรือท้า (Truth or Dare)</h1>
            <p className="game-page-sub">
              พร้อมเล่น {poolCount} ข้อ • ไม่กล้าทำ = {activePunishmentEmoji} {activePunishmentText}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            soundEngine.playTap();
            setAddModalOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          แอบเพิ่มคำถาม/คำท้าเอง
        </button>
      </div>

      {/* Controls: Heat Levels & Turn Mode */}
      <div
        className="surface-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
          flexWrap: 'wrap',
          marginBlockEnd: '1.25rem',
        }}
      >
        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBlockEnd: '0.35rem' }}>
            ระดับความแรง (เลือกผสมได้):
          </div>
          <div className="pill-group">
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
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBlockEnd: '0.35rem' }}>
            วิธีเลือกคนโดน:
          </div>
          <div className="pill-group">
            <button
              type="button"
              className={`filter-pill ${turnMode === 'random' ? 'is-active' : ''}`}
              aria-pressed={turnMode === 'random'}
              onClick={() => setTurnMode('random')}
            >
              <Shuffle size={14} aria-hidden="true" /> สุ่มคนโดน
            </button>
            <button
              type="button"
              className={`filter-pill ${turnMode === 'circle' ? 'is-active' : ''}`}
              aria-pressed={turnMode === 'circle'}
              onClick={() => setTurnMode('circle')}
            >
              🔄 วนตามวง
            </button>
          </div>
        </div>
      </div>

      {/* Main Prompt Stage */}
      <div
        className={`prompt-showcase ${
          activePrompt ? (activePrompt.type === 'truth' ? 'is-truth' : 'is-dare') : ''
        }`}
      >
        {/* Active Player Pill */}
        {currentPlayer ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className="rule-chip rule-chip-amber" style={{ fontSize: '1.05rem', padding: '0.45rem 1.05rem' }}>
              🎯 ตาของ: <strong>{currentPlayer.avatar} {currentPlayer.name}</strong>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={isSpinningPlayer}
              onClick={pickNextPlayer}
            >
              <Dices size={16} aria-hidden="true" />
              เปลี่ยนคน
            </button>
          </div>
        ) : null}

        {!activePrompt ? (
          <>
            <h2 className="prompt-text" style={{ fontSize: 'clamp(1.3rem, 3.2vw, 1.75rem)' }}>
              {currentPlayer ? `${currentPlayer.name} จะเลือกอะไรดี?` : 'เลือก กล้า หรือ ท้า!'}
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', maxInlineSize: '42ch' }}>
              เลือก "กล้า (Truth)" เพื่อตอบความจริงแบบห้ามโกหก หรือ "ท้า (Dare)" เพื่อทำภารกิจสุดปั่น!
            </p>
            <div className="pill-group" style={{ justifyContent: 'center', marginBlockStart: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-cyan btn-lg"
                disabled={isSpinningPlayer}
                onClick={() => drawPrompt('truth')}
              >
                💬 กล้า (Truth)
              </button>
              <button
                type="button"
                className="btn btn-rose btn-lg"
                disabled={isSpinningPlayer}
                onClick={() => drawPrompt('dare')}
              >
                <Flame size={20} aria-hidden="true" />
                ท้า (Dare)
              </button>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={isSpinningPlayer}
                onClick={() => drawPrompt('random')}
              >
                🎲 สุ่มให้เลย!
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="pill-group" style={{ justifyContent: 'center' }}>
              <span
                className={`rule-chip ${
                  activePrompt.type === 'truth' ? 'rule-chip-cyan' : 'rule-chip-danger'
                }`}
              >
                {activePrompt.type === 'truth' ? '💬 กล้า (TRUTH)' : '🔥 ท้า (DARE)'}
              </span>
              <span className="rule-chip">
                {HEAT_LEVEL_META[activePrompt.level].emoji}{' '}
                {HEAT_LEVEL_META[activePrompt.level].label}
              </span>
              {activePrompt.isCustom ? (
                <span className="rule-chip rule-chip-violet">✨ โจทย์ลับของวง</span>
              ) : null}
            </div>

            <p className="prompt-text">{activePrompt.text}</p>

            <div className="pill-group" style={{ justifyContent: 'center', marginBlockStart: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-emerald btn-lg"
                onClick={() => handleComplete(true)}
              >
                <Check size={20} aria-hidden="true" />
                ทำสำเร็จ / ตอบจริง!
              </button>
              <button
                type="button"
                className="btn btn-rose btn-lg"
                onClick={() => handleComplete(false)}
              >
                <Skull size={20} aria-hidden="true" />
                ไม่กล้า! รับบทลงโทษ ({activePunishmentEmoji})
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => drawPrompt(activePrompt.type)}
              >
                🔄 เปลี่ยนข้อ
              </button>
            </div>
          </>
        )}
      </div>

      <PenaltyQuickBar />

      {/* Custom Prompt Dialog */}
      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="✨ แอบเพิ่มคำถาม / คำท้าลงกองไพ่"
      >
        <form onSubmit={handleSaveCustom} style={{ display: 'grid', gap: '0.9rem' }}>
          <div>
            <div style={{ fontSize: '0.86rem', marginBlockEnd: '0.35rem', fontWeight: 600 }}>
              ประเภท:
            </div>
            <div className="pill-group">
              <button
                type="button"
                className={`filter-pill ${newType === 'truth' ? 'is-active' : ''}`}
                aria-pressed={newType === 'truth'}
                onClick={() => setNewType('truth')}
              >
                💬 กล้า (Truth)
              </button>
              <button
                type="button"
                className={`filter-pill ${newType === 'dare' ? 'is-active' : ''}`}
                aria-pressed={newType === 'dare'}
                onClick={() => setNewType('dare')}
              >
                🔥 ท้า (Dare)
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.86rem', marginBlockEnd: '0.35rem', fontWeight: 600 }}>
              ระดับความแรง:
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
                  {HEAT_LEVEL_META[lvl].emoji} {HEAT_LEVEL_META[lvl].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-tod-text"
              style={{ display: 'block', fontSize: '0.86rem', marginBlockEnd: '0.35rem', fontWeight: 600 }}
            >
              พิมพ์คำถามหรือคำท้าสุดปั่น:
            </label>
            <textarea
              id="custom-tod-text"
              className="text-area"
              rows={3}
              placeholder="เช่น โชว์สลิปโอนเงินล่าสุดให้เพื่อนดู หรือเล่าเรื่องตอนเมาเมื่อเดือนที่แล้ว..."
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAddModalOpen(false)}
            >
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!newText.trim()}>
              เพิ่มลงกอง!
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};
