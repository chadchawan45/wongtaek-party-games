import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { SPYFALL_LOCATIONS, SPYFALL_PACKS } from '../data/spyfallData';
import type { SpyfallLocation, SpyfallPackId } from '../types/party';
import { pickRandom, shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';
import { NativeDialog } from '../components/NativeDialog';

interface SpyfallGameProps {
  onBack: () => void;
}

type SpyfallPhase = 'setup' | 'deal' | 'play' | 'reveal';

interface AssignedRole {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  isSpy: boolean;
  roleTitle: string;
}

export const SpyfallGame: React.FC<SpyfallGameProps> = ({ onBack }) => {
  const { players, activePunishmentEmoji, activePunishmentText } = useParty();

  const [phase, setPhase] = useState<SpyfallPhase>('setup');
  const [packId, setPackId] = useState<SpyfallPackId>('all');
  const [spyCount, setSpyCount] = useState<1 | 2>(1);
  const [durationMinutes, setDurationMinutes] = useState(7);

  // Round state
  const [secretLocation, setSecretLocation] = useState<SpyfallLocation | null>(null);
  const [assignments, setAssignments] = useState<AssignedRole[]>([]);
  const [dealIndex, setDealIndex] = useState(0);
  const [isRoleVisible, setIsRoleVisible] = useState(false);
  const [firstQuestioner, setFirstQuestioner] = useState<string>('');

  // Timer state
  const [secondsLeft, setSecondsLeft] = useState(420);
  const [timerRunning, setTimerRunning] = useState(false);
  const [crossedIds, setCrossedIds] = useState<Record<string, boolean>>({});
  const [spyGuessId, setSpyGuessId] = useState<string | null>(null);
  const [guessModalOpen, setGuessModalOpen] = useState(false);

  const availableLocations = useMemo(() => {
    if (packId === 'all') return SPYFALL_LOCATIONS;
    return SPYFALL_LOCATIONS.filter((loc) => loc.pack === packId);
  }, [packId]);

  useEffect(() => {
    if (phase !== 'play' || !timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          soundEngine.playBoom();
          return 0;
        }
        if (prev === 31 || prev === 11) {
          soundEngine.playCountdownBeep(false);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timerRunning]);

  const effectiveSpyCount = players.length >= 6 ? spyCount : 1;

  const startRound = () => {
    if (players.length < 3) return;
    soundEngine.playShuffle();

    const pickedLocation = pickRandom(availableLocations);
    const shuffledPlayerIndices = shuffleArray(players.map((_, idx) => idx));
    const spyIndices = new Set(shuffledPlayerIndices.slice(0, effectiveSpyCount));
    const shuffledRoles = shuffleArray(pickedLocation.roles);

    let roleCursor = 0;
    const roundAssignments: AssignedRole[] = players.map((p, idx) => {
      const isSpy = spyIndices.has(idx);
      const roleTitle = isSpy
        ? 'สายลับ (SPY)'
        : shuffledRoles[roleCursor++ % shuffledRoles.length];
      return {
        playerId: p.id,
        playerName: p.name,
        playerAvatar: p.avatar,
        isSpy,
        roleTitle,
      };
    });

    const starter = pickRandom(players);
    setSecretLocation(pickedLocation);
    setAssignments(roundAssignments);
    setDealIndex(0);
    setIsRoleVisible(false);
    setFirstQuestioner(`${starter.avatar} ${starter.name}`);
    setSecondsLeft(durationMinutes * 60);
    setTimerRunning(false);
    setCrossedIds({});
    setSpyGuessId(null);
    setPhase('deal');
  };

  const handleNextDeal = () => {
    soundEngine.playTap();
    setIsRoleVisible(false);
    if (dealIndex + 1 < assignments.length) {
      setDealIndex((i) => i + 1);
    } else {
      setPhase('play');
      setTimerRunning(true);
      soundEngine.playSuccess();
    }
  };

  const toggleCrossLocation = (locId: string) => {
    soundEngine.playTap();
    setCrossedIds((prev) => ({ ...prev, [locId]: !prev[locId] }));
  };

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const currentDealPlayer = assignments[dealIndex];
  const spies = assignments.filter((a) => a.isSpy);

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
            <h1 className="game-page-title">🕵️ สปายฟอล (Spyfall)</h1>
            <p className="game-page-sub">
              ส่งมือถือดูบทบาทลับ ถามคำถามจับพิรุธหาสายลับ • บทลงโทษ: {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>

        {phase !== 'setup' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setTimerRunning(false);
              setPhase('setup');
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            ตั้งค่ารอบใหม่
          </button>
        ) : null}
      </div>

      {/* PHASE 1: SETUP */}
      {phase === 'setup' ? (
        <div className="surface-card" style={{ display: 'grid', gap: '1.25rem', maxInlineSize: '740px', marginInline: 'auto' }}>
          <div>
            <h2 style={{ margin: '0 0 0.35rem', fontFamily: 'var(--font-display)' }}>
              ตั้งค่ารอบจับสายลับ
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              ทุกคนจะได้รู้ "สถานที่ลับ" และบทบาทของตัวเอง ยกเว้น <strong>สายลับ (Spy)</strong> ที่ไม่รู้ว่าอยู่ที่ไหน!
              ผลัดกันถามคำถามเนียนๆ ใครจับสายลับได้ ชนะ! ถ้าสายลับเดาสถานที่ถูก หรือรอดจนหมดเวลา สายลับชนะ!
            </p>
          </div>

          {players.length < 3 ? (
            <div className="rule-chip rule-chip-danger" style={{ padding: '0.8rem 1rem' }}>
              ⚠️ สปายฟอลต้องเล่นอย่างน้อย 3 คนขึ้นไป กรุณาเพิ่มสมาชิกที่ปุ่มด้านบนก่อนนะ!
            </div>
          ) : null}

          <div>
            <div style={{ fontWeight: 700, marginBlockEnd: '0.5rem' }}>1. เลือกชุดสถานที่</div>
            <div className="pill-group">
              {SPYFALL_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  className={`filter-pill ${packId === pack.id ? 'is-active' : ''}`}
                  aria-pressed={packId === pack.id}
                  onClick={() => {
                    soundEngine.playTap();
                    setPackId(pack.id);
                  }}
                >
                  <span>{pack.emoji}</span>
                  <span>{pack.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ fontWeight: 700, marginBlockEnd: '0.5rem' }}>
                2. จำนวนสายลับ (Spy)
              </div>
              <div className="pill-group">
                <button
                  type="button"
                  className={`filter-pill ${effectiveSpyCount === 1 ? 'is-active' : ''}`}
                  aria-pressed={effectiveSpyCount === 1}
                  onClick={() => setSpyCount(1)}
                >
                  🕵️ 1 คน (แนะนำ)
                </button>
                <button
                  type="button"
                  className={`filter-pill ${effectiveSpyCount === 2 ? 'is-active' : ''}`}
                  aria-pressed={effectiveSpyCount === 2}
                  disabled={players.length < 6}
                  onClick={() => setSpyCount(2)}
                >
                  🕵️🕵️ 2 คน (6+ คน)
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 700, marginBlockEnd: '0.5rem' }}>3. เวลาในการสอบสวน</div>
              <div className="pill-group">
                {[5, 7, 8, 10].map((min) => (
                  <button
                    key={min}
                    type="button"
                    className={`filter-pill ${durationMinutes === min ? 'is-active' : ''}`}
                    aria-pressed={durationMinutes === min}
                    onClick={() => setDurationMinutes(min)}
                  >
                    ⏱️ {min} นาที
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
            }}
          >
            👥 ผู้เล่นรอบนี้ ({players.length} คน):{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {players.map((p) => `${p.avatar}${p.name}`).join(' · ')}
            </strong>
          </div>

          <button
            type="button"
            className="btn btn-cyan btn-lg"
            disabled={players.length < 3}
            onClick={startRound}
          >
            🕵️ แจกบทบาทลับเลย! ({availableLocations.length} สถานที่)
          </button>
        </div>
      ) : null}

      {/* PHASE 2: PASS-AND-PLAY ROLE REVEAL */}
      {phase === 'deal' && currentDealPlayer && secretLocation ? (
        <div
          className={`privacy-card ${
            isRoleVisible ? (currentDealPlayer.isSpy ? 'is-spy' : 'is-civilian') : ''
          }`}
        >
          <span className="rule-chip" style={{ marginBlockEnd: '1rem' }}>
            ผู้เล่นคนที่ {dealIndex + 1} / {assignments.length}
          </span>

          <div style={{ fontSize: '3.2rem', lineHeight: 1.1 }} aria-hidden="true">
            {currentDealPlayer.playerAvatar}
          </div>
          <h2
            style={{
              margin: '0.4rem 0 0.25rem',
              fontFamily: 'var(--font-display)',
              fontSize: '1.8rem',
            }}
          >
            ส่งมือถือให้ {currentDealPlayer.playerName}
          </h2>

          {!isRoleVisible ? (
            <>
              <p style={{ color: 'var(--text-secondary)', marginBlock: '0.4rem 1.5rem' }}>
                ⚠️ อย่าให้เพื่อนข้างๆ แอบดูจอนะ! พร้อมแล้วแตะปุ่มด้านล่างเพื่อเปิดดูบทบาทลับของคุณ
              </p>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ inlineSize: '100%' }}
                onClick={() => {
                  soundEngine.playCardFlip();
                  setIsRoleVisible(true);
                }}
              >
                <Eye size={20} aria-hidden="true" />
                แตะเพื่อเปิดดูบทบาทของ {currentDealPlayer.playerName}
              </button>
            </>
          ) : (
            <div style={{ marginBlockStart: '1rem' }}>
              {currentDealPlayer.isSpy ? (
                <>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.4rem 0.95rem',
                      borderRadius: '999px',
                      background: 'rgba(255, 59, 127, 0.25)',
                      color: '#ffd1e3',
                      fontWeight: 700,
                      marginBlockEnd: '0.75rem',
                    }}
                  >
                    <ShieldAlert size={18} aria-hidden="true" />
                    คุณคือสายลับ! (SPY)
                  </div>
                  <h3
                    style={{
                      margin: '0 0 0.5rem',
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.65rem',
                      color: '#ff7ab0',
                    }}
                  >
                    🤫 เนียนให้สุด อย่าให้ใครจับได้!
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', marginBlockEnd: '1.5rem' }}>
                    คุณไม่รู้สถานที่ลับ ตั้งใจฟังคำถามและคำตอบของเพื่อนเพื่อเดาให้ถูกว่าทุกคนกำลังอยู่ที่ไหน!
                  </p>
                </>
              ) : (
                <>
                  <div
                    style={{
                      fontSize: '3.2rem',
                      marginBlockEnd: '0.25rem',
                    }}
                    aria-hidden="true"
                  >
                    {secretLocation.emoji}
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    สถานที่ลับรอบนี้คือ
                  </div>
                  <h3
                    style={{
                      margin: '0.1rem 0 0.75rem',
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.85rem',
                      color: '#67e8f9',
                    }}
                  >
                    {secretLocation.name}
                  </h3>
                  <div
                    className="rule-chip rule-chip-amber"
                    style={{ fontSize: '1rem', padding: '0.5rem 1rem', marginBlockEnd: '1.5rem' }}
                  >
                    🎭 บทบาทของคุณ: <strong>{currentDealPlayer.roleTitle}</strong>
                  </div>
                </>
              )}

              <button
                type="button"
                className="btn btn-rose btn-lg"
                style={{ inlineSize: '100%' }}
                onClick={handleNextDeal}
              >
                <EyeOff size={20} aria-hidden="true" />
                {dealIndex + 1 < assignments.length
                  ? `ซ่อนหน้าจอ แล้วส่งต่อให้ ${assignments[dealIndex + 1].playerName}`
                  : 'ซ่อนหน้าจอ แล้วเริ่มจับเวลาสอบสวน!'}
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* PHASE 3: DISCUSSION & TIMER */}
      {phase === 'play' ? (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div
            className="surface-card"
            style={{
              textAlign: 'center',
              borderColor: secondsLeft <= 30 ? 'var(--accent-rose)' : 'var(--border-subtle)',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                color: 'var(--accent-amber)',
                fontWeight: 700,
                marginBlockEnd: '0.4rem',
              }}
            >
              <Timer size={18} aria-hidden="true" />
              เริ่มสอบสวน! คนเริ่มถามคนแรก: {firstQuestioner}
            </div>

            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.8rem, 9vw, 4.4rem)',
                fontWeight: 800,
                lineHeight: 1.05,
                color: secondsLeft <= 30 ? '#ff6b9d' : 'var(--text-primary)',
                marginBlock: '0.35rem 1rem',
              }}
            >
              {formatClock(secondsLeft)}
            </div>

            {secondsLeft === 0 ? (
              <p style={{ color: '#ff85b3', fontWeight: 700, marginBlockEnd: '1rem' }}>
                ⏰ หมดเวลาแล้ว! ทุกคนโหวตชี้ตัวสายลับเดี๋ยวนี้!
              </p>
            ) : null}

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  soundEngine.playTap();
                  setTimerRunning((r) => !r);
                }}
              >
                {timerRunning ? (
                  <>
                    <Pause size={16} aria-hidden="true" /> หยุดเวลาชั่วคราว
                  </>
                ) : (
                  <>
                    <Play size={16} aria-hidden="true" /> เดินเวลาต่อ
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  soundEngine.playTap();
                  setSecondsLeft((s) => s + 60);
                }}
              >
                <Plus size={16} aria-hidden="true" /> เพิ่ม 1 นาที
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  soundEngine.playTap();
                  setGuessModalOpen(true);
                }}
              >
                🎯 สายลับขอทายสถานที่!
              </button>
              <button
                type="button"
                className="btn btn-rose btn-sm"
                onClick={() => {
                  soundEngine.playSuccess();
                  setTimerRunning(false);
                  setPhase('reveal');
                }}
              >
                <CheckCircle2 size={16} aria-hidden="true" /> โหวตจบแล้ว! เฉลยสายลับ
              </button>
            </div>
          </div>

          {/* Interactive Location Reference Board */}
          <div className="surface-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                flexWrap: 'wrap',
                marginBlockEnd: '0.85rem',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>
                  🗺️ ตารางสถานที่ทั้งหมด ({availableLocations.length} แห่ง)
                </h2>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  วางมือถือกลางวงให้ทุกคน (รวมถึงสายลับ) แตะขีดฆ่าสถานที่ที่ตัดทิ้งได้เลย!
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setCrossedIds({})}
              >
                ล้างรอยขีดฆ่า
              </button>
            </div>

            <div className="location-board">
              {availableLocations.map((loc) => {
                const crossed = Boolean(crossedIds[loc.id]);
                return (
                  <button
                    key={loc.id}
                    type="button"
                    className={`location-chip ${crossed ? 'is-crossed' : ''}`}
                    aria-pressed={crossed}
                    onClick={() => toggleCrossLocation(loc.id)}
                  >
                    <span aria-hidden="true">{loc.emoji}</span>
                    <span>{loc.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* PHASE 4: REVEAL & SPY LAST-CHANCE GUESS */}
      {phase === 'reveal' && secretLocation ? (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div className="privacy-card is-spy" style={{ maxInlineSize: '680px' }}>
            <span className="rule-chip rule-chip-danger" style={{ marginBlockEnd: '0.75rem' }}>
              🎉 เฉลยผลรอบนี้!
            </span>

            <h2
              style={{
                margin: '0 0 0.4rem',
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.6rem, 4vw, 2.2rem)',
              }}
            >
              สายลับคือ: {spies.map((s) => `${s.playerAvatar} ${s.playerName}`).join(' & ')}
            </h2>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.6rem 1.2rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--accent-cyan-soft)',
                border: '1px solid rgba(34, 211, 238, 0.5)',
                marginBlock: '0.75rem 1.25rem',
                fontFamily: 'var(--font-display)',
                fontSize: '1.25rem',
              }}
            >
              <span>{secretLocation.emoji}</span>
              <span>สถานที่ลับ: {secretLocation.name}</span>
            </div>

            {/* Role Breakdown */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                gap: '0.5rem',
                textAlign: 'start',
                marginBlockEnd: '1.25rem',
              }}
            >
              {assignments.map((a) => (
                <div
                  key={a.playerId}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: a.isSpy ? 'rgba(255, 59, 127, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                    border: a.isSpy
                      ? '1px solid rgba(255, 59, 127, 0.6)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {a.playerAvatar} {a.playerName}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {a.roleTitle}
                  </div>
                </div>
              ))}
            </div>

            {/* Optional quick check if Spy guessed location */}
            {spyGuessId ? (
              <div
                className={`rule-chip ${
                  spyGuessId === secretLocation.id ? 'rule-chip-amber' : 'rule-chip-danger'
                }`}
                style={{ marginBlockEnd: '1rem', padding: '0.55rem 1rem' }}
              >
                {spyGuessId === secretLocation.id
                  ? '🔥 สายลับทายสถานที่ถูก! ชาวบ้านทั้งวงโดนลงโทษ!'
                  : '💥 สายลับทายผิด! สายลับรับบทลงโทษไปเต็มๆ!'}
              </div>
            ) : null}

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={startRound}>
                🔄 เล่นรอบใหม่ทันที
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPhase('setup')}
              >
                ⚙️ เปลี่ยนแพ็ก/เวลา
              </button>
            </div>
          </div>

          <PenaltyQuickBar promptLabel="ใครแพ้รอบนี้? แตะชื่อเพื่อบันทึกสถิติโดนลงโทษ" />
        </div>
      ) : null}
      <NativeDialog
        open={guessModalOpen}
        onClose={() => setGuessModalOpen(false)}
        title="🕵️ สายลับขอทายสถานที่ลับ!"
      >
        <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          ถ้าสายลับมั่นใจว่ารู้แล้วว่าทุกคนอยู่ที่ไหน ให้จิ้มเลือกสถานที่ด้านล่างเลย!
          ทายถูก = สายลับชนะทันที / ทายผิด = สายลับโดนลงโทษ!
        </p>
        <div className="location-board">
          {availableLocations.map((loc) => (
            <button
              key={loc.id}
              type="button"
              className="location-chip"
              onClick={() => {
                setSpyGuessId(loc.id);
                setGuessModalOpen(false);
                setTimerRunning(false);
                if (secretLocation && loc.id === secretLocation.id) {
                  soundEngine.playSuccess();
                } else {
                  soundEngine.playBoom();
                }
                setPhase('reveal');
              }}
            >
              <span aria-hidden="true">{loc.emoji}</span>
              <span>{loc.name}</span>
            </button>
          ))}
        </div>
      </NativeDialog>
    </div>
  );
};
