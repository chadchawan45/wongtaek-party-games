import React, { useId, useState } from 'react';
import { AlertCircle, Crown, DoorOpen, Loader2, Smartphone } from 'lucide-react';
import { PLAYER_AVATARS } from '../context/PartyContext';
import { getAvatarLabel } from '../data/avatarCatalog';
import { useRoom } from '../context/RoomContext';
import { PlayerAvatar } from './PartyGraphics';
import { soundEngine } from '../utils/sound';

interface RoomGateProps {
  initialRoomCode?: string;
  onBack: () => void;
}

export const RoomGate: React.FC<RoomGateProps> = ({ initialRoomCode = '' }) => {
  const { status, errorMessage, clearError, createRoom, joinRoom } = useRoom();

  const [tab, setTab] = useState<'join' | 'create'>(initialRoomCode ? 'join' : 'join');
  const [roomCode, setRoomCode] = useState(initialRoomCode.replace(/\D/g, '').slice(0, 4));
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(PLAYER_AVATARS[0]);

  const codeId = useId();
  const codeHintId = useId();
  const nameId = useId();
  const isBusy = status === 'connecting';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!name.trim()) return;
    soundEngine.playTap();
    if (tab === 'join') {
      if (!/^[0-9]{4}$/.test(roomCode)) return;
      joinRoom(roomCode, name, avatar);
    } else {
      createRoom(name, avatar);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '0.9rem' }}>
      <div className="game-header-left">
        <img
          src="/art/multi-room.jpg"
          alt=""
          width={42}
          height={42}
          className="game-header-thumb"
        />
        <div>
          <h1 className="game-page-title">ห้องเล่นหลายเครื่อง</h1>
          <p className="game-page-sub">ใส่เลขห้อง 4 หลัก หรือสร้างห้องให้เพื่อนเข้าพร้อมกัน</p>
        </div>
      </div>

      <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.4rem',
            padding: '0.3rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface)',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${tab === 'join' ? 'btn-primary' : 'btn-ghost'}`}
            aria-pressed={tab === 'join'}
            onClick={() => {
              soundEngine.playTap();
              clearError();
              setTab('join');
            }}
          >
            <DoorOpen size={16} aria-hidden="true" />
            เข้าห้อง
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'create' ? 'btn-primary' : 'btn-ghost'}`}
            aria-pressed={tab === 'create'}
            onClick={() => {
              soundEngine.playTap();
              clearError();
              setTab('create');
            }}
          >
            <Crown size={16} aria-hidden="true" />
            สร้างห้อง
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rule-chip rule-chip-danger"
            style={{
              whiteSpace: 'normal',
              borderRadius: 'var(--radius-sm)',
              padding: '0.6rem 0.85rem',
            }}
          >
            <AlertCircle size={16} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.95rem' }}>
          {tab === 'join' ? (
            <div className="validated-field">
              <label htmlFor={codeId} style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                เลขห้อง 4 หลัก
              </label>
              <span id={codeHintId} className="field-hint">
                ใส่เลข 4 หลักที่ได้จากหัวห้อง
              </span>
              <input
                id={codeId}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{4}"
                maxLength={4}
                required
                placeholder="0000"
                className="text-input room-code-input"
                aria-describedby={codeHintId}
                value={roomCode}
                onChange={(e) => {
                  clearError();
                  setRoomCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
              />
              <div className="field-error-msg">
                <AlertCircle size={14} aria-hidden="true" />
                <span>กรุณากรอกเลขห้องให้ครบ 4 หลัก</span>
              </div>
            </div>
          ) : null}

          <div className="validated-field">
            <label htmlFor={nameId} style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              ชื่อเล่นของคุณ
            </label>
            <input
              id={nameId}
              type="text"
              required
              minLength={1}
              maxLength={24}
              placeholder="เช่น ต้น, มุก, บอส..."
              className="text-input"
              value={name}
              onChange={(e) => {
                clearError();
                setName(e.target.value);
              }}
            />
            <div className="field-error-msg">
              <AlertCircle size={14} aria-hidden="true" />
              <span>กรุณาพิมพ์ชื่อเล่น</span>
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontWeight: 600,
                fontSize: '0.86rem',
                color: 'var(--text-secondary)',
                marginBlockEnd: '0.45rem',
              }}
            >
              <span>ตัวละครสัตว์ประจำตัว:</span>
              <PlayerAvatar avatar={avatar} size={26} />
              <strong style={{ color: '#ffd166' }}>{getAvatarLabel(avatar)}</strong>
            </div>
            <div className="avatar-picker-grid" role="group" aria-label="เลือกตัวละครสัตว์">
              {PLAYER_AVATARS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`avatar-pick-btn ${avatar === id ? 'is-active' : ''}`}
                  aria-pressed={avatar === id}
                  aria-label={`เลือก${getAvatarLabel(id)}`}
                  title={getAvatarLabel(id)}
                  onClick={() => {
                    soundEngine.playTap();
                    setAvatar(id);
                  }}
                >
                  <PlayerAvatar avatar={id} size={38} />
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className={`btn btn-lg btn-block ${tab === 'join' ? 'btn-cyan' : 'btn-primary'}`}
            disabled={isBusy}
          >
            {isBusy ? (
              <>
                <Loader2 size={18} aria-hidden="true" /> กำลังเชื่อมต่อ...
              </>
            ) : tab === 'join' ? (
              <>
                <Smartphone size={18} aria-hidden="true" />
                เข้าห้อง {roomCode.length === 4 ? `#${roomCode}` : ''}
              </>
            ) : (
              <>
                <Crown size={18} aria-hidden="true" />
                สร้างห้องรับเลข 4 หลัก
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
