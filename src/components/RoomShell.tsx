import React, { useState } from 'react';
import {
  ChevronRight,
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
  hint: string;
  emoji: string;
  accent: string;
}

const ROOM_GAMES: RoomGameOption[] = [
  { id: 'ohana', title: 'ไพ่โอฮาน่า', hint: 'จั่วไพ่ตามคิว ซิงก์ทุกจอ', emoji: '🃏', accent: '#ffb703' },
  { id: 'spyfall', title: 'สปายฟอล', hint: 'ดูบทบาทลับบนมือถือตัวเอง', emoji: '🕵️', accent: '#22d3ee' },
  { id: 'truth-or-dare', title: 'กล้าหรือท้า', hint: 'สุ่มคนโดน เลือกบนเครื่องตัวเอง', emoji: '🔥', accent: '#ff3b7f' },
  { id: 'never-have-i-ever', title: 'ไม่เคย...เลย', hint: 'กดสารภาพสดบนมือถือ', emoji: '🙊', accent: '#a855f7' },
  { id: 'most-likely', title: 'ใครมีแนวโน้มสุด', hint: 'โหวตลับแล้วเฉลยพร้อมกัน', emoji: '👉', accent: '#10b981' },
  { id: 'time-bomb', title: 'ระเบิดเวลา', hint: 'โยนระเบิดข้ามมือถือ', emoji: '💣', accent: '#fb923c' },
  { id: 'party-wheel', title: 'วงล้อวัดดวง', hint: 'หมุนพร้อมกันทุกเครื่อง', emoji: '🎡', accent: '#ffb703' },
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

  if (!room) return null;

  const connectedCount = room.members.filter((m) => m.connected).length;

  return (
    <div>
      {/* Slim Single-Row Room Bar */}
      <div className="room-top-bar" role="region" aria-label="ข้อมูลห้อง">
        <button
          type="button"
          className="room-code-pill"
          onClick={() => {
            soundEngine.playTap();
            setInviteOpen(true);
          }}
          aria-label={`ห้อง ${room.code} กดเพื่อดู QR และคัดลอก`}
        >
          {status === 'connected' ? (
            <Wifi size={14} aria-hidden="true" />
          ) : (
            <WifiOff size={14} aria-hidden="true" />
          )}
          <span style={{ letterSpacing: '0.08em' }}>#{room.code}</span>
          <span style={{ opacity: 0.75, fontSize: '0.8rem' }}>· {connectedCount} คน</span>
        </button>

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
            ชวน
          </button>

          <button
            type="button"
            className="nav-pill icon-only"
            aria-label="กติกาห้อง"
            onClick={() => {
              soundEngine.playTap();
              setCustomPunishmentDraft(room.punishment.customText);
              setPunishmentOpen(true);
            }}
          >
            <Scale size={16} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="nav-pill icon-only"
            style={{ color: '#ff85b3' }}
            aria-label="ออกจากห้อง"
            onClick={() => {
              soundEngine.playTap();
              leaveRoom();
            }}
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* LOBBY VIEW */}
      {room.activeGame === 'lobby' ? (
        <div className="hub">
          {/* Compact Members Strip */}
          <section className="surface-card" style={{ display: 'grid', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.02rem' }}>
                สมาชิกในห้อง ({room.members.length} คน)
              </strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {activePunishmentEmoji} {activePunishmentText}
              </span>
            </div>

            <div className="pill-group">
              {room.members.map((m) => {
                const isMemberHost = m.id === room.hostId;
                const isMe = m.id === memberId;
                return (
                  <span
                    key={m.id}
                    className={`rule-chip ${isMe ? 'rule-chip-cyan' : ''}`}
                    style={{ opacity: m.connected ? 1 : 0.5 }}
                  >
                    <span aria-hidden="true">{m.avatar}</span>
                    <span>
                      {m.name}
                      {isMemberHost ? ' 👑' : ''}
                    </span>
                    {isHost && !isMe ? (
                      <button
                        type="button"
                        aria-label={`นำ ${m.name} ออก`}
                        onClick={() => sendAction({ type: 'kick_member', targetMemberId: m.id })}
                        style={{
                          background: 'transparent',
                          border: 0,
                          padding: '0 0.15rem',
                          color: '#ff85b3',
                        }}
                      >
                        <UserX size={13} aria-hidden="true" />
                      </button>
                    ) : null}
                  </span>
                );
              })}
            </div>
          </section>

          {/* Clean Mobile Game List */}
          <h2 className="hub-section-title">
            {isHost ? 'เลือกเกมที่จะเล่นพร้อมกัน' : 'รอหัวห้องเลือกเกม...'}
          </h2>
          <ul className="game-list" role="list">
            {ROOM_GAMES.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  disabled={!isHost}
                  className="game-row"
                  style={{ '--row-accent': g.accent } as React.CSSProperties}
                  onClick={() => {
                    soundEngine.playTap();
                    sendAction({ type: 'select_game', game: g.id });
                  }}
                >
                  <span className="game-row-icon" aria-hidden="true">
                    {g.emoji}
                  </span>
                  <span className="game-row-body">
                    <span className="game-row-title">{g.title}</span>
                    <span className="game-row-hint">{g.hint}</span>
                  </span>
                  {isHost ? (
                    <ChevronRight size={20} aria-hidden="true" className="game-row-chevron" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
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
        title={`⚖️ กติกาห้อง #${room.code}`}
        footer={
          <>
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => sendAction({ type: 'reset_penalties' })}
              >
                <RotateCcw size={15} aria-hidden="true" /> รีเซ็ตยอดโดน
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setPunishmentOpen(false)}
            >
              เสร็จ
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: '0.5rem', marginBlockEnd: '0.9rem' }}>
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
                  alignItems: 'center',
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
                <span style={{ fontSize: '1.3rem' }} aria-hidden="true">
                  {preset.emoji}
                </span>
                <div>
                  <strong style={{ fontFamily: 'var(--font-display)' }}>{preset.label}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {preset.shortAction}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {room.punishment.preset === 'custom' ? (
          <div className="field-row" style={{ marginBlockEnd: '0.9rem' }}>
            <input
              type="text"
              className="text-input"
              placeholder="พิมพ์บทลงโทษ..."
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
              บันทึก
            </button>
          </div>
        ) : null}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.75rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            background: room.noPointingRule ? 'var(--accent-rose-soft)' : 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <strong>🚫 กฎห้ามชี้นิ้วตลอดเกม</strong>
          <button
            type="button"
            className={`btn btn-sm ${room.noPointingRule ? 'btn-rose' : 'btn-secondary'}`}
            onClick={() => sendAction({ type: 'toggle_no_pointing' })}
          >
            {room.noPointingRule ? 'เปิด' : 'ปิด'}
          </button>
        </div>
      </NativeDialog>
    </div>
  );
};
