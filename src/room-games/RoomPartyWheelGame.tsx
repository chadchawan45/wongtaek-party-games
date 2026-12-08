import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Plus, RotateCw, Trash2 } from 'lucide-react';
import { DEFAULT_PUNISHMENT_SLICES, WHEEL_COLORS } from '../data/wheelData';
import type { WheelSlice } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { soundEngine } from '../utils/sound';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomPartyWheelGame: React.FC = () => {
  const { room, isHost, sendAction, activePunishmentEmoji, activePunishmentText } = useRoom();

  const [newSliceLabel, setNewSliceLabel] = useState('');
  const [displayRotation, setDisplayRotation] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentRotRef = useRef(0);
  const lastSpinSeqRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const wheel = room?.partyWheel;
  const roomMembers = room?.members;
  const wheelSpinSeq = wheel?.spinSeq;
  const wheelTargetRotation = wheel?.targetRotation;

  const activeSlices = useMemo<WheelSlice[]>(() => {
    if (!wheel) return DEFAULT_PUNISHMENT_SLICES;
    if (wheel.mode === 'punishment') return DEFAULT_PUNISHMENT_SLICES;
    if (wheel.mode === 'players') {
      return (roomMembers ?? []).map((m, idx) => ({
        id: m.id,
        label: `${m.avatar} ${m.name}`,
        color: WHEEL_COLORS[idx % WHEEL_COLORS.length],
      }));
    }
    return wheel.customSlices;
  }, [wheel, roomMembers]);

  const members = roomMembers ?? [];

  // Animate synchronized spin whenever spinSeq increments from the server
  useEffect(() => {
    if (wheelSpinSeq === undefined || wheelTargetRotation === undefined) return;
    if (wheelSpinSeq === lastSpinSeqRef.current) {
      currentRotRef.current = wheelTargetRotation;
      setDisplayRotation(wheelTargetRotation);
      return;
    }

    lastSpinSeqRef.current = wheelSpinSeq;
    const startRot = currentRotRef.current;
    const targetRot = wheelTargetRotation;
    const duration = 4200;
    const startTime = performance.now();
    const sliceAngle = (Math.PI * 2) / Math.max(1, activeSlices.length);
    let lastSliceIdx = -1;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3.6);
      const current = startRot + (targetRot - startRot) * eased;
      currentRotRef.current = current;
      setDisplayRotation(current);

      const normalized = ((Math.PI * 2 - (current % (Math.PI * 2))) + Math.PI * 2) % (Math.PI * 2);
      const idx = Math.floor(normalized / sliceAngle) % Math.max(1, activeSlices.length);
      if (idx !== lastSliceIdx) {
        lastSliceIdx = idx;
        soundEngine.playWheelTick();
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [wheelSpinSeq, wheelTargetRotation, activeSlices.length]);

  // Paint canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || activeSlices.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 640;
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 14;
    const sliceAngle = (Math.PI * 2) / activeSlices.length;

    ctx.clearRect(0, 0, size, size);

    activeSlices.forEach((slice, i) => {
      const startAngle = displayRotation + i * sliceAngle - Math.PI / 2;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#120d21';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0d0816';
      ctx.font = `700 ${activeSlices.length > 10 ? 20 : 25}px "Kanit", "IBM Plex Sans Thai", sans-serif`;
      const text = slice.label.length > 16 ? `${slice.label.slice(0, 15)}…` : slice.label;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.strokeText(text, radius - 28, 0);
      ctx.fillText(text, radius - 28, 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fillStyle = '#161026';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffb703';
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.font = '800 22px "Kanit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPIN', cx, cy);
  }, [activeSlices, displayRotation]);

  if (!room || !wheel) return null;

  const handleAddSlice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSliceLabel.trim()) return;
    sendAction({ type: 'wheel_add_slice', label: newSliceLabel.trim() });
    setNewSliceLabel('');
  };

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
            <h1 className="game-page-title">🎡 วงล้อวัดดวง (หมุนพร้อมกันทุกจอ!)</h1>
            <p className="game-page-sub">
              ใครกดหมุนก็ได้ วงล้อจะหมุนและหยุดช่องเดียวกันทุกเครื่อง • {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>
      </div>

      <div className="pill-group" style={{ marginBlockEnd: '1.15rem' }}>
        <button
          type="button"
          disabled={!isHost || wheel.spinning}
          className={`filter-pill ${wheel.mode === 'punishment' ? 'is-active' : ''}`}
          aria-pressed={wheel.mode === 'punishment'}
          onClick={() => sendAction({ type: 'wheel_set_mode', mode: 'punishment' })}
        >
          🍻 วงล้อบทลงโทษ
        </button>
        <button
          type="button"
          disabled={!isHost || wheel.spinning}
          className={`filter-pill ${wheel.mode === 'players' ? 'is-active' : ''}`}
          aria-pressed={wheel.mode === 'players'}
          onClick={() => sendAction({ type: 'wheel_set_mode', mode: 'players' })}
        >
          👥 วงล้อสุ่มชื่อเพื่อน ({members.length} คน)
        </button>
        <button
          type="button"
          disabled={!isHost || wheel.spinning}
          className={`filter-pill ${wheel.mode === 'custom' ? 'is-active' : ''}`}
          aria-pressed={wheel.mode === 'custom'}
          onClick={() => sendAction({ type: 'wheel_set_mode', mode: 'custom' })}
        >
          ✏️ วงล้อกำหนดเอง ({wheel.customSlices.length} ช่อง)
        </button>
      </div>

      <div className="ohana-layout">
        <div className="surface-card" style={{ textAlign: 'center', display: 'grid', gap: '1rem' }}>
          <div className="wheel-stage">
            <div className="wheel-pointer" aria-hidden="true">
              🔻
            </div>
            <canvas
              ref={canvasRef}
              className="wheel-canvas"
              onClick={() => {
                if (!wheel.spinning && activeSlices.length >= 2) {
                  sendAction({ type: 'wheel_spin' });
                }
              }}
              style={{ cursor: wheel.spinning ? 'wait' : 'pointer' }}
              aria-label="วงล้อวัดดวงของห้อง"
            />
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={wheel.spinning || activeSlices.length < 2}
            onClick={() => sendAction({ type: 'wheel_spin' })}
          >
            <RotateCw size={20} aria-hidden="true" />
            {wheel.spinning ? 'กำลังหมุนลุ้นพร้อมกันทั้งห้อง...' : 'หมุนวงล้อเลย!'}
          </button>
        </div>

        <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
          {wheel.winnerLabel ? (
            <div
              style={{
                padding: '1.2rem',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--accent-amber-soft)',
                border: '2px solid var(--accent-amber)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '0.88rem', color: '#ffd166', fontWeight: 700 }}>
                🎉 ผลลัพธ์รอบนี้คือ...
              </div>
              <h2
                style={{
                  margin: '0.25rem 0 0',
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.6rem, 4vw, 2.2rem)',
                }}
              >
                {wheel.winnerLabel}
              </h2>
            </div>
          ) : (
            <div
              style={{
                padding: '1.1rem',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                textAlign: 'center',
                color: 'var(--text-secondary)',
              }}
            >
              🎡 กดหมุนได้เลย ทุกคนในห้องจะเห็นวงล้อหมุนพร้อมกัน!
            </div>
          )}

          {wheel.mode === 'custom' ? (
            <div style={{ display: 'grid', gap: '0.7rem' }}>
              <form className="field-row" onSubmit={handleAddSlice}>
                <input
                  type="text"
                  className="text-input"
                  placeholder="เพิ่มช่องวงล้อของห้อง..."
                  value={newSliceLabel}
                  onChange={(e) => setNewSliceLabel(e.target.value)}
                  maxLength={28}
                  aria-label="เพิ่มช่องวงล้อใหม่"
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={!newSliceLabel.trim() || wheel.customSlices.length >= 14 || wheel.spinning}
                >
                  <Plus size={15} aria-hidden="true" /> เพิ่ม
                </button>
              </form>
              <div className="scrollable-panel" style={{ display: 'grid', gap: '0.4rem' }}>
                {wheel.customSlices.map((sl) => (
                  <div
                    key={sl.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.45rem 0.7rem',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{sl.label}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: '#ff80ab', paddingInline: '0.4rem' }}
                      disabled={wheel.customSlices.length <= 2 || wheel.spinning}
                      aria-label={`ลบ ${sl.label}`}
                      onClick={() => sendAction({ type: 'wheel_remove_slice', sliceId: sl.id })}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="pill-group">
              {activeSlices.map((s) => (
                <span key={s.id} className="rule-chip">
                  {s.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <RoomPenaltyBar />
    </div>
  );
};
