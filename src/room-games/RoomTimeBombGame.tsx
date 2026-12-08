import React from 'react';
import { AlertTriangle, ArrowLeft, Bomb, Crown, Dices, Flame, Play, RotateCcw, Send, Zap } from 'lucide-react';
import { TIME_BOMB_CATEGORIES } from '../data/timeBombData';
import type { BombSpeed } from '../types/room';
import { useRoom } from '../context/RoomContext';
import { useVip } from '../context/VipContext';
import { PlayerAvatar } from '../components/PartyGraphics';
import { RoomPenaltyBar } from './RoomPenaltyBar';

const SPEED_LABELS: Record<BombSpeed, string> = {
  short: 'สั้น (12–24 วิ)',
  normal: 'ปกติ (20–40 วิ)',
  long: 'ยาว (32–58 วิ)',
};

export const RoomTimeBombGame: React.FC = () => {
  const { room, memberId, isHost, sendAction } = useRoom();
  const { openVipModal } = useVip();

  if (!room) return null;
  const tb = room.timeBomb;
  const poolSize = room.isVip ? TIME_BOMB_CATEGORIES.length : Math.min(20, TIME_BOMB_CATEGORIES.length);
  const holder = room.members.find((m) => m.id === tb.holderId) ?? null;
  const explodedVictim = room.members.find((m) => m.id === tb.explodedHolderId) ?? holder;
  const iHoldBomb = tb.phase === 'running' && tb.holderId === memberId;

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
            src="/art/time-bomb.jpg"
            alt=""
            width={34}
            height={34}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ระเบิดเวลา</h1>
        </div>
        {isHost && tb.phase === 'running' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => sendAction({ type: 'bomb_reset' })}
          >
            <RotateCcw size={15} aria-hidden="true" /> หยุด
          </button>
        ) : null}
      </div>

      {tb.phase === 'ready' ? (
        <div className="pill-scroll">
          {(['short', 'normal', 'long'] as BombSpeed[]).map((sp) => (
            <button
              key={sp}
              type="button"
              disabled={!isHost}
              className={`filter-pill ${tb.speed === sp ? 'is-active' : ''}`}
              aria-pressed={tb.speed === sp}
              onClick={() => sendAction({ type: 'bomb_set_speed', speed: sp })}
            >
              <Zap size={13} aria-hidden="true" /> {SPEED_LABELS[sp]}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-amber">หมวดหมู่ ({poolSize} หัวข้อ)</span>
          {tb.phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => sendAction({ type: 'bomb_new_category' })}
            >
              <Dices size={15} aria-hidden="true" /> เปลี่ยน
            </button>
          ) : null}
          {!room.isVip && tb.phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: '#ffd166' }}
              onClick={() =>
                openVipModal('ห้องฟรีมี 20 หมวดหมู่ — ปลดล็อก VIP เพื่อเพิ่มคลังหัวข้อระเบิดเวลาครบทุกหมวด!')
              }
            >
              <Crown size={14} aria-hidden="true" /> VIP ({TIME_BOMB_CATEGORIES.length})
            </button>
          ) : null}
        </div>

        <h2 className="prompt-text">{tb.category}</h2>

        {tb.phase === 'ready' ? (
          <>
            <div className="bomb-orb">
              <img src="/art/time-bomb.jpg" alt="" width={190} height={190} className="bomb-orb-img" />
            </div>
            {isHost ? (
              <button
                type="button"
                className="btn btn-rose btn-lg btn-block"
                onClick={() => sendAction({ type: 'bomb_start' })}
              >
                <Play size={19} aria-hidden="true" /> จุดชนวนระเบิด!
              </button>
            ) : (
              <span className="rule-chip rule-chip-amber">รอหัวห้องจุดชนวน...</span>
            )}
          </>
        ) : null}

        {tb.phase === 'running' ? (
          <>
            <div className={`bomb-orb ${iHoldBomb ? 'is-ticking' : ''}`}>
              <img src="/art/time-bomb.jpg" alt="" width={190} height={190} className="bomb-orb-img" />
            </div>
            {iHoldBomb ? (
              <>
                <span className="rule-chip rule-chip-danger">
                  <AlertTriangle size={14} aria-hidden="true" /> ระเบิดอยู่ที่คุณ! รีบตอบแล้วโยนต่อ!
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-lg btn-block"
                  style={{ minBlockSize: '4rem', fontSize: '1.2rem' }}
                  onClick={() => sendAction({ type: 'bomb_pass' })}
                >
                  <Send size={21} aria-hidden="true" /> ตอบแล้ว! โยนต่อ
                </button>
              </>
            ) : (
              <>
                <span className="rule-chip rule-chip-amber" style={{ paddingInlineStart: '0.35rem' }}>
                  {holder ? <PlayerAvatar avatar={holder.avatar} size={20} /> : null}
                  <span>อยู่ที่ {holder?.name ?? ''} · โยนแล้ว {tb.passes}</span>
                </span>
                {isHost ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => sendAction({ type: 'bomb_pass' })}
                  >
                    โยนต่อแทน {holder?.name}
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
                background: 'radial-gradient(circle, rgba(255,59,127,0.45), #220b15)',
                color: '#ff6b9d',
              }}
            >
              <Flame size={76} aria-hidden="true" />
            </div>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.75rem', color: '#ff6b9d' }}>
              ตู้ม! ระเบิดคามือ {explodedVictim?.name}!
            </h3>
            {isHost ? (
              <div className="action-stack two-col">
                <button
                  type="button"
                  className="btn btn-rose btn-lg"
                  onClick={() => sendAction({ type: 'bomb_reset' })}
                >
                  <Flame size={18} aria-hidden="true" /> เปลี่ยนหมวด
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => sendAction({ type: 'bomb_start' })}
                >
                  <Bomb size={18} aria-hidden="true" /> เล่นอีกรอบ
                </button>
              </div>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>รอหัวห้องเริ่มรอบใหม่...</span>
            )}
          </>
        ) : null}
      </div>

      <RoomPenaltyBar />
    </div>
  );
};
