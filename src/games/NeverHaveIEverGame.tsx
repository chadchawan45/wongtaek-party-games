import React, { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Plus, Shuffle } from 'lucide-react';
import { DEFAULT_NEVER_PROMPTS, NEVER_CATEGORIES } from '../data/neverHaveIEverData';
import type { NeverCategory, NeverPrompt } from '../types/party';
import { createId, shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { NativeDialog } from '../components/NativeDialog';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface NeverHaveIEverGameProps {
  onBack: () => void;
}

const CUSTOM_NEVER_KEY = 'wongtaek_custom_never_v1';

function loadCustomNever(): NeverPrompt[] {
  try {
    const raw = localStorage.getItem(CUSTOM_NEVER_KEY);
    if (raw) return JSON.parse(raw) as NeverPrompt[];
  } catch {
    // Ignore storage error
  }
  return [];
}

export const NeverHaveIEverGame: React.FC<NeverHaveIEverGameProps> = ({ onBack }) => {
  const { activePunishmentEmoji, activePunishmentText } = useParty();

  const [category, setCategory] = useState<NeverCategory>('all');
  const [customPrompts, setCustomPrompts] = useState<NeverPrompt[]>(() => loadCustomNever());
  const [deck, setDeck] = useState<NeverPrompt[]>(() =>
    shuffleArray([...loadCustomNever(), ...DEFAULT_NEVER_PROMPTS])
  );
  const [cardIndex, setCardIndex] = useState(0);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState<Exclude<NeverCategory, 'all'>>('drinking');

  const allPrompts = useMemo(
    () => [...customPrompts, ...DEFAULT_NEVER_PROMPTS],
    [customPrompts]
  );

  const handleChangeCategory = (nextCat: NeverCategory) => {
    soundEngine.playTap();
    setCategory(nextCat);
    const filtered =
      nextCat === 'all' ? allPrompts : allPrompts.filter((p) => p.category === nextCat);
    setDeck(shuffleArray(filtered));
    setCardIndex(0);
  };

  const handleNext = () => {
    soundEngine.playCardFlip();
    if (cardIndex + 1 < deck.length) {
      setCardIndex((i) => i + 1);
    } else {
      const filtered =
        category === 'all' ? allPrompts : allPrompts.filter((p) => p.category === category);
      setDeck(shuffleArray(filtered));
      setCardIndex(0);
    }
  };

  const handleShuffle = () => {
    soundEngine.playShuffle();
    const filtered =
      category === 'all' ? allPrompts : allPrompts.filter((p) => p.category === category);
    setDeck(shuffleArray(filtered));
    setCardIndex(0);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;
    const formatted = clean.startsWith('ฉันไม่เคย') ? clean : `ฉันไม่เคย... ${clean}`;
    const item: NeverPrompt = {
      id: createId('nh'),
      category: newCat,
      text: formatted,
      isCustom: true,
    };
    const nextCustom = [item, ...customPrompts];
    setCustomPrompts(nextCustom);
    try {
      localStorage.setItem(CUSTOM_NEVER_KEY, JSON.stringify(nextCustom));
    } catch {
      // Ignore storage error
    }
    setDeck((prev) => [item, ...prev]);
    setCardIndex(0);
    soundEngine.playSuccess();
    setNewText('');
    setAddModalOpen(false);
  };

  const activeCard = deck[cardIndex];
  const catMeta = NEVER_CATEGORIES.find((c) => c.id === activeCard?.category);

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
            <h1 className="game-page-title">🙊 ไม่เคย...เลย (Never Have I Ever)</h1>
            <p className="game-page-sub">
              ใครที่ "เคยทำ" ตามประโยคบนจอ ต้องรับบทลงโทษ ({activePunishmentEmoji}{' '}
              {activePunishmentText})!
            </p>
          </div>
        </div>

        <div className="nav-controls">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setAddModalOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            เพิ่มประโยคเอง
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleShuffle}>
            <Shuffle size={16} aria-hidden="true" />
            สับกองใหม่
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="pill-group" style={{ marginBlockEnd: '1.25rem' }}>
        {NEVER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-pill ${category === cat.id ? 'is-active' : ''}`}
            aria-pressed={category === cat.id}
            onClick={() => handleChangeCategory(cat.id)}
          >
            <span>{cat.emoji}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Showcase Card */}
      <div className="prompt-showcase" style={{ borderColor: 'rgba(168, 85, 247, 0.55)' }}>
        <div className="pill-group" style={{ justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-violet">
            {catMeta?.emoji} {catMeta?.label ?? 'สุ่ม'}
          </span>
          <span className="rule-chip">
            ใบที่ {Math.min(cardIndex + 1, deck.length)} / {deck.length}
          </span>
          {activeCard?.isCustom ? (
            <span className="rule-chip rule-chip-amber">✨ ประโยคของวง</span>
          ) : null}
        </div>

        <p className="prompt-text">{activeCard?.text ?? 'พร้อมเริ่ม!'}</p>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          🙋‍♂️ ใครที่ <strong>เคยทำมาแล้ว</strong> ยกมือสารภาพแล้วรับ {activePunishmentEmoji}{' '}
          {activePunishmentText} ไปเลย!
        </p>

        <button type="button" className="btn btn-primary btn-lg" onClick={handleNext}>
          เปิดประโยคถัดไป
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <PenaltyQuickBar promptLabel="ใครเคยทำข้อนี้บ้าง? แตะชื่อคนที่โดน (+1)" />

      {/* Add Custom Modal */}
      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="✨ เพิ่มประโยค 'ฉันไม่เคย...' ของแก๊งคุณ"
      >
        <form onSubmit={handleAddCustom} style={{ display: 'grid', gap: '0.85rem' }}>
          <div>
            <div style={{ fontSize: '0.86rem', marginBlockEnd: '0.35rem', fontWeight: 600 }}>
              หมวดหมู่:
            </div>
            <div className="pill-group">
              {NEVER_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`filter-pill ${newCat === cat.id ? 'is-active' : ''}`}
                  aria-pressed={newCat === cat.id}
                  onClick={() => setNewCat(cat.id as Exclude<NeverCategory, 'all'>)}
                >
                  {cat.emoji} {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-never-input"
              style={{ display: 'block', fontSize: '0.86rem', marginBlockEnd: '0.35rem', fontWeight: 600 }}
            >
              ฉันไม่เคย...
            </label>
            <textarea
              id="custom-never-input"
              className="text-area"
              rows={3}
              placeholder="พิมพ์ต่อท้ายได้เลย เช่น แอบยืมเสื้อเพื่อนแล้วไม่คืน..."
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAddModalOpen(false)}
            >
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!newText.trim()}>
              เพิ่มลงกองเลย!
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};
