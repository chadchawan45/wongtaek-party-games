import React, { useMemo, useState } from 'react';
import { ChevronRight, Lock, Plus, Shuffle } from 'lucide-react';
import { DEFAULT_NEVER_PROMPTS, NEVER_CATEGORIES } from '../data/neverHaveIEverData';
import type { NeverCategory, NeverPrompt } from '../types/party';
import { createId, shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useVip } from '../context/VipContext';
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
    // Ignore
  }
  return [];
}

export const NeverHaveIEverGame: React.FC<NeverHaveIEverGameProps> = () => {
  const { isVip, openVipModal } = useVip();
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
    if (nextCat === 'spicy' && !isVip) {
      soundEngine.playTap();
      openVipModal('ปลดล็อกหมวดแซ่บ 18+ ด้วยแพ็ก VIP วงแตก!');
      return;
    }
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
      // Ignore
    }
    setDeck((prev) => [item, ...prev]);
    setCardIndex(0);
    soundEngine.playSuccess();
    setNewText('');
    setAddModalOpen(false);
  };

  const activeCard = deck[cardIndex];

  return (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <img
            src="/art/never-ever.jpg"
            alt=""
            width={36}
            height={36}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ไม่เคย...เลย</h1>
        </div>
        <div className="nav-controls">
          <button
            type="button"
            className="nav-pill icon-only"
            aria-label="เพิ่มประโยคเอง"
            onClick={() => {
              soundEngine.playTap();
              setAddModalOpen(true);
            }}
          >
            <Plus size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="nav-pill icon-only"
            aria-label="สับกองใหม่"
            onClick={() => handleChangeCategory(category)}
          >
            <Shuffle size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="pill-scroll">
        {NEVER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-pill ${category === cat.id ? 'is-active' : ''}`}
            aria-pressed={category === cat.id}
            onClick={() => handleChangeCategory(cat.id)}
          >
            {cat.label}
            {cat.id === 'spicy' && !isVip ? <Lock size={12} aria-label="สำหรับ VIP" /> : null}
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(168, 85, 247, 0.45)' }}>
        <span className="rule-chip">
          {Math.min(cardIndex + 1, deck.length)} / {deck.length}
        </span>

        <p className="prompt-text">{activeCard?.text ?? 'พร้อมเริ่ม!'}</p>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          ใครที่ <strong>เคยทำ</strong> สารภาพแล้วรับบทลงโทษเลย
        </p>

        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={handleNext}>
          ข้อถัดไป <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <PenaltyQuickBar />

      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="เพิ่มประโยค 'ฉันไม่เคย...'"
      >
        <form onSubmit={handleAddCustom} style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="pill-group">
            {NEVER_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-pill ${newCat === cat.id ? 'is-active' : ''}`}
                aria-pressed={newCat === cat.id}
                onClick={() => setNewCat(cat.id as Exclude<NeverCategory, 'all'>)}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <textarea
            className="text-area"
            rows={3}
            placeholder="พิมพ์ต่อท้ายได้เลย..."
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={!newText.trim()}>
            เพิ่มลงกอง
          </button>
        </form>
      </NativeDialog>
    </div>
  );
};
