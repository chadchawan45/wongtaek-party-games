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
import { useRoom } from '../context/RoomContext';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomSpyfallGame: React.FC = () => {
  const {
    room,
    isHost,
    spyfallSecret,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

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
    <div>
      <div className="game-header-bar">
        <div className="game-header-left">
          {isHost ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => sendAction({ type: 'select_game', game: 'lobby' })}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              เปลี่ยนเกม
            </button>
          ) : null}
          <div>
            <h1 className="game-page-title">🕵️ สปายฟอล (มือถือใครมือถือมัน!)</h1>
            <p className="game-page-sub">
              ดูบทบาทลับบนหน้าจอมือถือตัวเองได้เลยไม่ต้องส่งเครื่อง • บทลงโทษ: {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>

        {isHost && spyfall.phase !== 'setup' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => sendAction({ type: 'spyfall_back_setup' })}
          >
            <RotateCcw size={15} aria-hidden="true" />
            ตั้งค่ารอบใหม่
          </button>
        ) : null}
      </div>

      {/* SETUP PHASE */}
      {spyfall.phase === 'setup' ? (
        <div
          className="surface-card"
          style={{ display: 'grid', gap: '1.15rem', maxInlineSize: '740px', marginInline: 'auto' }}
        >
          <div>
            <h2 style={{ margin: '0 0 0.3rem', fontFamily: 'var(--font-display)' }}>
              ตั้งค่ารอบสปายฟอล ({room.members.length} คนในห้อง)
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              พอกดเริ่ม ระบบจะส่ง <strong>สถานที่ลับ &amp; บทบาท</strong> ไปที่มือถือของแต่ละคนแบบส่วนตัวทันที
              ส่วนสายลับจะเห็นแค่การ์ด <strong>SPY</strong> บนเครื่องตัวเอง!
            </p>
          </div>

          {room.members.length < 3 ? (
            <div className="rule-chip rule-chip-danger" style={{ padding: '0.75rem 1rem' }}>
              ⚠️ สปายฟอลต้องมีเพื่อนในห้องอย่างน้อย 3 คนขึ้นไป (ตอนนี้มี {room.members.length} คน) —
              ให้เพื่อนใส่เลขห้อง #{room.code} เข้ามาเลย!
            </div>
          ) : null}

          <div>
            <div style={{ fontWeight: 700, marginBlockEnd: '0.45rem' }}>1. ชุดสถานที่</div>
            <div className="pill-group">
              {SPYFALL_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  disabled={!isHost}
                  className={`filter-pill ${spyfall.packId === pack.id ? 'is-active' : ''}`}
                  aria-pressed={spyfall.packId === pack.id}
                  onClick={() => sendAction({ type: 'spyfall_config', packId: pack.id })}
                >
                  {pack.emoji} {pack.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ fontWeight: 700, marginBlockEnd: '0.45rem' }}>2. จำนวนสายลับ</div>
              <div className="pill-group">
                <button
                  type="button"
                  disabled={!isHost}
                  className={`filter-pill ${spyfall.spyCount === 1 ? 'is-active' : ''}`}
                  aria-pressed={spyfall.spyCount === 1}
                  onClick={() => sendAction({ type: 'spyfall_config', spyCount: 1 })}
                >
                  🕵️ 1 คน
                </button>
                <button
                  type="button"
                  disabled={!isHost || room.members.length < 6}
                  className={`filter-pill ${spyfall.spyCount === 2 ? 'is-active' : ''}`}
                  aria-pressed={spyfall.spyCount === 2}
                  onClick={() => sendAction({ type: 'spyfall_config', spyCount: 2 })}
                >
                  🕵️🕵️ 2 คน (6+ คน)
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 700, marginBlockEnd: '0.45rem' }}>3. เวลาสอบสวน</div>
              <div className="pill-group">
                {[5, 7, 8, 10].map((min) => (
                  <button
                    key={min}
                    type="button"
                    disabled={!isHost}
                    className={`filter-pill ${spyfall.durationMinutes === min ? 'is-active' : ''}`}
                    aria-pressed={spyfall.durationMinutes === min}
                    onClick={() => sendAction({ type: 'spyfall_config', durationMinutes: min })}
                  >
                    ⏱️ {min} นาที
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              className="btn btn-cyan btn-lg"
              disabled={room.members.length < 3}
              onClick={() => {
                setCrossedIds({});
                setRoleHidden(false);
                sendAction({ type: 'spyfall_start' });
              }}
            >
              🕵️ ส่งบทบาทลับเข้ามือถือทุกคนเลย!
            </button>
          ) : (
            <div className="rule-chip rule-chip-amber" style={{ justifyContent: 'center', padding: '0.75rem' }}>
              ⏳ รอหัวห้องกดเริ่มแจกบทบาทลับเข้ามือถือทุกคน...
            </div>
          )}
        </div>
      ) : null}

      {/* PLAY PHASE: PRIVATE ROLE CARD + SYNCED TIMER + PERSONAL CHECKLIST */}
      {spyfall.phase === 'play' ? (
        <div style={{ display: 'grid', gap: '1.15rem' }}>
          {/* Private Role Card on THIS Phone Only */}
          <div
            className={`privacy-card ${
              !roleHidden && spyfallSecret
                ? spyfallSecret.isSpy
                  ? 'is-spy'
                  : 'is-civilian'
                : ''
            }`}
            style={{ maxInlineSize: '680px', inlineSize: '100%' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="rule-chip">🔒 การ์ดลับเฉพาะมือถือคุณ</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  soundEngine.playTap();
                  setRoleHidden((h) => !h);
                }}
              >
                {roleHidden ? (
                  <>
                    <Eye size={15} aria-hidden="true" /> เปิดดูบทบาท
                  </>
                ) : (
                  <>
                    <EyeOff size={15} aria-hidden="true" /> ซ่อนกันเพื่อนแอบมอง
                  </>
                )}
              </button>
            </div>

            {roleHidden ? (
              <div style={{ paddingBlock: '1.25rem' }}>
                <div style={{ fontSize: '2.5rem' }} aria-hidden="true">
                  🙈
                </div>
                <p style={{ margin: '0.35rem 0 0', color: 'var(--text-secondary)' }}>
                  ซ่อนบทบาทลับไว้แล้ว แตะ "เปิดดูบทบาท" เมื่อต้องการแอบดูอีกครั้ง
                </p>
              </div>
            ) : !spyfallSecret ? (
              <p style={{ color: 'var(--text-secondary)' }}>
                คุณเข้ามาหลังเริ่มรอบนี้แล้ว รอรอบถัดไปนะ!
              </p>
            ) : spyfallSecret.isSpy ? (
              <>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.35rem 0.9rem',
                    borderRadius: '999px',
                    background: 'rgba(255, 59, 127, 0.28)',
                    color: '#ffd1e3',
                    fontWeight: 700,
                    marginBlockEnd: '0.5rem',
                  }}
                >
                  <ShieldAlert size={17} aria-hidden="true" />
                  คุณคือสายลับ (SPY)!
                </div>
                <h2 style={{ margin: '0 0 0.35rem', fontFamily: 'var(--font-display)', color: '#ff7ab0' }}>
                  🤫 เนียนให้สุด แล้วจับไต๋สถานที่ให้ได้!
                </h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                  แตะขีดฆ่าสถานที่ด้านล่างเพื่อตัดตัวเลือก เมื่อมั่นใจกด "สายลับขอทายสถานที่!" ได้เลย
                </p>
              </>
            ) : (
              <>
                <div style={{ fontSize: '3rem', lineHeight: 1.1 }} aria-hidden="true">
                  {spyfallSecret.location?.emoji}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  สถานที่ลับรอบนี้
                </div>
                <h2
                  style={{
                    margin: '0.1rem 0 0.65rem',
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.85rem',
                    color: '#67e8f9',
                  }}
                >
                  {spyfallSecret.location?.name}
                </h2>
                <span className="rule-chip rule-chip-amber" style={{ fontSize: '1rem', padding: '0.45rem 1rem' }}>
                  🎭 บทบาทของคุณ: <strong>{spyfallSecret.roleTitle}</strong>
                </span>
              </>
            )}
          </div>

          {/* Synced Countdown & Actions */}
          <div className="surface-card" style={{ textAlign: 'center' }}>
            <div style={{ color: 'var(--accent-amber)', fontWeight: 700, fontSize: '0.92rem' }}>
              <Timer size={16} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden="true" />{' '}
              คนเริ่มถามคนแรก: {spyfall.firstQuestionerName}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.6rem, 8vw, 4rem)',
                fontWeight: 800,
                color: secondsLeft <= 30 ? '#ff6b9d' : 'var(--text-primary)',
                marginBlock: '0.25rem 0.85rem',
              }}
            >
              {formatClock(secondsLeft)}
            </div>

            <div className="pill-group" style={{ justifyContent: 'center' }}>
              {isHost ? (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => sendAction({ type: 'spyfall_toggle_pause' })}
                  >
                    {spyfall.pausedRemainingSec !== null ? (
                      <>
                        <Play size={15} aria-hidden="true" /> เดินเวลาต่อ
                      </>
                    ) : (
                      <>
                        <Pause size={15} aria-hidden="true" /> หยุดชั่วคราว
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => sendAction({ type: 'spyfall_add_minute' })}
                  >
                    <Plus size={15} aria-hidden="true" /> +1 นาที
                  </button>
                </>
              ) : null}

              {canGuessLocation ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setGuessModalOpen(true)}
                >
                  🎯 สายลับขอทายสถานที่!
                </button>
              ) : null}

              {isHost ? (
                <button
                  type="button"
                  className="btn btn-rose btn-sm"
                  onClick={() => sendAction({ type: 'spyfall_reveal' })}
                >
                  <CheckCircle2 size={15} aria-hidden="true" /> โหวตจบแล้ว! เฉลยทุกคน
                </button>
              ) : null}
            </div>
          </div>

          {/* Personal Cross-Out Location Checklist */}
          <div className="surface-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>
                🗺️ ตารางสถานที่ส่วนตัว (แตะขีดฆ่าเฉพาะเครื่องคุณ)
              </h3>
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
                    onClick={() => {
                      soundEngine.playTap();
                      setCrossedIds((p) => ({ ...p, [loc.id]: !p[loc.id] }));
                    }}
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

      {/* REVEAL PHASE */}
      {spyfall.phase === 'reveal' && spyfall.reveal ? (
        <div style={{ display: 'grid', gap: '1.15rem' }}>
          <div className="privacy-card is-spy" style={{ maxInlineSize: '680px', inlineSize: '100%' }}>
            <span className="rule-chip rule-chip-danger" style={{ marginBlockEnd: '0.65rem' }}>
              🎉 เฉลยสายลับพร้อมกันทุกเครื่อง!
            </span>
            <h2 style={{ margin: '0 0 0.4rem', fontFamily: 'var(--font-display)', fontSize: 'clamp(1.5rem, 4vw, 2.15rem)' }}>
              สายลับคือ:{' '}
              {spyfall.reveal.assignments
                .filter((a) => a.isSpy)
                .map((s) => `${s.avatar} ${s.name}`)
                .join(' & ')}
            </h2>

            <div
              className="rule-chip rule-chip-cyan"
              style={{ fontSize: '1.15rem', padding: '0.55rem 1.15rem', marginBlock: '0.65rem 1rem' }}
            >
              {spyfall.reveal.location.emoji} สถานที่ลับ: {spyfall.reveal.location.name}
            </div>

            {spyfall.reveal.spyGuessedCorrectly !== null ? (
              <div
                className={`rule-chip ${
                  spyfall.reveal.spyGuessedCorrectly ? 'rule-chip-amber' : 'rule-chip-danger'
                }`}
                style={{ marginBlockEnd: '1rem', padding: '0.55rem 1rem' }}
              >
                {spyfall.reveal.spyGuessedCorrectly
                  ? '🔥 สายลับเดาสถานที่ถูกเป๊ะ! ชาวบ้านทั้งวงรับบทลงโทษ!'
                  : '💥 สายลับทายผิด! สายลับรับบทลงโทษไปเต็มๆ!'}
              </div>
            ) : null}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: '0.5rem',
                textAlign: 'start',
                marginBlockEnd: '1.15rem',
              }}
            >
              {spyfall.reveal.assignments.map((a) => (
                <div
                  key={a.memberId}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: a.isSpy ? 'rgba(255, 59, 127, 0.22)' : 'rgba(255,255,255,0.05)',
                    border: a.isSpy
                      ? '1px solid rgba(255, 59, 127, 0.6)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {a.avatar} {a.name}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {a.roleTitle}
                  </div>
                </div>
              ))}
            </div>

            {isHost ? (
              <div className="pill-group" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setCrossedIds({});
                    setRoleHidden(false);
                    sendAction({ type: 'spyfall_start' });
                  }}
                >
                  🔄 แจกบทบาทเล่นรอบใหม่เลย!
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => sendAction({ type: 'spyfall_back_setup' })}
                >
                  ⚙️ เปลี่ยนแพ็ก/เวลา
                </button>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                รอหัวห้องเริ่มรอบถัดไป...
              </p>
            )}
          </div>

          <RoomPenaltyBar promptLabel="ใครแพ้รอบนี้? แตะชื่อเพื่อบันทึกสถิติ (+1)" />
        </div>
      ) : null}

      {/* Spy Location Guess Dialog */}
      <NativeDialog
        open={guessModalOpen}
        onClose={() => setGuessModalOpen(false)}
        title="🎯 สายลับขอทายสถานที่ลับ!"
      >
        <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          จิ้มเลือกสถานที่ที่คิดว่าเป็นสถานที่ลับรอบนี้ — ทายถูกชนะทันที ทายผิดโดนลงโทษ!
        </p>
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
              <span aria-hidden="true">{loc.emoji}</span>
              <span>{loc.name}</span>
            </button>
          ))}
        </div>
      </NativeDialog>
    </div>
  );
};
