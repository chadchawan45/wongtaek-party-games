import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bomb, Crown, Dices, Flame, Play, RotateCcw, Send, Zap } from 'lucide-react';
import { TIME_BOMB_CATEGORIES } from '../data/timeBombData';
import { pickRandom } from '../utils/shuffle';
import { buildTimeBombPool, mapAdminToTimeBomb } from '../utils/promptQuota';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { useVip } from '../context/VipContext';
import { PlayerAvatar } from '../components/PartyGraphics';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface TimeBombGameProps {
  onBack: () => void;
}

type BombPhase = 'ready' | 'running' | 'exploded';
type BombSpeed = 'short' | 'normal' | 'long';

const SPEED_RANGES: Record<BombSpeed, { label: string; minSec: number; maxSec: number }> = {
  short: { label: 'สั้น (12–25 วิ)', minSec: 12, maxSec: 25 },
  normal: { label: 'ปกติ (20–42 วิ)', minSec: 20, maxSec: 42 },
  long: { label: 'ยาว (32–60 วิ)', minSec: 32, maxSec: 60 },
};

export const TimeBombGame: React.FC<TimeBombGameProps> = () => {
  const { players } = useParty();
  const { isVip, siteConfig, adminPrompts, openVipModal } = useVip();

  const allTopics = useMemo(
    () => [...mapAdminToTimeBomb(adminPrompts), ...TIME_BOMB_CATEGORIES],
    [adminPrompts]
  );

  const categoryPool = useMemo(
    () =>
      buildTimeBombPool(
        allTopics,
        isVip,
        isVip ? siteConfig.vipQuestionLimit : siteConfig.freeQuestionLimit
      ),
    [allTopics, isVip, siteConfig.freeQuestionLimit, siteConfig.vipQuestionLimit]
  );

  const [speed, setSpeed] = useState<BombSpeed>('normal');
  const [phase, setPhase] = useState<BombPhase>('ready');
  const [category, setCategory] = useState(() =>
    pickRandom(buildTimeBombPool(TIME_BOMB_CATEGORIES, false))
  );
  const [passes, setPasses] = useState(0);
  const [holderIndex, setHolderIndex] = useState(0);

  const explodeAtRef = useRef<number>(0);
  const totalDurationRef = useRef<number>(30000);
  const tickTimeoutRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (tickTimeoutRef.current !== null) {
      window.clearTimeout(tickTimeoutRef.current);
      tickTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const startBomb = () => {
    clearTimers();
    const range = SPEED_RANGES[speed];
    const secretSec = range.minSec + Math.random() * (range.maxSec - range.minSec);
    totalDurationRef.current = secretSec * 1000;
    explodeAtRef.current = performance.now() + totalDurationRef.current;

    setPasses(0);
    setPhase('running');

    const scheduleNextTick = () => {
      const now = performance.now();
      const remaining = explodeAtRef.current - now;

      if (remaining <= 0) {
        clearTimers();
        soundEngine.playBoom();
        setPhase('exploded');
        return;
      }

      const progress = Math.min(1, Math.max(0, 1 - remaining / totalDurationRef.current));
      soundEngine.playBombTick(progress);

      const nextDelay = Math.max(220, Math.round(850 - progress * 630));
      tickTimeoutRef.current = window.setTimeout(
        scheduleNextTick,
        Math.min(nextDelay, remaining)
      );
    };

    scheduleNextTick();
  };

  const handlePass = () => {
    if (phase !== 'running') return;
    soundEngine.playTap();
    setPasses((p) => p + 1);
    if (players.length > 0) {
      setHolderIndex((i) => (i + 1) % players.length);
    }
  };

  const handleReset = () => {
    clearTimers();
    setPhase('ready');
    setCategory((prev) => pickRandom(categoryPool, prev));
    setPasses(0);
  };

  const currentHolder = players[holderIndex % Math.max(1, players.length)];

  return (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <img
            src="/art/time-bomb.jpg"
            alt=""
            width={36}
            height={36}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ระเบิดเวลา</h1>
        </div>
        {phase === 'running' ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
            <RotateCcw size={15} aria-hidden="true" /> หยุด
          </button>
        ) : null}
      </div>

      {phase === 'ready' ? (
        <div className="pill-scroll">
          {(['short', 'normal', 'long'] as BombSpeed[]).map((sp) => (
            <button
              key={sp}
              type="button"
              className={`filter-pill ${speed === sp ? 'is-active' : ''}`}
              aria-pressed={speed === sp}
              onClick={() => {
                soundEngine.playTap();
                setSpeed(sp);
              }}
            >
              <Zap size={13} aria-hidden="true" /> {SPEED_RANGES[sp].label}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className="prompt-showcase"
        style={{
          borderColor:
            phase === 'exploded'
              ? 'var(--accent-rose)'
              : phase === 'running'
                ? 'var(--accent-amber)'
                : 'var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-amber">
            หมวดหมู่ ({categoryPool.length} หัวข้อ)
          </span>
          {phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                soundEngine.playTap();
                setCategory((prev) => pickRandom(categoryPool, prev));
              }}
            >
              <Dices size={15} aria-hidden="true" /> เปลี่ยน
            </button>
          ) : null}
          {!isVip && phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: '#ffd166' }}
              onClick={() => {
                soundEngine.playTap();
                openVipModal(
                  `โหมดฟรีมี ${siteConfig.freeQuestionLimit} หมวดหมู่ — ปลดล็อก VIP เพื่อเพิ่มคลังหัวข้อระเบิดเวลาได้สูงสุด ${Math.min(allTopics.length, siteConfig.vipQuestionLimit)} หมวด!`
                );
              }}
            >
              <Crown size={14} aria-hidden="true" /> VIP ({Math.min(allTopics.length, siteConfig.vipQuestionLimit)})
            </button>
          ) : null}
        </div>

        <h2 className="prompt-text">{category}</h2>

        {phase === 'ready' ? (
          <>
            <div className="bomb-orb">
              <img src="/art/time-bomb.jpg" alt="" width={190} height={190} className="bomb-orb-img" />
            </div>
            <button type="button" className="btn btn-rose btn-lg btn-block" onClick={startBomb}>
              <Play size={19} aria-hidden="true" /> จุดชนวนระเบิด!
            </button>
          </>
        ) : null}

        {phase === 'running' ? (
          <>
            <div className="bomb-orb is-ticking">
              <img src="/art/time-bomb.jpg" alt="" width={190} height={190} className="bomb-orb-img" />
            </div>
            <span className="rule-chip rule-chip-danger" style={{ paddingInlineStart: '0.35rem' }}>
              {currentHolder ? (
                <>
                  <PlayerAvatar avatar={currentHolder.avatar} size={20} />
                  <span>{currentHolder.name}</span>
                </>
              ) : (
                <span>ถืออยู่</span>
              )}
              <span>· ส่งแล้ว {passes}</span>
            </span>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              style={{ minBlockSize: '3.9rem', fontSize: '1.18rem' }}
              onClick={handlePass}
            >
              <Send size={20} aria-hidden="true" /> ตอบแล้ว! ส่งต่อ
            </button>
          </>
        ) : null}

        {phase === 'exploded' ? (
          <>
            <div
              className="bomb-orb"
              style={{
                borderColor: 'var(--accent-rose)',
                background: 'radial-gradient(circle, rgba(255,59,127,0.45), #220b15)',
                color: '#ff6b9d',
              }}
            >
              <Flame size={76} aria-hidden="true" />
            </div>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.85rem', color: '#ff6b9d' }}>
              ตู้มมม! ระเบิดคามือ!
            </h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              {currentHolder ? `${currentHolder.name} ` : ''}รอดไป {passes} คำ
            </p>
            <div className="action-stack two-col">
              <button
                type="button"
                className="btn btn-rose btn-lg"
                onClick={() => {
                  setCategory((prev) => pickRandom(categoryPool, prev));
                  setPhase('ready');
                }}
              >
                <Flame size={18} aria-hidden="true" /> เปลี่ยนหมวด
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={startBomb}>
                <Bomb size={18} aria-hidden="true" /> เล่นอีกรอบ
              </button>
            </div>
          </>
        ) : null}
      </div>

      <PenaltyQuickBar />
    </div>
  );
};
