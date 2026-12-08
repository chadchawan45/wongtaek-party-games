import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bomb, Dices, Flame, Play, RotateCcw, Send } from 'lucide-react';
import { TIME_BOMB_CATEGORIES } from '../data/timeBombData';
import { pickRandom } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface TimeBombGameProps {
  onBack: () => void;
}

type BombPhase = 'ready' | 'running' | 'exploded';
type BombSpeed = 'short' | 'normal' | 'long';

const SPEED_RANGES: Record<BombSpeed, { label: string; minSec: number; maxSec: number }> = {
  short: { label: '⚡ สั้นลุ้นไว (12–25 วิ)', minSec: 12, maxSec: 25 },
  normal: { label: '💣 ปกติ (20–42 วิ)', minSec: 20, maxSec: 42 },
  long: { label: '🔥 ยาววัดกึ๋น (32–60 วิ)', minSec: 32, maxSec: 60 },
};

export const TimeBombGame: React.FC<TimeBombGameProps> = ({ onBack }) => {
  const { players, activePunishmentEmoji, activePunishmentText } = useParty();

  const [speed, setSpeed] = useState<BombSpeed>('normal');
  const [phase, setPhase] = useState<BombPhase>('ready');
  const [category, setCategory] = useState(() => pickRandom(TIME_BOMB_CATEGORIES));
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
    const secretSec =
      range.minSec + Math.random() * (range.maxSec - range.minSec);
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

      // Gradually speed up ticking from ~850ms down to ~220ms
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

  const handleNewCategory = () => {
    soundEngine.playTap();
    setCategory((prev) => pickRandom(TIME_BOMB_CATEGORIES, prev));
  };

  const handleReset = () => {
    clearTimers();
    setPhase('ready');
    setCategory((prev) => pickRandom(TIME_BOMB_CATEGORIES, prev));
    setPasses(0);
  };

  const currentHolder = players[holderIndex % Math.max(1, players.length)];

  return (
    <div>
      <div className="game-header-bar">
        <div className="game-header-left">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              clearTimers();
              soundEngine.playTap();
              onBack();
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            หน้าหลัก
          </button>
          <div>
            <h1 className="game-page-title">💣 ระเบิดเวลาต่อคำ (Time Bomb)</h1>
            <p className="game-page-sub">
              ตอบคำตามหมวดหมู่ให้ไวแล้วส่งมือถือต่อ! ระเบิดคามือใคร รับ {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>

        {phase === 'running' ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
            <RotateCcw size={15} aria-hidden="true" />
            หยุดเกม
          </button>
        ) : null}
      </div>

      {/* Speed selector when ready */}
      {phase === 'ready' ? (
        <div className="pill-group" style={{ marginBlockEnd: '1.25rem' }}>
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
              {SPEED_RANGES[sp].label}
            </button>
          ))}
        </div>
      ) : null}

      {/* Main Bomb Card */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-amber">หมวดหมู่รอบนี้</span>
          {phase === 'ready' ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleNewCategory}>
              <Dices size={15} aria-hidden="true" /> สุ่มหมวดใหม่
            </button>
          ) : null}
        </div>

        <h2 className="prompt-text">{category}</h2>

        {phase === 'ready' ? (
          <>
            <div className="bomb-orb" aria-hidden="true">
              💣
            </div>
            <p style={{ margin: 0, color: 'var(--text-secondary)', maxInlineSize: '42ch' }}>
              เวลาจุดชนวนจะถูกสุ่มแบบลับ! ตอบ 1 คำให้ตรงหมวดหมู่ห้ามซ้ำ แล้วกดส่งต่อให้คนถัดไปทันที
            </p>
            <button type="button" className="btn btn-rose btn-lg" onClick={startBomb}>
              <Play size={20} aria-hidden="true" />
              จุดชนวนระเบิดเลย!
            </button>
          </>
        ) : null}

        {phase === 'running' ? (
          <>
            <div className="bomb-orb is-ticking" aria-hidden="true">
              💣
            </div>

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              {currentHolder ? (
                <span className="rule-chip rule-chip-danger" style={{ fontSize: '1rem' }}>
                  ✋ อยู่ที่มือ: <strong>{currentHolder.avatar} {currentHolder.name}</strong>
                </span>
              ) : null}
              <span className="rule-chip">ส่งผ่านแล้ว {passes} ครั้ง</span>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ inlineSize: 'min(100%, 340px)', minBlockSize: '4rem', fontSize: '1.3rem' }}
              onClick={handlePass}
            >
              <Send size={22} aria-hidden="true" />
              ตอบแล้ว! ส่งต่อคนถัดไป 👉
            </button>
          </>
        ) : null}

        {phase === 'exploded' ? (
          <>
            <div
              className="bomb-orb"
              style={{
                borderColor: 'var(--accent-rose)',
                background: 'radial-gradient(circle, rgba(255,59,127,0.4), #220b15)',
              }}
              aria-hidden="true"
            >
              💥
            </div>
            <h3
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.75rem, 5vw, 2.5rem)',
                color: '#ff6b9d',
              }}
            >
              ตู้มมม! ระเบิดคามือ!
            </h3>
            <p style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              {currentHolder
                ? `${currentHolder.avatar} ${currentHolder.name} (หรือคนที่กำลังถือมือถืออยู่) รับบทลงโทษไปเลย!`
                : 'คนที่กำลังถือมือถืออยู่ตอนนี้ รับบทลงโทษไปเต็มๆ!'}
              <br />
              <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                (รอดมาได้ทั้งหมด {passes} คำในหมวดนี้!)
              </span>
            </p>
            <div className="pill-group" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-rose btn-lg"
                onClick={() => {
                  setCategory((prev) => pickRandom(TIME_BOMB_CATEGORIES, prev));
                  setPhase('ready');
                }}
              >
                <Flame size={20} aria-hidden="true" />
                สุ่มหมวดเล่นรอบต่อไป
              </button>
              <button type="button" className="btn btn-secondary" onClick={startBomb}>
                <Bomb size={18} aria-hidden="true" />
                เล่นหมวดเดิมอีกรอบ
              </button>
            </div>
          </>
        ) : null}
      </div>

      <PenaltyQuickBar promptLabel="ระเบิดคามือใคร? แตะชื่อเพื่อบันทึก (+1)" />
    </div>
  );
};
