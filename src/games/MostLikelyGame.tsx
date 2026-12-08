import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Shuffle, Timer } from 'lucide-react';
import { LIKELY_CATEGORIES, MOST_LIKELY_PROMPTS } from '../data/mostLikelyData';
import type { LikelyCategory, MostLikelyPrompt } from '../types/party';
import { shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface MostLikelyGameProps {
  onBack: () => void;
}

export const MostLikelyGame: React.FC<MostLikelyGameProps> = ({ onBack }) => {
  const { activePunishmentEmoji, activePunishmentText, noPointingRule } = useParty();

  const [category, setCategory] = useState<LikelyCategory>('all');
  const [deck, setDeck] = useState<MostLikelyPrompt[]>(() => shuffleArray(MOST_LIKELY_PROMPTS));
  const [index, setIndex] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [voteDone, setVoteDone] = useState(false);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      soundEngine.playCountdownBeep(true);
      const clearTimer = window.setTimeout(() => {
        setVoteDone(true);
        setCountdown(null);
      }, 900);
      return () => window.clearTimeout(clearTimer);
    }
    soundEngine.playCountdownBeep(false);
    const id = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 850);
    return () => window.clearTimeout(id);
  }, [countdown]);

  const handleCategoryChange = (next: LikelyCategory) => {
    soundEngine.playTap();
    setCategory(next);
    const pool =
      next === 'all'
        ? MOST_LIKELY_PROMPTS
        : MOST_LIKELY_PROMPTS.filter((item) => item.category === next);
    setDeck(shuffleArray(pool));
    setIndex(0);
    setCountdown(null);
    setVoteDone(false);
  };

  const handleNext = () => {
    soundEngine.playCardFlip();
    setCountdown(null);
    setVoteDone(false);
    if (index + 1 < deck.length) {
      setIndex((i) => i + 1);
    } else {
      const pool =
        category === 'all'
          ? MOST_LIKELY_PROMPTS
          : MOST_LIKELY_PROMPTS.filter((item) => item.category === category);
      setDeck(shuffleArray(pool));
      setIndex(0);
    }
  };

  const startCountdown = () => {
    setVoteDone(false);
    setCountdown(3);
  };

  const activePrompt = deck[index];
  const catMeta = LIKELY_CATEGORIES.find((c) => c.id === activePrompt?.category);

  return (
    <div>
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
            <h1 className="game-page-title">👉 ใครมีแนวโน้มสุด (Most Likely To)</h1>
            <p className="game-page-sub">
              นับ 3-2-1 แล้วโหวตพร้อมกัน! ใครโดนโหวตเยอะสุดรับ {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => handleCategoryChange(category)}
        >
          <Shuffle size={16} aria-hidden="true" />
          สับโจทย์ใหม่
        </button>
      </div>

      {noPointingRule ? (
        <div className="active-rules-strip">
          <span className="rule-chip rule-chip-danger">
            🚫 กฎห้ามชี้นิ้วเปิดอยู่! ให้ใช้ "พยักหน้า / ชี้ด้วยศอก / ตะโกนชื่อพร้อมกัน" แทนนะ ไม่งั้นโดน!
          </span>
        </div>
      ) : null}

      <div className="pill-group" style={{ marginBlockEnd: '1.25rem' }}>
        {LIKELY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-pill ${category === cat.id ? 'is-active' : ''}`}
            aria-pressed={category === cat.id}
            onClick={() => handleCategoryChange(cat.id)}
          >
            <span>{cat.emoji}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(16, 185, 129, 0.55)' }}>
        <div className="pill-group" style={{ justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-cyan">
            {catMeta?.emoji} {catMeta?.label ?? 'โหวตทั้งวง'}
          </span>
          <span className="rule-chip">
            ข้อที่ {index + 1} / {deck.length}
          </span>
        </div>

        <p className="prompt-text">{activePrompt?.text}</p>

        {countdown !== null ? (
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.5rem, 8vw, 4rem)',
              fontWeight: 800,
              color: countdown === 0 ? '#ff6b9d' : '#ffd166',
              lineHeight: 1.1,
            }}
          >
            {countdown > 0 ? countdown : noPointingRule ? '📣 ตะโกนชื่อเลย!' : '👉 ชี้เลย!'}
          </div>
        ) : voteDone ? (
          <div className="rule-chip rule-chip-amber" style={{ fontSize: '1rem', padding: '0.5rem 1rem' }}>
            🎯 ใครโดนโหวตเยอะสุดในตานี้ รับบทลงโทษไปเลย!
          </div>
        ) : null}

        <div className="pill-group" style={{ justifyContent: 'center', marginBlockStart: '0.35rem' }}>
          <button
            type="button"
            className="btn btn-emerald btn-lg"
            disabled={countdown !== null}
            onClick={startCountdown}
          >
            <Timer size={20} aria-hidden="true" />
            นับถอยหลัง 3... 2... 1!
          </button>
          <button type="button" className="btn btn-primary btn-lg" onClick={handleNext}>
            ข้อถัดไป
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <PenaltyQuickBar promptLabel="ใครคว้าแชมป์ข้อนี้? แตะชื่อเพื่อบันทึก (+1)" />
    </div>
  );
};
