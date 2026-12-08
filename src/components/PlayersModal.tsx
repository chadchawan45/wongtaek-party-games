import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { PLAYER_AVATARS, useParty } from '../context/PartyContext';
import { NativeDialog } from './NativeDialog';
import { soundEngine } from '../utils/sound';

interface PlayersModalProps {
  open: boolean;
  onClose: () => void;
}

export const PlayersModal: React.FC<PlayersModalProps> = ({ open, onClose }) => {
  const {
    players,
    addPlayer,
    removePlayer,
    movePlayer,
    incrementPenalty,
    resetPenalties,
    activePunishmentEmoji,
  } = useParty();

  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(PLAYER_AVATARS[0]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    soundEngine.playTap();
    addPlayer(name, selectedAvatar);
    setName('');
    setSelectedAvatar(PLAYER_AVATARS[(players.length + 1) % PLAYER_AVATARS.length]);
  };

  const topVictim = [...players].sort((a, b) => b.penalties - a.penalties)[0];

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={`👥 สมาชิกในวง (${players.length} คน)`}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              resetPenalties();
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            รีเซ็ตยอดโดนลงโทษ
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            เสร็จสิ้น
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
        เรียงลำดับตามที่นั่งรอบวงได้เลย! เกมไพ่โอฮาน่าจะรู้ทันทีว่าใครนั่ง <strong>ซ้าย (ไพ่ 4)</strong> และ{' '}
        <strong>ขวา (ไพ่ 6)</strong> ของคนเปิดไพ่
      </p>

      {topVictim && topVictim.penalties > 0 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.7rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-amber-soft)',
            border: '1px solid rgba(255, 183, 3, 0.45)',
            marginBlockEnd: '1rem',
          }}
        >
          <Trophy size={20} color="#ffb703" aria-hidden="true" />
          <div style={{ fontSize: '0.9rem' }}>
            <strong>แชมป์โดนหนักสุดคืนนี้:</strong> {topVictim.avatar} {topVictim.name} (
            {topVictim.penalties} ครั้ง {activePunishmentEmoji})
          </div>
        </div>
      ) : null}

      <form onSubmit={handleAdd} style={{ marginBlockEnd: '1rem' }}>
        <div className="field-row" style={{ marginBlockEnd: '0.6rem' }}>
          <input
            type="text"
            className="text-input"
            placeholder="พิมพ์ชื่อเพื่อน เช่น นัท, ฟ้า, ปอนด์..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            aria-label="ชื่อผู้เล่นใหม่"
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={!name.trim()}>
            <Plus size={18} aria-hidden="true" />
            เพิ่ม
          </button>
        </div>

        <div className="pill-group" role="group" aria-label="เลือกไอคอนผู้เล่น">
          {PLAYER_AVATARS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className={`filter-pill ${selectedAvatar === emoji ? 'is-active' : ''}`}
              aria-pressed={selectedAvatar === emoji}
              style={{ minBlockSize: '2rem', paddingInline: '0.55rem' }}
              onClick={() => setSelectedAvatar(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      </form>

      <div className="scrollable-panel" style={{ display: 'grid', gap: '0.5rem' }}>
        {players.map((player, idx) => (
          <div
            key={player.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minInlineSize: 0 }}>
              <span
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  minInlineSize: '1.25rem',
                }}
              >
                #{idx + 1}
              </span>
              <span style={{ fontSize: '1.3rem' }} aria-hidden="true">
                {player.avatar}
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  overflow: 'clip',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {player.name}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
              <button
                type="button"
                className="penalty-player-btn"
                style={{ minBlockSize: '2rem', padding: '0.15rem 0.55rem' }}
                title="เพิ่มยอดโดนลงโทษ"
                onClick={() => incrementPenalty(player.id, 1)}
              >
                <span>{activePunishmentEmoji}</span>
                <span className="penalty-count">{player.penalties}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingInline: '0.4rem' }}
                disabled={idx === 0}
                aria-label={`เลื่อน ${player.name} ขึ้น`}
                onClick={() => movePlayer(idx, -1)}
              >
                <ArrowUp size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingInline: '0.4rem' }}
                disabled={idx === players.length - 1}
                aria-label={`เลื่อน ${player.name} ลง`}
                onClick={() => movePlayer(idx, 1)}
              >
                <ArrowDown size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingInline: '0.4rem', color: '#ff80ab' }}
                disabled={players.length <= 2}
                aria-label={`ลบ ${player.name}`}
                onClick={() => removePlayer(player.id)}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </NativeDialog>
  );
};
