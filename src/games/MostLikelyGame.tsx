import React, { useEffect, useState } from 'react';
import { ChevronRight, Megaphone, Shuffle, Target, Timer } from 'lucide-react';
import { LIKELY_CATEGORIES, MOST_LIKELY_PROMPTS } from '../data/mostLikelyData';
import type { LikelyCategory, MostLikelyPrompt } from '../types/party';
import { shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface MostLikelyGameProps {
  onBack: () => void;
}

export const MostLikelyGame: React.FC<MostLikelyGameProps> = () => {
  const { noPointingRule } = useParty();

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

  const activePrompt = deck[index];

  return (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <img
            src="/art/most-likely.jpg"
            alt=""
            width={36}
            height={36}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ใครมีแนวโน้มสุด</h1>
        </div>
        <button
          type="button"
          className="nav-pill icon-only"
          aria-label="สับโจทย์ใหม่"
          onClick={() => handleCategoryChange(category)}
        >
          <Shuffle size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="pill-scroll">
        {LIKELY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-pill ${category === cat.id ? 'is-active' : ''}`}
            aria-pressed={category === cat.id}
            onClick={() => handleCategoryChange(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(16, 185, 129, 0.45)' }}>
        <span className="rule-chip">
          {index + 1} / {deck.length}
        </span>

        <p className="prompt-text">{activePrompt?.text}</p>

        {countdown !== null ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.2rem, 1.7rem + 4.5vw, 3.3rem)',
              fontWeight: 800,
              color: countdown === 0 ? '#ff6b9d' : '#ffd166',
              lineHeight: 1.1,
            }}
          >
            {countdown > 0 ? (
              countdown
            ) : (
              <>
                <Megaphone size={32} aria-hidden="true" />
                {noPointingRule ? 'ตะโกนชื่อเลย!' : 'โหวตพร้อมกัน!'}
              </>
            )}
          </div>
        ) : voteDone ? (
          <span className="rule-chip rule-chip-amber">
            <Target size={14} aria-hidden="true" /> ใครโดนโหวตเยอะสุดรับบทลงโทษ!
          </span>
        ) : null}

        <div className="action-stack two-col">
          <button
            type="button"
            className="btn btn-emerald btn-lg"
            disabled={countdown !== null}
            onClick={() => {
              setVoteDone(false);
              setCountdown(3);
            }}
          >
            <Timer size={19} aria-hidden="true" /> นับ 3-2-1
          </button>
          <button type="button" className="btn btn-primary btn-lg" onClick={handleNext}>
            ข้อถัดไป <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>
      </div>

      <PenaltyQuickBar />
    </div>
  );
};
