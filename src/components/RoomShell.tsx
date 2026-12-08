import React, { useId, useState } from 'react';
import {
  Crown,
  LogOut,
  QrCode,
  RotateCcw,
  Scale,
  UserX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PUNISHMENT_PRESETS } from '../context/PartyContext';
import { useRoom } from '../context/RoomContext';
import type { RoomGameId } from '../types/room';
import { soundEngine } from '../utils/sound';
import { CopyButton } from './CopyButton';
import { NativeDialog } from './NativeDialog';
import { RoomInviteDialog } from './RoomInviteDialog';
import { RoomOhanaGame } from '../room-games/RoomOhanaGame';
import { RoomSpyfallGame } from '../room-games/RoomSpyfallGame';
import { RoomTruthOrDareGame } from '../room-games/RoomTruthOrDareGame';
import { RoomNeverHaveIEverGame } from '../room-games/RoomNeverHaveIEverGame';
import { RoomMostLikelyGame } from '../room-games/RoomMostLikelyGame';
import { RoomTimeBombGame } from '../room-games/RoomTimeBombGame';
import { RoomPartyWheelGame } from '../room-games/RoomPartyWheelGame';

interface RoomGameOption {
  id: Exclude<RoomGameId, 'lobby'>;
  title: string;
  desc: string;
  emoji: string;
  badge: string;
  accent: string;
  softBg: string;
}

const ROOM_GAMES: RoomGameOption[] = [
  {
    id: 'ohana',
    title: '🃏 ไพ่โอฮาน่า (OHANA)',
    desc: 'จั่วไพ่ตามคิวบนมือถือตัวเอง พลิก 3 มิติพร้อมกันทุกจอ ครบทุกกฎ A–K!',
    emoji: '🃏',
    badge: 'ซิงก์ทุกจอ',
    accent: '#ffb703',
    softBg: 'var(--accent-amber-soft)',
  },
  {
    id: 'spyfall',
    title: '🕵️ สปายฟอล (Spyfall)',
    desc: 'เด็ดสุดในโหมดห้อง! แต่ละคนดูบทบาทลับ & สถานที่บนมือถือตัวเองเลยไม่ต้องส่งเครื่อง!',
    emoji: '🕵️',
    badge: 'การ์ดลับส่วนตัว',
    accent: '#22d3ee',
    softBg: 'var(--accent-cyan-soft)',
  },
  {
    id: 'truth-or-dare',
    title: '🔥 กล้าหรือท้า (Truth or Dare)',
    desc: 'คนโดนสุ่มกดเลือกกล้าหรือท้าบนเครื่องตัวเอง แถมเพื่อนแอบยัดโจทย์ลับเข้ากองได้!',
    emoji: '🔥',
    badge: 'แอบยัดโจทย์ได้',
    accent: '#ff3b7f',
    softBg: 'var(--accent-rose-soft)',
  },
  {
    id: 'never-have-i-ever',
    title: '🙊 ไม่เคย...เลย',
    desc: 'ทุกคนกด "ฉันเคยทำ!" หรือ "ไม่เคย" บนมือถือตัวเอง ขึ้นโชว์สดว่าใครสารภาพบ้าง!',
    emoji: '🙊',
    badge: 'กดสารภาพสด',
    accent: '#a855f7',
    softBg: 'var(--accent-violet-soft)',
  },
  {
    id: 'most-likely',
    title: '👉 ใครมีแนวโน้มสุด',
    desc: 'โหวตลับบนมือถือของแต่ละคน! โหวตครบแล้วเฉลยกราฟคะแนนพร้อมกันทั้งวง!',
    emoji: '👉',
    badge: 'โหวตลับทุกเครื่อง',
    accent: '#10b981',
    softBg: 'var(--accent-emerald-soft)',
  },
  {
    id: 'time-bomb',
    title: '💣 ระเบิดเวลาข้ามมือถือ',
    desc: 'ระเบิดเด้งข้ามเครื่องทีละคน! จอมือถือคนถือระเบิดจะสั่นและแดง รีบตอบแล้วโยนต่อ!',
    emoji: '💣',
    badge: 'โยนข้ามเครื่องจริง',
    accent: '#fb923c',
    softBg: 'var(--accent-amber-soft)',
  },
  {
    id: 'party-wheel',
    title: '🎡 วงล้อวัดดวง',
    desc: 'หมุนวงล้อบทลงโทษหรือสุ่มชื่อคนในห้อง วงล้อจะหมุนและหยุดช่องเดียวกันทุกจอ!',
    emoji: '🎡',
    badge: 'หมุนพร้อมกัน',
    accent: '#ffb703',
    softBg: 'var(--accent-amber-soft)',
  },
];

