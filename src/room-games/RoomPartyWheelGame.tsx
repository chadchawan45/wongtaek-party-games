import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Plus, RotateCw, Sparkles, Trash2, Users, Wine } from 'lucide-react';
import { DEFAULT_PUNISHMENT_SLICES, WHEEL_COLORS } from '../data/wheelData';
import type { WheelSlice } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { WheelPointerSvg } from '../components/PartyGraphics';
import { soundEngine } from '../utils/sound';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomPartyWheelGame: React.FC = () => {
  const { room, isHost, sendAction } = useRoom();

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
        label: m.name,
        color: WHEEL_COLORS[idx % WHEEL_COLORS.length],
      }));
    }
    return wheel.customSlices;
  }, [wheel, roomMembers]);

  const members = roomMembers ?? [];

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
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.strokeText(text, radius - 28, 0);
      ctx.fillText(text, radius - 28, 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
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
            src="/art/party-wheel.jpg"
            alt=""
            width={34}
            height={34}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">วงล้อวัดดวง</h1>
        </div>
      </div>

      <div className="pill-scroll">
        <button
          type="button"
          disabled={!isHost || wheel.spinning}
          className={`filter-pill ${wheel.mode === 'punishment' ? 'is-active' : ''}`}
          aria-pressed={wheel.mode === 'punishment'}
          onClick={() => sendAction({ type: 'wheel_set_mode', mode: 'punishment' })}
        >
          <Wine size={14} aria-hidden="true" /> บทลงโทษ
        </button>
        <button
          type="button"
          disabled={!isHost || wheel.spinning}
          className={`filter-pill ${wheel.mode === 'players' ? 'is-active' : ''}`}
          aria-pressed={wheel.mode === 'players'}
          onClick={() => sendAction({ type: 'wheel_set_mode', mode: 'players' })}
        >
          <Users size={14} aria-hidden="true" /> สุ่มเพื่อน ({members.length})
        </button>
        <button
          type="button"
          disabled={!isHost || wheel.spinning}
          className={`filter-pill ${wheel.mode === 'custom' ? 'is-active' : ''}`}
          aria-pressed={wheel.mode === 'custom'}
          onClick={() => sendAction({ type: 'wheel_set_mode', mode: 'custom' })}
        >
          <Pencil size={14} aria-hidden="true" /> กำหนดเอง
        </button>
      </div>

      <div className="surface-card" style={{ textAlign: 'center', display: 'grid', gap: '0.95rem' }}>
        {wheel.winnerLabel ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-amber-soft)',
              border: '1px solid var(--accent-amber)',
              fontFamily: 'var(--font-display)',
              fontSize: '1.38rem',
              fontWeight: 800,
            }}
          >
            <Sparkles size={20} color="#ffd166" aria-hidden="true" />
            <span>{wheel.winnerLabel}</span>
          </div>
        ) : null}

        <div className="wheel-stage">
          <div className="wheel-pointer">
            <WheelPointerSvg />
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
          className="btn btn-primary btn-lg btn-block"
          disabled={wheel.spinning || activeSlices.length < 2}
          onClick={() => sendAction({ type: 'wheel_spin' })}
        >
          <RotateCw size={19} aria-hidden="true" />
          {wheel.spinning ? 'กำลังหมุน...' : 'หมุนวงล้อ!'}
        </button>
      </div>

      {wheel.mode === 'custom' ? (
        <div className="surface-card" style={{ display: 'grid', gap: '0.65rem' }}>
          <form className="field-row" onSubmit={handleAddSlice}>
            <input
              type="text"
              className="text-input"
              placeholder="เพิ่มช่องวงล้อ..."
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
              <Plus size={16} aria-hidden="true" />
            </button>
          </form>
          <div className="pill-group">
            {wheel.customSlices.map((sl) => (
              <span key={sl.id} className="rule-chip">
                {sl.label}
                <button
                  type="button"
                  disabled={wheel.customSlices.length <= 2 || wheel.spinning}
                  aria-label={`ลบ ${sl.label}`}
                  onClick={() => sendAction({ type: 'wheel_remove_slice', sliceId: sl.id })}
                  style={{ background: 'transparent', border: 0, color: '#ff80ab', padding: '0 0.1rem' }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <RoomPenaltyBar />
    </div>
  );
};
