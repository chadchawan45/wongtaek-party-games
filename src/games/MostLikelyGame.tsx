import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Crown, Megaphone, RotateCcw, Shuffle, Target, Timer } from 'lucide-react';
import { LIKELY_CATEGORIES, MOST_LIKELY_PROMPTS } from '../data/mostLikelyData';
import type { LikelyCategory } from '../types/party';
import { shuffleArray } from '../utils/shuffle';
import { buildMostLikelyPool, mapAdminToMostLikely } from '../utils/promptQuota';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { useVip } from '../context/VipContext';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface MostLikelyGameProps {
  onBack: () => void;
}

export const MostLikelyGame: React.FC<MostLikelyGameProps> = () => {
  const { noPointingRule } = useParty();
  const { isVip, siteConfig, adminPrompts, openVipModal } = useVip();
  const freeLimit = siteConfig.freeQuestionLimit;
  const vipLimit = siteConfig.vipQuestionLimit;
  const activeLimit = isVip ? vipLimit : freeLimit;

  const [category, setCategory] = useState<LikelyCategory>('all');
  const [shuffleOrder, setShuffleOrder] = useState<string[]>(() =>
    shuffleArray(MOST_LIKELY_PROMPTS.map((p) => p.id))
  );
  const [index, setIndex] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [voteDone, setVoteDone] = useState(false);

  const allBuiltIn = useMemo(
    () => [...mapAdminToMostLikely(adminPrompts), ...MOST_LIKELY_PROMPTS],
    [adminPrompts]
  );

  const fullCategoryCount = useMemo(
    () =>
      category === 'all'
        ? allBuiltIn.length
        : allBuiltIn.filter((p) => p.category === category).length,
    [allBuiltIn, category]
  );

  const deck = useMemo(() => {
    const freeIds = new Set(
      buildMostLikelyPool(allBuiltIn, category, false, freeLimit).map((p) => p.id)
    );
    const pool = buildMostLikelyPool(allBuiltIn, category, isVip, activeLimit);
    const rankMap = new Map(shuffleOrder.map((id, idx) => [id, idx]));
    return [...pool].sort((a, b) => {
      const aTier = freeIds.has(a.id) ? 0 : 1;
      const bTier = freeIds.has(b.id) ? 0 : 1;
      if (aTier !== bTier) return aTier - bTier;
      return (rankMap.get(a.id) ?? 9999) - (rankMap.get(b.id) ?? 9999);
    });
  }, [allBuiltIn, category, isVip, freeLimit, activeLimit, shuffleOrder]);

  const visibleLimit = Math.max(1, deck.length);
  const safeIndex = Math.min(index, Math.max(0, deck.length - 1));
  const atQuotaEnd = safeIndex + 1 >= visibleLimit;
  const hasMoreWithVip = !isVip && fullCategoryCount > freeLimit;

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
    setShuffleOrder(shuffleArray(allBuiltIn.map((p) => p.id)));
    setIndex(0);
    setCountdown(null);
    setVoteDone(false);
  };

  const handleNext = () => {
    setCountdown(null);
    setVoteDone(false);
    if (safeIndex + 1 < visibleLimit) {
      soundEngine.playCardFlip();
      setIndex(safeIndex + 1);
      return;
    }
    if (hasMoreWithVip) {
      soundEngine.playTap();
      openVipModal(
        `โหมดฟรีเล่นได้ ${freeLimit} คำถาม — ปลดล็อก VIP เพื่อเพิ่มคลังคำถามเป็น ${vipLimit} ข้อ!`
      );
      return;
    }
    soundEngine.playShuffle();
    setShuffleOrder(shuffleArray(allBuiltIn.map((p) => p.id)));
    setIndex(0);
  };

  const activePrompt = deck[safeIndex];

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
          {Math.min(safeIndex + 1, visibleLimit)} / {visibleLimit}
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

        {atQuotaEnd && hasMoreWithVip ? (
          <div className="action-stack" style={{ inlineSize: '100%' }}>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() =>
                openVipModal(
                  `ปลดล็อก VIP เพื่อเล่นเพิ่มจาก ${freeLimit} เป็น ${vipLimit} คำถามต่อรอบ!`
                )
              }
            >
              <Crown size={18} aria-hidden="true" /> ปลดล็อก VIP เพิ่มเป็น {vipLimit} ข้อ
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => handleCategoryChange(category)}
            >
              <RotateCcw size={16} aria-hidden="true" /> สับโจทย์เริ่มใหม่ ({freeLimit} ข้อ)
            </button>
          </div>
        ) : (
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
              {atQuotaEnd ? 'เริ่มใหม่' : 'ข้อถัดไป'} <ChevronRight size={19} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <PenaltyQuickBar />
    </div>
  );
};