export const RoomShell: React.FC = () => {
  const {
    status,
    room,
    memberId,
    isHost,
    leaveRoom,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [punishmentOpen, setPunishmentOpen] = useState(false);
  const [customPunishmentDraft, setCustomPunishmentDraft] = useState('');
  const codeSpanId = useId();

  if (!room) return null;

  const connectedCount = room.members.filter((m) => m.connected).length;

  return (
    <div>
      {/* Sticky Room Control Strip */}
      <div className="room-top-bar" role="region" aria-label="ข้อมูลห้องออนไลน์">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span
            className={`rule-chip ${status === 'connected' ? 'rule-chip-cyan' : 'rule-chip-danger'}`}
          >
            {status === 'connected' ? (
              <Wifi size={14} aria-hidden="true" />
            ) : (
              <WifiOff size={14} aria-hidden="true" />
            )}
            <span>
              ห้อง{' '}
              <strong
                id={codeSpanId}
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.08rem',
                  letterSpacing: '0.1em',
                }}
              >
                {room.code}
              </strong>
            </span>
          </span>

          <CopyButton
            targetId={codeSpanId}
            label="คัดลอกเลข"
            ariaLabel="คัดลอกเลขห้อง 4 หลัก"
          />

          <span className="rule-chip">
            🟢 ออนไลน์ {connectedCount}/{room.members.length} คน
          </span>
        </div>

        <div className="nav-controls">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setInviteOpen(true);
            }}
          >
            <QrCode size={15} aria-hidden="true" />
            QR ชวนเพื่อน
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setCustomPunishmentDraft(room.punishment.customText);
              setPunishmentOpen(true);
            }}
          >
            <Scale size={15} aria-hidden="true" />
            {activePunishmentEmoji} กติกาห้อง
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: '#ff85b3' }}
            onClick={() => {
              soundEngine.playTap();
              leaveRoom();
            }}
          >
            <LogOut size={15} aria-hidden="true" />
            ออกจากห้อง
          </button>
        </div>
      </div>

      {/* LOBBY VIEW */}
      {room.activeGame === 'lobby' ? (
        <div style={{ display: 'grid', gap: '1.35rem' }}>
          {/* Big Lobby Header & Live Members */}
          <section className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h1
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-display)',
                    fontSize: 'clamp(1.4rem, 3.6vw, 1.95rem)',
                  }}
                >
                  🍻 ล็อบบี้ห้อง #{room.code}
                </h1>
                <p style={{ margin: '0.2rem 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                  {isHost
                    ? 'คุณคือหัวห้อง! รอเพื่อนเข้าครบแล้วกดเลือกเกมด้านล่างเพื่อเริ่มพร้อมกันทุกเครื่องเลย'
                    : 'เข้ามาในห้องแล้ว! รอหัวห้องกดเลือกเกม หน้าจอคุณจะเข้าเกมอัตโนมัติทันที'}
                </p>
              </div>

              <div className="pill-group">
                <span className="rule-chip rule-chip-amber">
                  {activePunishmentEmoji} {activePunishmentText}
                </span>
                {room.noPointingRule ? (
                  <span className="rule-chip rule-chip-danger">🚫 ห้ามชี้นิ้ว</span>
                ) : null}
              </div>
            </div>

            {/* Live Members Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
                gap: '0.55rem',
              }}
            >
              {room.members.map((m) => {
                const isMemberHost = m.id === room.hostId;
                const isMe = m.id === memberId;
                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.65rem 0.8rem',
                      borderRadius: 'var(--radius-md)',
                      background: isMe ? 'var(--accent-cyan-soft)' : 'var(--bg-surface)',
                      border: isMe
                        ? '1px solid rgba(34, 211, 238, 0.55)'
                        : '1px solid var(--border-subtle)',
                      opacity: m.connected ? 1 : 0.55,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minInlineSize: 0 }}>
                      <span style={{ fontSize: '1.35rem' }} aria-hidden="true">
                        {m.avatar}
                      </span>
                      <div style={{ minInlineSize: 0 }}>
                        <div
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            overflow: 'clip',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {m.name} {isMe ? '(คุณ)' : ''}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {isMemberHost ? '👑 หัวห้อง' : m.connected ? '🟢 ออนไลน์' : '⚪ หลุดชั่วคราว'}
                          {m.penalties > 0 ? ` · โดน ${m.penalties}` : ''}
                        </div>
                      </div>
                    </div>

                    {isHost && !isMe ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ paddingInline: '0.4rem', color: '#ff85b3' }}
                        aria-label={`นำ ${m.name} ออกจากห้อง`}
                        onClick={() => sendAction({ type: 'kick_member', targetMemberId: m.id })}
                      >
                        <UserX size={15} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 7-Game Launcher Grid */}
          <div>
            <div className="section-heading">
              <h2>
                🎮 เลือกเกมที่จะเล่นด้วยกันทุกเครื่อง{' '}
                {isHost ? '(แตะเพื่อเริ่มเลย!)' : '(รอหัวห้องเลือก)'}
              </h2>
              <span>{room.members.length} คนในห้องพร้อมลุย</span>
            </div>

            <div className="games-grid">
              {ROOM_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={!isHost}
                  className="game-tile"
                  style={
                    {
                      '--tile-accent': g.accent,
                      '--tile-soft': g.softBg,
                      opacity: isHost ? 1 : 0.85,
                      cursor: isHost ? 'pointer' : 'default',
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    soundEngine.playTap();
                    sendAction({ type: 'select_game', game: g.id });
                  }}
                >
                  <div className="game-tile-head">
                    <span className="game-tile-icon" aria-hidden="true">
                      {g.emoji}
                    </span>
                    <span className="game-tile-tag">{g.badge}</span>
                  </div>
                  <h3 className="game-tile-title">{g.title}</h3>
                  <p className="game-tile-desc">{g.desc}</p>
                  <div className="game-tile-foot">
                    <span>
                      {g.id === 'spyfall' && room.members.length < 3
                        ? 'แนะนำ 3 คนขึ้นไป'
                        : 'พร้อมเล่นทันที'}
                    </span>
                    <span className="game-tile-cta">
                      {isHost ? 'เริ่มเกมนี้ →' : 'รอหัวห้อง'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ACTIVE SYNCED ROOM GAMES */}
      {room.activeGame === 'ohana' ? <RoomOhanaGame /> : null}
      {room.activeGame === 'spyfall' ? <RoomSpyfallGame /> : null}
      {room.activeGame === 'truth-or-dare' ? <RoomTruthOrDareGame /> : null}
      {room.activeGame === 'never-have-i-ever' ? <RoomNeverHaveIEverGame /> : null}
      {room.activeGame === 'most-likely' ? <RoomMostLikelyGame /> : null}
      {room.activeGame === 'time-bomb' ? <RoomTimeBombGame /> : null}
      {room.activeGame === 'party-wheel' ? <RoomPartyWheelGame /> : null}

      {/* QR Invite Dialog */}
      <RoomInviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roomCode={room.code}
      />

      {/* Room Punishment & Rules Dialog */}
      <NativeDialog
        open={punishmentOpen}
        onClose={() => setPunishmentOpen(false)}
        title={`⚖️ กติกา & บทลงโทษของห้อง #${room.code}`}
        footer={
          <>
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => sendAction({ type: 'reset_penalties' })}
              >
                <RotateCcw size={15} aria-hidden="true" /> รีเซ็ตยอดโดนทั้งห้อง
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setPunishmentOpen(false)}
            >
              เสร็จสิ้น
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: '0.55rem', marginBlockEnd: '1rem' }}>
          {PUNISHMENT_PRESETS.map((preset) => {
            const active = room.punishment.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  sendAction({
                    type: 'update_punishment',
                    preset: preset.id,
                    customText: customPunishmentDraft,
                  })
                }
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.7rem',
                  padding: '0.7rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: active
                    ? '2px solid var(--accent-amber)'
                    : '1px solid var(--border-subtle)',
                  background: active ? 'var(--accent-amber-soft)' : 'var(--bg-surface)',
                  textAlign: 'start',
                }}
              >
                <span style={{ fontSize: '1.35rem' }} aria-hidden="true">
                  {preset.emoji}
                </span>
                <div>
                  <strong style={{ fontFamily: 'var(--font-display)' }}>{preset.label}</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {preset.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {room.punishment.preset === 'custom' ? (
          <div className="field-row" style={{ marginBlockEnd: '1rem' }}>
            <input
              type="text"
              className="text-input"
              placeholder="พิมพ์บทลงโทษของห้องนี้..."
              value={customPunishmentDraft}
              onChange={(e) => setCustomPunishmentDraft(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                sendAction({
                  type: 'update_punishment',
                  preset: 'custom',
                  customText: customPunishmentDraft,
                })
              }
            >
              อัปเดต
            </button>
          </div>
        ) : null}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.75rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            background: room.noPointingRule ? 'var(--accent-rose-soft)' : 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <strong>🚫 กฎห้ามชี้นิ้วตลอดเกม</strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              แสดงแจ้งเตือนพร้อมกันบนมือถือทุกคน
            </div>
          </div>
          <button
            type="button"
            className={`btn btn-sm ${room.noPointingRule ? 'btn-rose' : 'btn-secondary'}`}
            onClick={() => sendAction({ type: 'toggle_no_pointing' })}
          >
            {room.noPointingRule ? 'เปิดอยู่' : 'ปิดอยู่'}
          </button>
        </div>

        <div style={{ marginBlockStart: '1rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          <Crown size={14} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden="true" />{' '}
          ทุกคนในห้องสามารถแตะชื่อเพื่อนด้านล่างแต่ละเกมเพื่อบันทึกสถิติคนโดนได้ทันที
        </div>
      </NativeDialog>
    </div>
  );
};
