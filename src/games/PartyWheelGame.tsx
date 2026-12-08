import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Plus, RotateCw, Trash2 } from 'lucide-react';
import { DEFAULT_PUNISHMENT_SLICES, WHEEL_COLORS } from '../data/wheelData';
import type { WheelSlice } from '../types/party';
import { createId } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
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
    // Ignore storage error
  }
  return [
    { id: 'cw-1', label: 'หมดแก้ว 1 ที', color: WHEEL_COLORS[0] },
    { id: 'cw-2', label: 'เล่าความลับ', color: WHEEL_COLORS[1] },
    { id: 'cw-3', label: 'ร้องเพลง 1 ท่อน', color: WHEEL_COLORS[2] },
    { id: 'cw-4', label: 'รอดตัว!', color: WHEEL_COLORS[4] },
  ];
}

export const PartyWheelGame: React.FC<PartyWheelGameProps> = ({ onBack }) => {
  const { players, activePunishmentEmoji, activePunishmentText } = useParty();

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
        label: `${p.avatar} ${p.name}`,
        color: WHEEL_COLORS[idx % WHEEL_COLORS.length],
      }));
    }
    return customSlices;
  }, [mode, players, customSlices]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_WHEEL_KEY, JSON.stringify(customSlices));
    } catch {
      // Ignore storage error
    }
  }, [customSlices]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  // Draw crisp HiDPI wheel whenever slices or rotation update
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

      // Slice fill
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();

      // Crisp separator line
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#120d21';
      ctx.stroke();

      // Label text
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0d0816';
      ctx.font = `700 ${activeSlices.length > 10 ? 20 : 25}px "Kanit", "IBM Plex Sans Thai", sans-serif`;

      const text = slice.label.length > 16 ? `${slice.label.slice(0, 15)}…` : slice.label;
      // Subtle white outline for contrast on darker hues
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.strokeText(text, radius - 28, 0);
      ctx.fillText(text, radius - 28, 0);
      ctx.restore();
    });

    // Center hub cap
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
  }, [activeSlices, rotation]);

  const handleSpin = () => {
    if (isSpinning || activeSlices.length < 2) return;
    setIsSpinning(true);
    setWinner(null);

    const sliceAngle = (Math.PI * 2) / activeSlices.length;
    const startRot = rotationRef.current;
    // Spin 5 to 8 full turns + random offset
    const extraSpins = (5 + Math.random() * 3) * Math.PI * 2;
    const targetRot = startRot + extraSpins;
    const duration = 4200;
    const startTime = performance.now();
    let lastSliceIdx = -1;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out deceleration
      const eased = 1 - Math.pow(1 - t, 3.6);
      const current = startRot + (targetRot - startRot) * eased;

      rotationRef.current = current;
      setRotation(current);

      const normalized = ((Math.PI * 2 - (current % (Math.PI * 2))) + Math.PI * 2) % (Math.PI * 2);
      const currentSliceIdx = Math.floor(normalized / sliceAngle) % activeSlices.length;
      if (currentSliceIdx !== lastSliceIdx) {
        lastSliceIdx = currentSliceIdx;
        soundEngine.playWheelTick();
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        const finalSlice = activeSlices[currentSliceIdx];
        setWinner(finalSlice);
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
      {
        id: createId('slice'),
        label: clean,
        color: WHEEL_COLORS[prev.length % WHEEL_COLORS.length],
      },
    ]);
    setNewSliceLabel('');
  };

  return (
    <div>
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
            หน้าหลัก
          </button>
          <div>
            <h1 className="game-page-title">🎡 วงล้อวัดดวง (Party Wheel)</h1>
            <p className="game-page-sub">
              หมุนเสี่ยงทายบทลงโทษ หมุนหาคนโดน หรือพิมพ์ช่องเองได้ตามใจ • {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="pill-group" style={{ marginBlockEnd: '1.25rem' }}>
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
          🍻 วงล้อบทลงโทษ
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
          👥 วงล้อสุ่มชื่อเพื่อน ({players.length} คน)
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
          ✏️ วงล้อกำหนดเอง ({customSlices.length} ช่อง)
        </button>
      </div>

      <div className="ohana-layout">
        {/* Wheel Column */}
        <div className="surface-card" style={{ textAlign: 'center', display: 'grid', gap: '1.1rem' }}>
          <div className="wheel-stage">
            <div className="wheel-pointer" aria-hidden="true">
              🔻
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
            className="btn btn-primary btn-lg"
            disabled={isSpinning || activeSlices.length < 2}
            onClick={handleSpin}
          >
            <RotateCw size={20} aria-hidden="true" />
            {isSpinning ? 'กำลังหมุนลุ้นดวง...' : 'หมุนวงล้อเลย!'}
          </button>
        </div>

        {/* Result & Customizer Column */}
        <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
          {winner ? (
            <div
              style={{
                padding: '1.25rem',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--accent-amber-soft)',
                border: '2px solid var(--accent-amber)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '0.88rem', color: '#ffd166', fontWeight: 700 }}>
                🎉 ผลลัพธ์ที่ออกคือ...
              </div>
              <h2
                style={{
                  margin: '0.25rem 0 0',
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.6rem, 4vw, 2.25rem)',
                  color: 'var(--text-primary)',
                }}
              >
                {winner.label}
              </h2>
            </div>
          ) : (
            <div
              style={{
                padding: '1.25rem',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '2rem', marginBlockEnd: '0.3rem' }} aria-hidden="true">
                🎡
              </div>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                แตะที่วงล้อหรือกดปุ่ม <strong>"หมุนวงล้อเลย!"</strong> เพื่อเสี่ยงดวง
              </p>
            </div>
          )}

          {mode === 'custom' ? (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.08rem' }}>
                ✏️ แก้ไขช่องบนวงล้อของคุณ
              </h3>
              <form className="field-row" onSubmit={handleAddSlice}>
                <input
                  type="text"
                  className="text-input"
                  placeholder="เพิ่มช่องใหม่ เช่น กินวาซาบิ / ร้องเพลง..."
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
                  เพิ่ม
                </button>
              </form>

              <div className="scrollable-panel" style={{ display: 'grid', gap: '0.4rem' }}>
                {customSlices.map((sl) => (
                  <div
                    key={sl.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.45rem 0.7rem',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <span
                        style={{
                          inlineSize: '0.9rem',
                          blockSize: '0.9rem',
                          borderRadius: '50%',
                          background: sl.color,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontWeight: 600 }}>{sl.label}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: '#ff80ab', paddingInline: '0.4rem' }}
                      disabled={customSlices.length <= 2 || isSpinning}
                      aria-label={`ลบช่อง ${sl.label}`}
                      onClick={() =>
                        setCustomSlices((prev) => prev.filter((item) => item.id !== sl.id))
                      }
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <h3 style={{ margin: '0 0 0.5rem', fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
                📋 รายการในวงล้อตอนนี้ ({activeSlices.length} ช่อง)
              </h3>
              <div className="pill-group">
                {activeSlices.map((s) => (
                  <span key={s.id} className="rule-chip">
                    <span
                      style={{
                        inlineSize: '0.65rem',
                        blockSize: '0.65rem',
                        borderRadius: '50%',
                        background: s.color,
                      }}
                    />
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <PenaltyQuickBar />
    </div>
  );
};
