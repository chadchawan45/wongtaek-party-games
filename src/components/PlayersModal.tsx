import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Crown, Lock, Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { PLAYER_AVATARS, useParty } from '../context/PartyContext';
import { getAvatarLabel } from '../data/avatarCatalog';
import { useVip } from '../context/VipContext';
import { PlayerAvatar, PunishmentIcon } from './PartyGraphics';
import { NativeDialog } from './NativeDialog';
import { soundEngine } from '../utils/sound';

interface PlayersModalProps {
  open: boolean;
  onClose: () => void;
}

export const PlayersModal: React.FC<PlayersModalProps> = ({ open, onClose }) => {
  const {
    players,
    punishment,
    addPlayer,
    removePlayer,
    movePlayer,
    incrementPenalty,
    resetPenalties,
  } = useParty();

  const { isVip, siteConfig, openVipModal } = useVip();
  const freeMax = siteConfig.freeMaxPlayers;
  const vipMax = siteConfig.vipMaxPlayers;
  const maxPlayers = isVip ? vipMax : freeMax;
  const reachedFreeLimit = !isVip && players.length >= freeMax;
  const reachedMaxLimit = players.length >= maxPlayers;

  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(PLAYER_AVATARS[0]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (reachedFreeLimit) {
      soundEngine.playTap();
      onClose();
      openVipModal(
        `โหมดฟรีเพิ่มสมาชิกได้สูงสุด ${freeMax} คน — ปลดล็อก VIP เพื่อเพิ่มเพื่อนได้สูงสุด ${vipMax} คน!`
      );
      return;
    }
    if (reachedMaxLimit || !name.trim()) return;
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
      title={`สมาชิกในวง (${players.length}/${maxPlayers} คน)`}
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
            <RotateCcw size={15} aria-hidden="true" />
            รีเซ็ตยอด
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            เสร็จสิ้น
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
        เรียงลำดับตามที่นั่งรอบวงได้เลย เกมไพ่วงแตกจะรู้ทันทีว่าใครนั่ง <strong>ซ้าย (ไพ่ 4)</strong> และ{' '}
        <strong>ขวา (ไพ่ 6)</strong>
      </p>

      {topVictim && topVictim.penalties > 0 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            padding: '0.65rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-amber-soft)',
            border: '1px solid rgba(255, 183, 3, 0.45)',
            marginBlockEnd: '0.9rem',
            fontSize: '0.88rem',
          }}
        >
          <Trophy size={18} color="#ffb703" aria-hidden="true" />
          <span className="inline-player-tag">
            <strong>แชมป์คืนนี้:</strong>
            <PlayerAvatar avatar={topVictim.avatar} size={22} />
            <span>
              {topVictim.name} ({topVictim.penalties} ครั้ง)
            </span>
          </span>
        </div>
      ) : null}

      {reachedFreeLimit ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            padding: '0.65rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-amber-soft)',
            border: '1px solid rgba(255, 183, 3, 0.45)',
            marginBlockEnd: '0.9rem',
            fontSize: '0.84rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Lock size={14} color="#ffd166" aria-hidden="true" />
            <span>โหมดฟรีสูงสุด {freeMax} คน</span>
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              onClose();
              openVipModal(
                `ปลดล็อก VIP เพื่อเพิ่มสมาชิกในวงได้สูงสุด ${vipMax} คน และเพิ่มโควตาคำถามเป็น ${siteConfig.vipQuestionLimit} ข้อ!`
              );
            }}
          >
            <Crown size={14} aria-hidden="true" /> เพิ่มเป็น {vipMax} คน
          </button>
        </div>
      ) : null}

      <form onSubmit={handleAdd} style={{ marginBlockEnd: '0.9rem', display: 'grid', gap: '0.6rem' }}>
        <div className="field-row">
          <input
            type="text"
            className="text-input"
            placeholder={
              reachedFreeLimit
                ? `ครบ ${freeMax} คนแล้ว (กดปุ่มเพื่อปลดล็อก VIP)`
                : 'พิมพ์ชื่อเพื่อน เช่น นัท, ฟ้า, ปอนด์...'
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            aria-label="ชื่อผู้เล่นใหม่"
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!reachedFreeLimit && (!name.trim() || reachedMaxLimit)}
          >
            {reachedFreeLimit ? (
              <>
                <Crown size={16} aria-hidden="true" />
                VIP
              </>
            ) : (
              <>
                <Plus size={18} aria-hidden="true" />
                เพิ่ม
              </>
            )}
          </button>
        </div>

        <div className="avatar-picker-grid" role="group" aria-label="เลือกตัวละครสัตว์ผู้เล่น">
          {PLAYER_AVATARS.map((id) => (
            <button
              key={id}
              type="button"
              className={`avatar-pick-btn ${selectedAvatar === id ? 'is-active' : ''}`}
              aria-pressed={selectedAvatar === id}
              aria-label={`เลือก${getAvatarLabel(id)}`}
              title={getAvatarLabel(id)}
              onClick={() => setSelectedAvatar(id)}
            >
              <PlayerAvatar avatar={id} size={34} />
            </button>
          ))}
        </div>
      </form>

      <div className="scrollable-panel" style={{ display: 'grid', gap: '0.45rem' }}>
        {players.map((player, idx) => (
          <div
            key={player.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
              padding: '0.5rem 0.7rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minInlineSize: 0 }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', minInlineSize: '1.2rem' }}>
                #{idx + 1}
              </span>
              <PlayerAvatar avatar={player.avatar} size={28} />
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
              <button
                type="button"
                className="penalty-player-btn"
                style={{ minBlockSize: '2rem', padding: '0.15rem 0.5rem' }}
                title="เพิ่มยอดโดนลงโทษ"
                onClick={() => incrementPenalty(player.id, 1)}
              >
                <PunishmentIcon preset={punishment.preset} size={14} />
                <span className="penalty-count">{player.penalties}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingInline: '0.35rem' }}
                disabled={idx === 0}
                aria-label={`เลื่อน ${player.name} ขึ้น`}
                onClick={() => movePlayer(idx, -1)}
              >
                <ArrowUp size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingInline: '0.35rem' }}
                disabled={idx === players.length - 1}
                aria-label={`เลื่อน ${player.name} ลง`}
                onClick={() => movePlayer(idx, 1)}
              >
                <ArrowDown size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingInline: '0.35rem', color: '#ff80ab' }}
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
