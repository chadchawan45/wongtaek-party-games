import React, { useState } from 'react';
import {
  Ban,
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
import { useVip } from '../context/VipContext';
import type { RoomGameId } from '../types/room';
import { PlayerAvatar, PunishmentIcon } from './PartyGraphics';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from './NativeDialog';
import { AdSlot } from './AdSlot';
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
  art: string;
  accent: string;
}

const ROOM_GAMES: RoomGameOption[] = [
  { id: 'ohana', title: 'ไพ่วงแตก', hint: 'จั่วไพ่ตามคิว ซิงก์ทุกจอ', art: '/art/kings-cup.jpg', accent: '#ffb703' },
  { id: 'spyfall', title: 'สายลับในวง', hint: 'ดูบทบาทลับบนมือถือตัวเอง', art: '/art/spy-hunt.jpg', accent: '#22d3ee' },
  { id: 'truth-or-dare', title: 'กล้าหรือท้า', hint: 'เลือกบนเครื่องตัวเอง', art: '/art/truth-dare.jpg', accent: '#ff3b7f' },
  { id: 'never-have-i-ever', title: 'ไม่เคย...เลย', hint: 'กดสารภาพสดบนมือถือ', art: '/art/never-ever.jpg', accent: '#a855f7' },
  { id: 'most-likely', title: 'ใครมีแนวโน้มสุด', hint: 'โหวตลับ เฉลยพร้อมกัน', art: '/art/most-likely.jpg', accent: '#10b981' },
  { id: 'time-bomb', title: 'ระเบิดเวลา', hint: 'โยนระเบิดข้ามมือถือ', art: '/art/time-bomb.jpg', accent: '#fb923c' },
  { id: 'party-wheel', title: 'วงล้อวัดดวง', hint: 'หมุนพร้อมกันทุกเครื่อง', art: '/art/party-wheel.jpg', accent: '#ffb703' },
];

export const RoomShell: React.FC = () => {
  const {
    status,
    room,
    memberId,
    isHost,
    leaveRoom,
    sendAction,
    activePunishmentText,
  } = useRoom();

  const { siteConfig, openVipModal } = useVip();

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
          <span style={{ opacity: 0.78, fontSize: '0.8rem' }}>· {connectedCount} คน</span>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.02rem' }}>
                สมาชิกในห้อง ({room.members.length}/{room.maxMembers} คน)
              </strong>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                }}
              >
                <PunishmentIcon preset={room.punishment.preset} size={14} />
                <span>{activePunishmentText}</span>
              </span>
            </div>

            {!room.isVip ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.5rem 0.7rem',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--accent-amber-soft)',
                  border: '1px solid rgba(255, 183, 3, 0.35)',
                  fontSize: '0.8rem',
                }}
              >
                <span>
                  ห้องฟรี: สูงสุด {room.maxMembers} คน · {room.questionLimit} คำถาม/รอบ
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ minBlockSize: '1.9rem', padding: '0.2rem 0.65rem', fontSize: '0.78rem' }}
                  onClick={() => {
                    soundEngine.playTap();
                    openVipModal(
                      'ปลดล็อก VIP เพื่ออัปเกรดห้องนี้เป็นสูงสุด 16 คน และเล่นได้ 50 คำถามต่อรอบ!'
                    );
                  }}
                >
                  <Crown size={13} aria-hidden="true" /> อัปเกรด VIP
                </button>
              </div>
            ) : null}

            <div className="pill-group">
              {room.members.map((m) => {
                const isMemberHost = m.id === room.hostId;
                const isMe = m.id === memberId;
                return (
                  <span
                    key={m.id}
                    className={`rule-chip ${isMe ? 'rule-chip-cyan' : ''}`}
                    style={{ opacity: m.connected ? 1 : 0.5, paddingInlineStart: '0.35rem' }}
                  >
                    <PlayerAvatar avatar={m.avatar} size={22} />
                    <span>{m.name}</span>
                    {isMemberHost ? <Crown size={13} color="#ffd166" aria-label="หัวห้อง" /> : null}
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

          {siteConfig.adLobbyEnabled ? (
            <AdSlot placement="game" roomIsVip={room.isVip} compact />
          ) : null}

          <div className="hub-section-row">
            <h2 className="hub-section-title">
              {isHost ? 'เลือกเกมที่จะเล่นพร้อมกัน' : 'รอหัวห้องเลือกเกม...'}
            </h2>
            <span className="hub-section-count">7 เกม</span>
          </div>

          <ul className="arcade-grid" role="list">
            {ROOM_GAMES.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  disabled={!isHost}
                  className="arcade-tile"
                  style={{ '--tile-accent': g.accent } as React.CSSProperties}
                  onClick={() => {
                    soundEngine.playTap();
                    sendAction({ type: 'select_game', game: g.id });
                  }}
                >
                  <span className="arcade-art-frame">
                    <img
                      src={g.art}
                      alt=""
                      width={240}
                      height={180}
                      loading="lazy"
                      decoding="async"
                      className="arcade-art-img"
                    />
                  </span>
                  <span className="arcade-tile-meta">
                    <span className="arcade-tile-title">{g.title}</span>
                    <span className="arcade-tile-hint">{g.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* ACTIVE SYNCED ROOM GAMES */}
      {room.activeGame !== 'lobby' ? (
        <div className="game-stage-wrap">
          {room.activeGame === 'ohana' ? <RoomOhanaGame /> : null}
          {room.activeGame === 'spyfall' ? <RoomSpyfallGame /> : null}
          {room.activeGame === 'truth-or-dare' ? <RoomTruthOrDareGame /> : null}
          {room.activeGame === 'never-have-i-ever' ? <RoomNeverHaveIEverGame /> : null}
          {room.activeGame === 'most-likely' ? <RoomMostLikelyGame /> : null}
          {room.activeGame === 'time-bomb' ? <RoomTimeBombGame /> : null}
          {room.activeGame === 'party-wheel' ? <RoomPartyWheelGame /> : null}
        </div>
      ) : null}

      <RoomInviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roomCode={room.code}
      />

      <NativeDialog
        open={punishmentOpen}
        onClose={() => setPunishmentOpen(false)}
        title={`กติกาห้อง #${room.code}`}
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
                <span
                  className="vector-avatar"
                  style={{
                    inlineSize: '2.1rem',
                    blockSize: '2.1rem',
                    background: active
                      ? 'linear-gradient(135deg, #ffb703, #f48c06)'
                      : 'rgba(255,255,255,0.08)',
                    color: active ? '#160d00' : 'var(--text-primary)',
                  }}
                >
                  <PunishmentIcon preset={preset.id} size={17} />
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
            <Ban size={16} color="#ff7ab0" aria-hidden="true" />
            กฎห้ามชี้นิ้วตลอดเกม
          </span>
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
