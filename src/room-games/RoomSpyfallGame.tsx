import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { SPYFALL_LOCATIONS, SPYFALL_PACKS } from '../data/spyfallData';
import { useRoom } from '../context/RoomContext';
import { PlayerAvatar } from '../components/PartyGraphics';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomSpyfallGame: React.FC = () => {
  const { room, isHost, spyfallSecret, sendAction } = useRoom();

  const [roleHidden, setRoleHidden] = useState(false);
  const [crossedIds, setCrossedIds] = useState<Record<string, boolean>>({});
  const [guessModalOpen, setGuessModalOpen] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const spyfall = room?.spyfall;
  const endsAt = spyfall?.endsAt ?? null;
  const phase = spyfall?.phase ?? 'setup';

  useEffect(() => {
    if (phase !== 'play' || endsAt === null) return;
    const id = window.setInterval(() => setNowTs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [phase, endsAt]);

  const availableLocations = useMemo(() => {
    if (!spyfall || spyfall.packId === 'all') return SPYFALL_LOCATIONS;
    return SPYFALL_LOCATIONS.filter((l) => l.pack === spyfall.packId);
  }, [spyfall]);

  if (!room || !spyfall) return null;

  const secondsLeft =
    spyfall.pausedRemainingSec !== null
      ? spyfall.pausedRemainingSec
      : spyfall.endsAt !== null
        ? Math.max(0, Math.ceil((spyfall.endsAt - nowTs) / 1000))
        : spyfall.durationMinutes * 60;

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const canGuessLocation = Boolean(spyfallSecret?.isSpy || isHost);

  return (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          {isHost ? (
            <button
              type="button"
              className="nav-pill icon-only"
              aria-label="กลับล็อบบี้"
              onClick={() => sendAction({ type: 'select_game', game: 'lobby' })}
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          ) : null}
          <img
            src="/art/spy-hunt.jpg"
            alt=""
            width={34}
            height={34}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">สายลับในวง</h1>
        </div>
        {isHost && spyfall.phase !== 'setup' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => sendAction({ type: 'spyfall_back_setup' })}
          >
            <RotateCcw size={15} aria-hidden="true" /> รอบใหม่
          </button>
        ) : null}
      </div>

      {spyfall.phase === 'setup' ? (
        <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
          {room.members.length < 3 ? (
            <div className="rule-chip rule-chip-danger" style={{ whiteSpace: 'normal' }}>
              <AlertTriangle size={15} aria-hidden="true" />
              ต้องมีเพื่อนในห้องอย่างน้อย 3 คน (ตอนนี้ {room.members.length} คน)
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
                  disabled={!isHost}
                  className={`filter-pill ${spyfall.packId === pack.id ? 'is-active' : ''}`}
                  aria-pressed={spyfall.packId === pack.id}
                  onClick={() => sendAction({ type: 'spyfall_config', packId: pack.id })}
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
                disabled={!isHost}
                className={`filter-pill ${spyfall.spyCount === 1 ? 'is-active' : ''}`}
                aria-pressed={spyfall.spyCount === 1}
                onClick={() => sendAction({ type: 'spyfall_config', spyCount: 1 })}
              >
                <ShieldAlert size={14} aria-hidden="true" /> สายลับ 1 คน
              </button>
              <button
                type="button"
                disabled={!isHost || room.members.length < 6}
                className={`filter-pill ${spyfall.spyCount === 2 ? 'is-active' : ''}`}
                aria-pressed={spyfall.spyCount === 2}
                onClick={() => sendAction({ type: 'spyfall_config', spyCount: 2 })}
              >
                <ShieldAlert size={14} aria-hidden="true" /> สายลับ 2 คน (6+)
              </button>
              {[5, 7, 10].map((min) => (
                <button
                  key={min}
                  type="button"
                  disabled={!isHost}
                  className={`filter-pill ${spyfall.durationMinutes === min ? 'is-active' : ''}`}
                  aria-pressed={spyfall.durationMinutes === min}
                  onClick={() => sendAction({ type: 'spyfall_config', durationMinutes: min })}
                >
                  <Clock size={14} aria-hidden="true" /> {min} นาที
                </button>
              ))}
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              className="btn btn-cyan btn-lg btn-block"
              disabled={room.members.length < 3}
              onClick={() => {
                setCrossedIds({});
                setRoleHidden(false);
                sendAction({ type: 'spyfall_start' });
              }}
            >
              แจกการ์ดลับเข้ามือถือทุกคน
            </button>
          ) : (
            <div className="rule-chip rule-chip-amber" style={{ justifyContent: 'center', padding: '0.7rem' }}>
              รอหัวห้องกดแจกการ์ดลับ...
            </div>
          )}
        </div>
      ) : null}

      {spyfall.phase === 'play' ? (
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          <div
            className={`privacy-card ${
              !roleHidden && spyfallSecret
                ? spyfallSecret.isSpy
                  ? 'is-spy'
                  : 'is-civilian'
                : ''
            }`}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.7rem' }}>
              <span className="rule-chip">
                <Lock size={13} aria-hidden="true" /> การ์ดลับของคุณ
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  soundEngine.playTap();
                  setRoleHidden((h) => !h);
                }}
              >
                {roleHidden ? <Eye size={15} /> : <EyeOff size={15} />}
                {roleHidden ? 'เปิดดู' : 'ซ่อน'}
              </button>
            </div>

            {roleHidden ? (
              <div style={{ paddingBlock: '1rem', color: 'var(--text-secondary)' }}>
                ซ่อนอยู่ (แตะ &quot;เปิดดู&quot; เมื่อต้องการ)
              </div>
            ) : !spyfallSecret ? (
              <p style={{ color: 'var(--text-secondary)', margin: 0 }}>คุณเข้ามาหลังเริ่มรอบแล้ว รอรอบหน้า</p>
            ) : spyfallSecret.isSpy ? (
              <div style={{ display: 'grid', gap: '0.6rem', justifyItems: 'center' }}>
                <img
                  src="/art/spy-hunt.jpg"
                  alt=""
                  width={84}
                  height={84}
                  className="role-art-badge"
                />
                <span className="rule-chip rule-chip-danger">
                  <ShieldAlert size={16} aria-hidden="true" /> คุณคือสายลับ (SPY)!
                </span>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  เนียนถามตอบ แล้วเดาสถานที่ลับให้ได้!
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '0.5rem', justifyItems: 'center' }}>
                <span className="rule-chip rule-chip-cyan">
                  <MapPin size={15} aria-hidden="true" /> สถานที่ลับ
                </span>
                <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.75rem', color: '#67e8f9' }}>
                  {spyfallSecret.location?.name}
                </h2>
                <span className="rule-chip rule-chip-amber">
                  <UserCheck size={14} aria-hidden="true" /> บทบาท: {spyfallSecret.roleTitle}
                </span>
              </div>
            )}
          </div>

          <div className="surface-card" style={{ textAlign: 'center', display: 'grid', gap: '0.7rem' }}>
            <div style={{ fontSize: '0.88rem', color: 'var(--accent-amber)', fontWeight: 600 }}>
              เริ่มถามคนแรก: {spyfall.firstQuestionerName}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.6rem, 2rem + 5vw, 3.8rem)',
                fontWeight: 800,
                lineHeight: 1,
                color: secondsLeft <= 30 ? '#ff6b9d' : 'var(--text-primary)',
              }}
            >
              {formatClock(secondsLeft)}
            </div>

            {isHost ? (
              <div className="pill-group" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => sendAction({ type: 'spyfall_toggle_pause' })}
                >
                  {spyfall.pausedRemainingSec !== null ? <Play size={14} /> : <Pause size={14} />}
                  {spyfall.pausedRemainingSec !== null ? 'ต่อ' : 'หยุด'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => sendAction({ type: 'spyfall_add_minute' })}
                >
                  <Plus size={14} /> 1 นาที
                </button>
              </div>
            ) : null}

            <div className="action-stack two-col">
              {canGuessLocation ? (
                <button type="button" className="btn btn-primary" onClick={() => setGuessModalOpen(true)}>
                  <Crosshair size={17} aria-hidden="true" /> สายลับทายสถานที่
                </button>
              ) : null}
              {isHost ? (
                <button
                  type="button"
                  className="btn btn-rose"
                  onClick={() => sendAction({ type: 'spyfall_reveal' })}
                >
                  <CheckCircle2 size={17} aria-hidden="true" /> เฉลยทุกคน
                </button>
              ) : null}
            </div>
          </div>

          <details className="penalty-bar" style={{ marginBlockStart: 0 }}>
            <summary className="penalty-summary">
              <span className="penalty-summary-label">
                <MapPin size={16} aria-hidden="true" />
                <span>ตารางสถานที่ส่วนตัว ({availableLocations.length})</span>
              </span>
              <span className="penalty-summary-meta">
                แตะขีดฆ่า
                <ChevronDown size={18} aria-hidden="true" className="penalty-chevron" />
              </span>
            </summary>
            <div style={{ padding: '0 0.9rem 0.9rem', display: 'grid', gap: '0.55rem' }}>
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

      {spyfall.phase === 'reveal' && spyfall.reveal ? (
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="privacy-card is-spy" style={{ display: 'grid', gap: '0.8rem' }}>
            <div>
              <div style={{ fontSize: '0.84rem', color: '#ff8cb7', fontWeight: 700 }}>สายลับคือ</div>
              <h2 style={{ margin: '0.15rem 0 0', fontFamily: 'var(--font-display)', fontSize: '1.75rem' }}>
                {spyfall.reveal.assignments
                  .filter((a) => a.isSpy)
                  .map((s) => s.name)
                  .join(' & ')}
              </h2>
            </div>

            <span className="rule-chip rule-chip-cyan" style={{ justifySelf: 'center', fontSize: '1rem', padding: '0.45rem 1rem' }}>
              <MapPin size={16} aria-hidden="true" /> {spyfall.reveal.location.name}
            </span>

            {spyfall.reveal.spyGuessedCorrectly !== null ? (
              <span
                className={`rule-chip ${
                  spyfall.reveal.spyGuessedCorrectly ? 'rule-chip-amber' : 'rule-chip-danger'
                }`}
                style={{ justifySelf: 'center' }}
              >
                {spyfall.reveal.spyGuessedCorrectly ? 'สายลับทายถูก!' : 'สายลับทายผิด!'}
              </span>
            ) : null}

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              {spyfall.reveal.assignments.map((a) => (
                <span key={a.memberId} className={`rule-chip ${a.isSpy ? 'rule-chip-danger' : ''}`}>
                  <PlayerAvatar avatar={a.avatar} size={18} />
                  {a.name}: {a.roleTitle}
                </span>
              ))}
            </div>

            {isHost ? (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => {
                  setCrossedIds({});
                  setRoleHidden(false);
                  sendAction({ type: 'spyfall_start' });
                }}
              >
                <RotateCcw size={18} aria-hidden="true" /> แจกรอบใหม่
              </button>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                รอหัวห้องเริ่มรอบถัดไป...
              </span>
            )}
          </div>
          <RoomPenaltyBar />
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
                setGuessModalOpen(false);
                sendAction({ type: 'spyfall_spy_guess', locationId: loc.id });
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
