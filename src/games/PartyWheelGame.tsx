import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, RotateCw, Sparkles, Trash2, Users, Wine } from 'lucide-react';
import { DEFAULT_PUNISHMENT_SLICES, WHEEL_COLORS } from '../data/wheelData';
import type { WheelSlice } from '../types/party';
import { createId } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { WheelPointerSvg } from '../components/PartyGraphics';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface PartyWheelGameProps {
  onBack: () => void;
}

type WheelMode = 'punishment' | 'players' | 'custom';

const CUSTOM_WHEEL_KEY = 'wongtaek_custom_wheel_v1';

function loadCustomSlices(): WheelSlice[] {
  try {
    const raw = localStorage.getItem(CUSTOM_WHEEL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WheelSlice[];
      if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
    }
  } catch {
    // Ignore
  }
  return [
    { id: 'cw-1', label: 'หมดแก้ว 1 ที', color: WHEEL_COLORS[0] },
    { id: 'cw-2', label: 'เล่าความลับ', color: WHEEL_COLORS[1] },
    { id: 'cw-3', label: 'ร้องเพลง 1 ท่อน', color: WHEEL_COLORS[2] },
    { id: 'cw-4', label: 'รอดตัว!', color: WHEEL_COLORS[4] },
  ];
}

export const PartyWheelGame: React.FC<PartyWheelGameProps> = () => {
  const { players } = useParty();

  const [mode, setMode] = useState<WheelMode>('punishment');
  const [customSlices, setCustomSlices] = useState<WheelSlice[]>(() => loadCustomSlices());
  const [newSliceLabel, setNewSliceLabel] = useState('');

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelSlice | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);

  const activeSlices = useMemo<WheelSlice[]>(() => {
    if (mode === 'punishment') return DEFAULT_PUNISHMENT_SLICES;
    if (mode === 'players') {
      return players.map((p, idx) => ({
        id: p.id,
        label: p.name,
        color: WHEEL_COLORS[idx % WHEEL_COLORS.length],
      }));
    }
    return customSlices;
  }, [mode, players, customSlices]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_WHEEL_KEY, JSON.stringify(customSlices));
    } catch {
      // Ignore
    }
  }, [customSlices]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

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
      const startAngle = rotation + i * sliceAngle - Math.PI / 2;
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
  }, [activeSlices, rotation]);

  const handleSpin = () => {
    if (isSpinning || activeSlices.length < 2) return;
    setIsSpinning(true);
    setWinner(null);

    const sliceAngle = (Math.PI * 2) / activeSlices.length;
    const startRot = rotationRef.current;
    const targetRot = startRot + (5 + Math.random() * 3) * Math.PI * 2;
    const duration = 4200;
    const startTime = performance.now();
    let lastSliceIdx = -1;

    const animate = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3.6);
      const current = startRot + (targetRot - startRot) * eased;
      rotationRef.current = current;
      setRotation(current);

      const normalized = ((Math.PI * 2 - (current % (Math.PI * 2))) + Math.PI * 2) % (Math.PI * 2);
      const idx = Math.floor(normalized / sliceAngle) % activeSlices.length;
      if (idx !== lastSliceIdx) {
        lastSliceIdx = idx;
        soundEngine.playWheelTick();
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        setWinner(activeSlices[idx]);
        soundEngine.playSuccess();
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);
  };

  const handleAddSlice = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSliceLabel.trim();
    if (!clean) return;
    soundEngine.playTap();
    setCustomSlices((prev) => [
      ...prev,
      { id: createId('slice'), label: clean, color: WHEEL_COLORS[prev.length % WHEEL_COLORS.length] },
    ]);
    setNewSliceLabel('');
  };

  return (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
      <div className="game-header-left">
        <img
          src="/art/party-wheel.jpg"
          alt=""
          width={36}
          height={36}
          className="game-header-thumb"
        />
        <h1 className="game-page-title">วงล้อวัดดวง</h1>
      </div>

      <div className="pill-scroll">
        <button
          type="button"
          className={`filter-pill ${mode === 'punishment' ? 'is-active' : ''}`}
          aria-pressed={mode === 'punishment'}
          disabled={isSpinning}
          onClick={() => {
            soundEngine.playTap();
            setWinner(null);
            setMode('punishment');
          }}
        >
          <Wine size={14} aria-hidden="true" /> บทลงโทษ
        </button>
        <button
          type="button"
          className={`filter-pill ${mode === 'players' ? 'is-active' : ''}`}
          aria-pressed={mode === 'players'}
          disabled={isSpinning}
          onClick={() => {
            soundEngine.playTap();
            setWinner(null);
            setMode('players');
          }}
        >
          <Users size={14} aria-hidden="true" /> สุ่มเพื่อน ({players.length})
        </button>
        <button
          type="button"
          className={`filter-pill ${mode === 'custom' ? 'is-active' : ''}`}
          aria-pressed={mode === 'custom'}
          disabled={isSpinning}
          onClick={() => {
            soundEngine.playTap();
            setWinner(null);
            setMode('custom');
          }}
        >
          <Pencil size={14} aria-hidden="true" /> กำหนดเอง
        </button>
      </div>

      <div className="surface-card" style={{ display: 'grid', gap: '0.95rem', textAlign: 'center' }}>
        {winner ? (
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
            <span>{winner.label}</span>
          </div>
        ) : null}

        <div className="wheel-stage">
          <div className="wheel-pointer">
            <WheelPointerSvg />
          </div>
          <canvas
            ref={canvasRef}
            className="wheel-canvas"
            onClick={handleSpin}
            style={{ cursor: isSpinning ? 'wait' : 'pointer' }}
            aria-label="วงล้อวัดดวง กดเพื่อหมุน"
          />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={isSpinning || activeSlices.length < 2}
          onClick={handleSpin}
        >
          <RotateCw size={19} aria-hidden="true" />
          {isSpinning ? 'กำลังหมุน...' : 'หมุนวงล้อ!'}
        </button>
      </div>

      {mode === 'custom' ? (
        <div className="surface-card" style={{ display: 'grid', gap: '0.65rem' }}>
          <form className="field-row" onSubmit={handleAddSlice}>
            <input
              type="text"
              className="text-input"
              placeholder="เพิ่มช่องใหม่..."
              value={newSliceLabel}
              onChange={(e) => setNewSliceLabel(e.target.value)}
              maxLength={28}
              aria-label="ชื่อช่องวงล้อใหม่"
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!newSliceLabel.trim() || customSlices.length >= 14}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </form>
          <div className="pill-group">
            {customSlices.map((sl) => (
              <span key={sl.id} className="rule-chip">
                {sl.label}
                <button
                  type="button"
                  disabled={customSlices.length <= 2 || isSpinning}
                  aria-label={`ลบ ${sl.label}`}
                  onClick={() => setCustomSlices((prev) => prev.filter((item) => item.id !== sl.id))}
                  style={{ background: 'transparent', border: 0, color: '#ff80ab', padding: '0 0.1rem' }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <PenaltyQuickBar />
    </div>
  );
};
