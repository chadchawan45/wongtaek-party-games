import React, { useId, useState } from 'react';
import { ArrowLeft, Crown, DoorOpen, Loader2, Smartphone } from 'lucide-react';
import { PLAYER_AVATARS } from '../context/PartyContext';
import { useRoom } from '../context/RoomContext';
import { soundEngine } from '../utils/sound';

interface RoomGateProps {
  initialRoomCode?: string;
  onBack: () => void;
}

export const RoomGate: React.FC<RoomGateProps> = ({ initialRoomCode = '', onBack }) => {
  const { status, errorMessage, clearError, createRoom, joinRoom } = useRoom();

  const [tab, setTab] = useState<'join' | 'create'>(initialRoomCode ? 'join' : 'join');
  const [roomCode, setRoomCode] = useState(initialRoomCode.replace(/\D/g, '').slice(0, 4));
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(PLAYER_AVATARS[0]);

  const codeId = useId();
  const codeHintId = useId();
  const nameId = useId();

  const isBusy = status === 'connecting';

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!/^[0-9]{4}$/.test(roomCode) || !name.trim()) return;
    soundEngine.playTap();
    joinRoom(roomCode, name, avatar);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!name.trim()) return;
    soundEngine.playTap();
    createRoom(name, avatar);
  };

  return (
    <div style={{ maxInlineSize: '600px', marginInline: 'auto' }}>
      <div className="game-header-bar">
        <div className="game-header-left">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              onBack();
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            กลับโหมดเครื่องเดียว
          </button>
          <div>
            <h1 className="game-page-title">🌐 ห้องเล่นหลายคน (มือถือใครมือถือมัน)</h1>
            <p className="game-page-sub">
              สร้างห้องรับเลข 4 หลัก หรือใส่เลขห้องเพื่อเชื่อมวงเล่นด้วยกันแบบเรียลไทม์!
            </p>
          </div>
        </div>
      </div>

      {/* Feature Highlights */}
      <div className="active-rules-strip" style={{ marginBlockEnd: '1.1rem' }}>
        <span className="rule-chip rule-chip-cyan">🕵️ สปายฟอลดูบทบาทลับบนจอมือถือตัวเอง</span>
        <span className="rule-chip rule-chip-amber">🃏 ไพ่โอฮาน่าจั่วตามคิวซิงก์ทุกจอ</span>
        <span className="rule-chip rule-chip-danger">💣 โยนระเบิดข้ามมือถือจริง!</span>
      </div>

      <div className="surface-card" style={{ display: 'grid', gap: '1.15rem' }}>
        {/* Mode Switch Tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.5rem',
            padding: '0.35rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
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
            <DoorOpen size={17} aria-hidden="true" />
            ใส่เลขเข้าห้อง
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
            <Crown size={17} aria-hidden="true" />
            สร้างห้องใหม่ (หัวห้อง)
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rule-chip rule-chip-danger"
            style={{ padding: '0.7rem 1rem', borderRadius: 'var(--radius-md)' }}
          >
            <span aria-hidden="true">❌</span>
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form
          onSubmit={tab === 'join' ? handleJoinSubmit : handleCreateSubmit}
          style={{ display: 'grid', gap: '1rem' }}
        >
          {/* 4-Digit Room Code (Join Tab only) */}
          {tab === 'join' ? (
            <div className="validated-field">
              <label
                htmlFor={codeId}
                style={{ display: 'block', fontWeight: 700, marginBlockEnd: '0.2rem' }}
              >
                เลขห้อง 4 หลัก
              </label>
              <span id={codeHintId} className="field-hint">
                ใส่ตัวเลข 4 หลักที่ได้จากหัวห้อง เช่น 4829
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
                <span role="img" aria-label="ผิดพลาด">
                  ❌
                </span>{' '}
                กรุณากรอกเลขห้องเป็นตัวเลขครบ 4 หลัก
              </div>
            </div>
          ) : null}

          {/* Player Nickname */}
          <div className="validated-field">
            <label
              htmlFor={nameId}
              style={{ display: 'block', fontWeight: 700, marginBlockEnd: '0.2rem' }}
            >
              ชื่อเล่นของคุณ
            </label>
            <span className="field-hint">ชื่อนี้จะโชว์บนมือถือเพื่อนทุกคนในห้อง</span>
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
              <span role="img" aria-label="ผิดพลาด">
                ❌
              </span>{' '}
              กรุณาพิมพ์ชื่อเล่นของคุณก่อนเข้าห้อง
            </div>
          </div>

          {/* Avatar Picker */}
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBlockEnd: '0.45rem' }}>
              เลือกไอคอนประจำตัว:
            </div>
            <div className="pill-group" role="group" aria-label="เลือกไอคอนผู้เล่น">
              {PLAYER_AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`filter-pill ${avatar === emoji ? 'is-active' : ''}`}
                  aria-pressed={avatar === emoji}
                  style={{ minBlockSize: '2.2rem', paddingInline: '0.6rem' }}
                  onClick={() => {
                    soundEngine.playTap();
                    setAvatar(emoji);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className={`btn btn-lg ${tab === 'join' ? 'btn-cyan' : 'btn-primary'}`}
            disabled={isBusy}
          >
            {isBusy ? (
              <>
                <Loader2 size={20} aria-hidden="true" /> กำลังเชื่อมต่อห้อง...
              </>
            ) : tab === 'join' ? (
              <>
                <Smartphone size={20} aria-hidden="true" />
                เข้าร่วมห้อง {roomCode.length === 4 ? `#${roomCode}` : ''} เลย!
              </>
            ) : (
              <>
                <Crown size={20} aria-hidden="true" />
                สร้างห้องและรับเลขห้อง 4 หลัก!
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
