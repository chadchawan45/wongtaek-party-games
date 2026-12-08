import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { SPYFALL_LOCATIONS, SPYFALL_PACKS } from '../data/spyfallData';
import type { SpyfallLocation, SpyfallPackId } from '../types/party';
import { pickRandom, shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { PlayerAvatar } from '../components/PartyGraphics';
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

export const SpyfallGame: React.FC<SpyfallGameProps> = () => {
  const { players } = useParty();

  const [phase, setPhase] = useState<SpyfallPhase>('setup');
  const [packId, setPackId] = useState<SpyfallPackId>('all');
  const [spyCount, setSpyCount] = useState<1 | 2>(1);
  const [durationMinutes, setDurationMinutes] = useState(7);

  const [secretLocation, setSecretLocation] = useState<SpyfallLocation | null>(null);
  const [assignments, setAssignments] = useState<AssignedRole[]>([]);
  const [dealIndex, setDealIndex] = useState(0);
  const [isRoleVisible, setIsRoleVisible] = useState(false);
  const [firstQuestioner, setFirstQuestioner] = useState<string>('');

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
    setFirstQuestioner(starter.name);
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

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const currentDealPlayer = assignments[dealIndex];
  const spies = assignments.filter((a) => a.isSpy);

  return (
    <div style={{ display: 'grid', gap: '0.9rem' }}>
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <img
            src="/art/spy-hunt.jpg"
            alt=""
            width={36}
            height={36}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">สายลับในวง</h1>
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
            <RotateCcw size={15} aria-hidden="true" /> รอบใหม่
          </button>
        ) : null}
      </div>

      {phase === 'setup' ? (
        <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
          {players.length < 3 ? (
            <div className="rule-chip rule-chip-danger" style={{ whiteSpace: 'normal' }}>
              <AlertTriangle size={15} aria-hidden="true" />
              ต้องมีผู้เล่นอย่างน้อย 3 คน (แตะปุ่มผู้เล่นด้านบนเพื่อเพิ่มเพื่อน)
            </div>
          ) : null}

          <div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBlockEnd: '0.4rem' }}>
              ชุดสถานที่
            </div>
            <div className="pill-scroll">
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
                  {pack.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBlockEnd: '0.4rem' }}>
              จำนวนสายลับ &amp; เวลา
            </div>
            <div className="pill-scroll">
              <button
                type="button"
                className={`filter-pill ${effectiveSpyCount === 1 ? 'is-active' : ''}`}
                aria-pressed={effectiveSpyCount === 1}
                onClick={() => setSpyCount(1)}
              >
                <ShieldAlert size={14} aria-hidden="true" /> สายลับ 1 คน
              </button>
              <button
                type="button"
                className={`filter-pill ${effectiveSpyCount === 2 ? 'is-active' : ''}`}
                aria-pressed={effectiveSpyCount === 2}
                disabled={players.length < 6}
                onClick={() => setSpyCount(2)}
              >
                <ShieldAlert size={14} aria-hidden="true" /> สายลับ 2 คน (6+)
              </button>
              {[5, 7, 10].map((min) => (
                <button
                  key={min}
                  type="button"
                  className={`filter-pill ${durationMinutes === min ? 'is-active' : ''}`}
                  aria-pressed={durationMinutes === min}
                  onClick={() => setDurationMinutes(min)}
                >
                  <Clock size={14} aria-hidden="true" /> {min} นาที
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-cyan btn-lg btn-block"
            disabled={players.length < 3}
            onClick={startRound}
          >
            แจกบทบาทลับ ({players.length} คน)
          </button>
        </div>
      ) : null}

      {phase === 'deal' && currentDealPlayer && secretLocation ? (
        <div
          className={`privacy-card ${
            isRoleVisible ? (currentDealPlayer.isSpy ? 'is-spy' : 'is-civilian') : ''
          }`}
          style={{ display: 'grid', gap: '0.8rem', justifyItems: 'center' }}
        >
          <span className="rule-chip">
            คนที่ {dealIndex + 1} / {assignments.length}
          </span>
          <PlayerAvatar avatar={currentDealPlayer.playerAvatar} size={62} />
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.55rem' }}>
            {currentDealPlayer.playerName}
          </h2>

          {!isRoleVisible ? (
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => {
                soundEngine.playCardFlip();
                setIsRoleVisible(true);
              }}
            >
              <Eye size={19} aria-hidden="true" /> แตะเพื่อดูบทบาท
            </button>
          ) : (
            <div style={{ display: 'grid', gap: '0.85rem', inlineSize: '100%', justifyItems: 'center' }}>
              {currentDealPlayer.isSpy ? (
                <>
                  <img
                    src="/art/spy-hunt.jpg"
                    alt=""
                    width={88}
                    height={88}
                    className="role-art-badge"
                  />
                  <span className="rule-chip rule-chip-danger">
                    <ShieldAlert size={16} aria-hidden="true" /> คุณคือสายลับ (SPY)
                  </span>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                    เนียนถามตอบ แล้วเดาให้ได้ว่าทุกคนกำลังอยู่ที่ไหน!
                  </p>
                </>
              ) : (
                <>
                  <span className="rule-chip rule-chip-cyan">
                    <MapPin size={15} aria-hidden="true" /> สถานที่ลับ
                  </span>
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.7rem', color: '#67e8f9' }}>
                    {secretLocation.name}
                  </h3>
                  <span className="rule-chip rule-chip-amber">
                    <UserCheck size={14} aria-hidden="true" /> บทบาท: {currentDealPlayer.roleTitle}
                  </span>
                </>
              )}

              <button type="button" className="btn btn-rose btn-lg btn-block" onClick={handleNextDeal}>
                <EyeOff size={19} aria-hidden="true" />
                {dealIndex + 1 < assignments.length
                  ? `ซ่อน แล้วส่งให้ ${assignments[dealIndex + 1].playerName}`
                  : 'ซ่อน แล้วเริ่มจับเวลา!'}
              </button>
            </div>
          )}
        </div>
      ) : null}

      {phase === 'play' ? (
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          <div className="surface-card" style={{ textAlign: 'center', display: 'grid', gap: '0.75rem' }}>
            <div style={{ fontSize: '0.88rem', color: 'var(--accent-amber)', fontWeight: 600 }}>
              คนเริ่มถามคนแรก: {firstQuestioner}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.8rem, 2rem + 6vw, 4rem)',
                fontWeight: 800,
                lineHeight: 1,
                color: secondsLeft <= 30 ? '#ff6b9d' : 'var(--text-primary)',
              }}
            >
              {formatClock(secondsLeft)}
            </div>

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  soundEngine.playTap();
                  setTimerRunning((r) => !r);
                }}
              >
                {timerRunning ? <Pause size={15} /> : <Play size={15} />}
                {timerRunning ? 'หยุด' : 'ต่อ'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSecondsLeft((s) => s + 60)}
              >
                <Plus size={15} /> 1 นาที
              </button>
            </div>

            <div className="action-stack two-col">
              <button type="button" className="btn btn-primary" onClick={() => setGuessModalOpen(true)}>
                <Crosshair size={17} aria-hidden="true" /> สายลับขอทาย
              </button>
              <button
                type="button"
                className="btn btn-rose"
                onClick={() => {
                  soundEngine.playSuccess();
                  setTimerRunning(false);
                  setPhase('reveal');
                }}
              >
                <CheckCircle2 size={17} aria-hidden="true" /> เฉลยสายลับ
              </button>
            </div>
          </div>

          <details className="penalty-bar" style={{ marginBlockStart: 0 }}>
            <summary className="penalty-summary">
              <span className="penalty-summary-label">
                <MapPin size={16} aria-hidden="true" />
                <span>ตารางสถานที่ ({availableLocations.length} แห่ง)</span>
              </span>
              <span className="penalty-summary-meta">
                แตะเปิด/ขีดฆ่า
                <ChevronDown size={18} aria-hidden="true" className="penalty-chevron" />
              </span>
            </summary>
            <div style={{ padding: '0 0.9rem 0.9rem', display: 'grid', gap: '0.6rem' }}>
              <div className="location-board">
                {availableLocations.map((loc) => {
                  const crossed = Boolean(crossedIds[loc.id]);
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      className={`location-chip ${crossed ? 'is-crossed' : ''}`}
                      aria-pressed={crossed}
                      onClick={() => {
                        soundEngine.playTap();
                        setCrossedIds((p) => ({ ...p, [loc.id]: !p[loc.id] }));
                      }}
                    >
                      <MapPin size={14} style={{ flexShrink: 0, opacity: 0.65 }} aria-hidden="true" />
                      <span>{loc.name}</span>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCrossedIds({})}>
                ล้างรอยขีดฆ่า
              </button>
            </div>
          </details>
        </div>
      ) : null}

      {phase === 'reveal' && secretLocation ? (
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="privacy-card is-spy" style={{ display: 'grid', gap: '0.85rem' }}>
            <div>
              <div style={{ fontSize: '0.84rem', color: '#ff8cb7', fontWeight: 700 }}>สายลับคือ</div>
              <h2 style={{ margin: '0.15rem 0 0', fontFamily: 'var(--font-display)', fontSize: '1.75rem' }}>
                {spies.map((s) => s.playerName).join(' & ')}
              </h2>
            </div>

            <span className="rule-chip rule-chip-cyan" style={{ justifySelf: 'center', fontSize: '1rem', padding: '0.45rem 1rem' }}>
              <MapPin size={16} aria-hidden="true" /> {secretLocation.name}
            </span>

            {spyGuessId ? (
              <span
                className={`rule-chip ${
                  spyGuessId === secretLocation.id ? 'rule-chip-amber' : 'rule-chip-danger'
                }`}
                style={{ justifySelf: 'center' }}
              >
                {spyGuessId === secretLocation.id ? 'สายลับทายถูก!' : 'สายลับทายผิด!'}
              </span>
            ) : null}

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              {assignments.map((a) => (
                <span key={a.playerId} className={`rule-chip ${a.isSpy ? 'rule-chip-danger' : ''}`}>
                  <PlayerAvatar avatar={a.playerAvatar} size={18} />
                  {a.playerName}: {a.roleTitle}
                </span>
              ))}
            </div>

            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={startRound}>
              <RotateCcw size={18} aria-hidden="true" /> เล่นรอบใหม่
            </button>
          </div>
          <PenaltyQuickBar />
        </div>
      ) : null}

      <NativeDialog
        open={guessModalOpen}
        onClose={() => setGuessModalOpen(false)}
        title="สายลับทายสถานที่"
      >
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
              <MapPin size={14} style={{ flexShrink: 0, opacity: 0.65 }} aria-hidden="true" />
              <span>{loc.name}</span>
            </button>
          ))}
        </div>
      </NativeDialog>
    </div>
  );
};
