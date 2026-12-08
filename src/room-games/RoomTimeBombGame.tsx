import React from 'react';
import { ArrowLeft, Bomb, Dices, Flame, Play, RotateCcw, Send } from 'lucide-react';
import type { BombSpeed } from '../types/room';
import { useRoom } from '../context/RoomContext';
import { RoomPenaltyBar } from './RoomPenaltyBar';

const SPEED_LABELS: Record<BombSpeed, string> = {
  short: '⚡ สั้นลุ้นไว (12–24 วิ)',
  normal: '💣 ปกติ (20–40 วิ)',
  long: '🔥 ยาววัดกึ๋น (32–58 วิ)',
};

export const RoomTimeBombGame: React.FC = () => {
  const {
    room,
    memberId,
    isHost,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

  if (!room) return null;
  const tb = room.timeBomb;
  const holder = room.members.find((m) => m.id === tb.holderId) ?? null;
  const explodedVictim = room.members.find((m) => m.id === tb.explodedHolderId) ?? holder;
  const iHoldBomb = tb.phase === 'running' && tb.holderId === memberId;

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
            <h1 className="game-page-title">💣 ระเบิดเวลาข้ามมือถือ!</h1>
            <p className="game-page-sub">
              ระเบิดจะเด้งมาที่จอมือถือทีละคน! ตอบคำให้ไวแล้วกดโยนต่อไปเครื่องเพื่อน •{' '}
              {activePunishmentEmoji} {activePunishmentText}
            </p>
          </div>
        </div>

        {isHost && tb.phase === 'running' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => sendAction({ type: 'bomb_reset' })}
          >
            <RotateCcw size={15} aria-hidden="true" /> หยุดระเบิด
          </button>
        ) : null}
      </div>

      {tb.phase === 'ready' ? (
        <div className="pill-group" style={{ marginBlockEnd: '1.15rem' }}>
          {(['short', 'normal', 'long'] as BombSpeed[]).map((sp) => (
            <button
              key={sp}
              type="button"
              disabled={!isHost}
              className={`filter-pill ${tb.speed === sp ? 'is-active' : ''}`}
              aria-pressed={tb.speed === sp}
              onClick={() => sendAction({ type: 'bomb_set_speed', speed: sp })}
            >
              {SPEED_LABELS[sp]}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className="prompt-showcase"
        style={{
          borderColor:
            tb.phase === 'exploded' || iHoldBomb
              ? 'var(--accent-rose)'
              : tb.phase === 'running'
                ? 'var(--accent-amber)'
                : 'var(--border-subtle)',
          background: iHoldBomb
            ? 'radial-gradient(circle at 50% 25%, rgba(255, 59, 127, 0.28), transparent 62%), var(--bg-card)'
            : undefined,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-amber">หมวดหมู่รอบนี้</span>
          {tb.phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => sendAction({ type: 'bomb_new_category' })}
            >
              <Dices size={15} aria-hidden="true" /> สุ่มหมวดใหม่
            </button>
          ) : null}
        </div>

        <h2 className="prompt-text">{tb.category}</h2>

        {tb.phase === 'ready' ? (
          <>
            <div className="bomb-orb" aria-hidden="true">
              💣
            </div>
            <p style={{ margin: 0, color: 'var(--text-secondary)', maxInlineSize: '44ch' }}>
              พอกดจุดชนวน ระบบจะโยนระเบิดไปที่มือถือเพื่อนคนแรกแบบสุ่ม! ตอบคำออกเสียงให้เพื่อนได้ยิน
              แล้วกดปุ่มโยนระเบิดข้ามไปมือถือคนถัดไปก่อนมันจะดังตู้ม!
            </p>
            {isHost ? (
              <button
                type="button"
                className="btn btn-rose btn-lg"
                onClick={() => sendAction({ type: 'bomb_start' })}
              >
                <Play size={20} aria-hidden="true" /> จุดชนวนระเบิดเลย!
              </button>
            ) : (
              <span className="rule-chip rule-chip-amber">⏳ รอหัวห้องจุดชนวนระเบิด...</span>
            )}
          </>
        ) : null}

        {tb.phase === 'running' ? (
          <>
            <div className={`bomb-orb ${iHoldBomb ? 'is-ticking' : ''}`} aria-hidden="true">
              💣
            </div>

            {iHoldBomb ? (
              <>
                <span
                  className="rule-chip rule-chip-danger"
                  style={{ fontSize: '1.1rem', padding: '0.5rem 1.1rem' }}
                >
                  🚨 ระเบิดอยู่ที่มือถือคุณ!! รีบตอบแล้วกดโยนเลย!
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  style={{ inlineSize: 'min(100%, 340px)', minBlockSize: '4.1rem', fontSize: '1.3rem' }}
                  onClick={() => sendAction({ type: 'bomb_pass' })}
                >
                  <Send size={22} aria-hidden="true" /> ตอบแล้ว! โยนระเบิดต่อ 👉
                </button>
              </>
            ) : (
              <>
                <span
                  className="rule-chip rule-chip-amber"
                  style={{ fontSize: '1.05rem', padding: '0.5rem 1.1rem' }}
                >
                  🔥 ระเบิดกำลังอยู่ที่: <strong>{holder?.avatar} {holder?.name}</strong> (โยนแล้ว{' '}
                  {tb.passes} ครั้ง)
                </span>
                {isHost ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => sendAction({ type: 'bomb_pass' })}
                  >
                    โยนต่อแทน {holder?.name} (หัวห้อง)
                  </button>
                ) : null}
              </>
            )}
          </>
        ) : null}

        {tb.phase === 'exploded' ? (
          <>
            <div
              className="bomb-orb"
              style={{
                borderColor: 'var(--accent-rose)',
                background: 'radial-gradient(circle, rgba(255,59,127,0.42), #220b15)',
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
              ตู้มมม! ระเบิดคามือ {explodedVictim?.avatar} {explodedVictim?.name}!
            </h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              รอดมาได้ {tb.passes} คำในหมวดนี้ • บันทึกบทลงโทษ +1 ให้ {explodedVictim?.name} แล้ว!
            </p>
            {isHost ? (
              <div className="pill-group" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-rose btn-lg"
                  onClick={() => sendAction({ type: 'bomb_reset' })}
                >
                  <Flame size={20} aria-hidden="true" /> สุ่มหมวดรอบต่อไป
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => sendAction({ type: 'bomb_start' })}
                >
                  <Bomb size={18} aria-hidden="true" /> จุดชนวนหมวดเดิมอีกรอบ
                </button>
              </div>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                รอหัวห้องเริ่มรอบถัดไป...
              </span>
            )}
          </>
        ) : null}
      </div>

      <RoomPenaltyBar />
    </div>
  );
};
