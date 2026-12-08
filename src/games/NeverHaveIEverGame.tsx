import React, { useMemo, useState } from 'react';
import { ChevronRight, Crown, Plus, RotateCcw, Shuffle } from 'lucide-react';
import { DEFAULT_NEVER_PROMPTS, NEVER_CATEGORIES } from '../data/neverHaveIEverData';
import type { NeverCategory, NeverPrompt } from '../types/party';
import { createId, shuffleArray } from '../utils/shuffle';
import { buildNeverPool, mapAdminToNever } from '../utils/promptQuota';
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
  const { isVip, siteConfig, adminPrompts, openVipModal } = useVip();
  const freeLimit = siteConfig.freeQuestionLimit;
  const vipLimit = siteConfig.vipQuestionLimit;
  const activeLimit = isVip ? vipLimit : freeLimit;

  const [category, setCategory] = useState<NeverCategory>('all');
  const [customPrompts, setCustomPrompts] = useState<NeverPrompt[]>(() => loadCustomNever());
  const [shuffleOrder, setShuffleOrder] = useState<string[]>(() =>
    shuffleArray([...loadCustomNever(), ...DEFAULT_NEVER_PROMPTS].map((p) => p.id))
  );
  const [cardIndex, setCardIndex] = useState(0);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState<Exclude<NeverCategory, 'all'>>('drinking');

  const allBuiltIn = useMemo(
    () => [...mapAdminToNever(adminPrompts), ...DEFAULT_NEVER_PROMPTS],
    [adminPrompts]
  );

  const fullCategoryCount = useMemo(() => {
    const all = [...customPrompts, ...allBuiltIn];
    return category === 'all' ? all.length : all.filter((p) => p.category === category).length;
  }, [customPrompts, allBuiltIn, category]);

  const deck = useMemo(() => {
    const freeIds = new Set(
      buildNeverPool(allBuiltIn, customPrompts, category, false, freeLimit).map((p) => p.id)
    );
    const pool = buildNeverPool(allBuiltIn, customPrompts, category, isVip, activeLimit);
    const rankMap = new Map(shuffleOrder.map((id, idx) => [id, idx]));
    // Keep free-tier items first in their shuffled order so upgrading to VIP appends new items smoothly
    return [...pool].sort((a, b) => {
      const aTier = freeIds.has(a.id) ? 0 : 1;
      const bTier = freeIds.has(b.id) ? 0 : 1;
      if (aTier !== bTier) return aTier - bTier;
      return (rankMap.get(a.id) ?? 9999) - (rankMap.get(b.id) ?? 9999);
    });
  }, [allBuiltIn, customPrompts, category, isVip, freeLimit, activeLimit, shuffleOrder]);

  const visibleLimit = Math.max(1, deck.length);
  const safeIndex = Math.min(cardIndex, Math.max(0, deck.length - 1));
  const atQuotaEnd = safeIndex + 1 >= visibleLimit;
  const hasMoreWithVip = !isVip && fullCategoryCount > freeLimit;

  const reshufflePool = () => {
    setShuffleOrder(shuffleArray([...customPrompts, ...allBuiltIn].map((p) => p.id)));
    setCardIndex(0);
  };

  const handleChangeCategory = (nextCat: NeverCategory) => {
    soundEngine.playTap();
    setCategory(nextCat);
    reshufflePool();
  };

  const handleNext = () => {
    if (safeIndex + 1 < visibleLimit) {
      soundEngine.playCardFlip();
      setCardIndex(safeIndex + 1);
      return;
    }
    if (hasMoreWithVip) {
      soundEngine.playTap();
      openVipModal(
        `โหมดฟรีเล่นได้ ${freeLimit} คำถาม — ปลดล็อก VIP เพื่อเพิ่มคลังคำถามเป็น ${vipLimit} ข้อ!`
      );
      return;
    }
    soundEngine.playShuffle();
    reshufflePool();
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
    setShuffleOrder((prev) => [item.id, ...prev]);
    setCardIndex(0);
    soundEngine.playSuccess();
    setNewText('');
    setAddModalOpen(false);
  };

  const activeCard = deck[safeIndex];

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
            className="nav-pill"
            aria-label="เพิ่มประโยคลงกอง (VIP)"
            onClick={() => {
              soundEngine.playTap();
              if (!isVip) {
                openVipModal('ปลดล็อก VIP เพื่อเพิ่มประโยค "ฉันไม่เคย..." ของวงคุณเองลงกองได้ไม่จำกัด!');
                return;
              }
              setAddModalOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            {!isVip ? <Crown size={13} color="#ffd166" aria-hidden="true" /> : null}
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
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(168, 85, 247, 0.45)' }}>
        <span className="rule-chip">
          {Math.min(safeIndex + 1, visibleLimit)} / {visibleLimit}
        </span>

        <p className="prompt-text">{activeCard?.text ?? 'พร้อมเริ่ม!'}</p>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          ใครที่ <strong>เคยทำ</strong> สารภาพแล้วรับบทลงโทษเลย
        </p>

        {atQuotaEnd && hasMoreWithVip ? (
          <div className="action-stack" style={{ inlineSize: '100%' }}>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() =>
                openVipModal(
                  `ปลดล็อก VIP เพื่อเล่นเพิ่มจาก ${freeLimit} เป็น ${vipLimit} คำถามต่อรอบ!`
                )
              }
            >
              <Crown size={18} aria-hidden="true" /> ปลดล็อก VIP เพิ่มเป็น {vipLimit} ข้อ
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => handleChangeCategory(category)}
            >
              <RotateCcw size={16} aria-hidden="true" /> สับกองเริ่มใหม่ ({freeLimit} ข้อ)
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={handleNext}>
            {atQuotaEnd ? 'สับกองเริ่มรอบใหม่' : 'ข้อถัดไป'}{' '}
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        )}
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
