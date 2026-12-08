import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  Ban,
  BookOpen,
  Brain,
  Clock,
  Crown,
  Dices,
  Hand,
  History,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Swords,
} from 'lucide-react';
import {
  CARD_RANKS,
  createStandardDeck,
  DEFAULT_OHANA_RULES,
  getSuitMeta,
  OHANA_DUEL_PROMPTS,
  OHANA_KING_RULE_IDEAS,
  OHANA_MINIGAME_TOPICS,
  OHANA_TEN_ACTIONS,
} from '../data/ohanaData';
import type { ActiveKingRule, CardRank, OhanaCardRule, PlayingCard } from '../types/party';
import { createId, pickRandom, shuffleArray } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { useParty } from '../context/PartyContext';
import { PlayerAvatar, SuitSvg } from '../components/PartyGraphics';
import { NativeDialog } from '../components/NativeDialog';
import { PenaltyQuickBar } from '../components/PenaltyQuickBar';

interface OhanaGameProps {
  onBack: () => void;
}

const CUSTOM_RULES_STORAGE_KEY = 'wongtaek_ohana_rules_v1';

function loadOhanaRules(): Record<CardRank, OhanaCardRule> {
  try {
    const raw = localStorage.getItem(CUSTOM_RULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<CardRank, OhanaCardRule>>;
      const merged = { ...DEFAULT_OHANA_RULES };
      for (const rank of CARD_RANKS) {
        if (parsed[rank]) {
          merged[rank] = { ...DEFAULT_OHANA_RULES[rank], ...parsed[rank], rank };
        }
      }
      return merged;
    }
  } catch {
    // Fallback
  }
  return { ...DEFAULT_OHANA_RULES };
}

export const OhanaGame: React.FC<OhanaGameProps> = () => {
  const { players, noPointingRule } = useParty();

  const [rules, setRules] = useState<Record<CardRank, OhanaCardRule>>(() => loadOhanaRules());
  const [deck, setDeck] = useState<PlayingCard[]>(() => shuffleArray(createStandardDeck()));
  const [currentCard, setCurrentCard] = useState<PlayingCard | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [turnIndex, setTurnIndex] = useState(0);
  const [lastDrawerIndex, setLastDrawerIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<{ card: PlayingCard; playerName: string }[]>([]);

  const [queenHolder, setQueenHolder] = useState<string | null>(null);
  const [jackHolder, setJackHolder] = useState<string | null>(null);
  const [kingRules, setKingRules] = useState<ActiveKingRule[]>([]);
  const [kingsDrawn, setKingsDrawn] = useState(0);

  const [duelPrompt, setDuelPrompt] = useState(() => pickRandom(OHANA_DUEL_PROMPTS));
  const [minigameTopic, setMinigameTopic] = useState(() => pickRandom(OHANA_MINIGAME_TOPICS));
  const [tenAction, setTenAction] = useState(() => pickRandom(OHANA_TEN_ACTIONS));
  const [kingInput, setKingInput] = useState('');

  const [stopwatchMs, setStopwatchMs] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const stopwatchStartRef = useRef<number>(0);

  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [editingRank, setEditingRank] = useState<CardRank | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_RULES_STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // Ignore
    }
  }, [rules]);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => {
      setStopwatchMs(performance.now() - stopwatchStartRef.current);
    }, 50);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  const safeTurnIndex = players.length > 0 ? turnIndex % players.length : 0;
  const activeActorIndex =
    lastDrawerIndex !== null && players.length > 0
      ? lastDrawerIndex % players.length
      : safeTurnIndex;

  const currentActor = players[activeActorIndex];
  const nextUpPlayer = players[safeTurnIndex];

  const leftNeighbor = useMemo(() => {
    if (players.length < 2) return null;
    return players[(activeActorIndex - 1 + players.length) % players.length];
  }, [players, activeActorIndex]);

  const rightNeighbor = useMemo(() => {
    if (players.length < 2) return null;
    return players[(activeActorIndex + 1) % players.length];
  }, [players, activeActorIndex]);

  const activeRule = currentCard ? rules[currentCard.rank] : null;
  const suitMeta = currentCard ? getSuitMeta(currentCard.suit) : null;

  const handleDrawCard = () => {
    if (deck.length === 0) return;

    const drawerIndex = safeTurnIndex;
    const drawerName = players[drawerIndex]?.name ?? 'ผู้เล่น';
    const [drawn, ...rest] = deck;

    soundEngine.playCardFlip();
    setDeck(rest);
    setCurrentCard(drawn);
    setIsFlipped(true);
    setLastDrawerIndex(drawerIndex);
    setTurnIndex((prev) => (players.length > 0 ? (prev + 1) % players.length : 0));
    setHistory((prev) => [{ card: drawn, playerName: drawerName }, ...prev]);

    setStopwatchRunning(false);
    setStopwatchMs(0);

    if (drawn.rank === '7') {
      setDuelPrompt((prev) => pickRandom(OHANA_DUEL_PROMPTS, prev));
    } else if (drawn.rank === '9') {
      setMinigameTopic((prev) => pickRandom(OHANA_MINIGAME_TOPICS, prev));
    } else if (drawn.rank === '10') {
      setTenAction((prev) => pickRandom(OHANA_TEN_ACTIONS, prev));
    } else if (drawn.rank === 'Q') {
      setQueenHolder(drawerName);
    } else if (drawn.rank === 'J') {
      setJackHolder(drawerName);
    } else if (drawn.rank === 'K') {
      setKingsDrawn((c) => c + 1);
      setKingInput('');
    }
  };

  const handleResetDeck = () => {
    soundEngine.playShuffle();
    setDeck(shuffleArray(createStandardDeck()));
    setCurrentCard(null);
    setIsFlipped(false);
    setLastDrawerIndex(null);
    setHistory([]);
    setQueenHolder(null);
    setJackHolder(null);
    setKingRules([]);
    setKingsDrawn(0);
    setStopwatchRunning(false);
    setStopwatchMs(0);
  };

  const handleAddKingRule = (ruleText: string) => {
    const clean = ruleText.trim();
    if (!clean) return;
    soundEngine.playSuccess();
    setKingRules((prev) => [
      { id: createId('king'), text: clean, author: currentActor?.name ?? 'ราชา' },
      ...prev,
    ]);
    setKingInput('');
  };

  const updateCustomRule = (rank: CardRank, patch: Partial<OhanaCardRule>) => {
    setRules((prev) => ({
      ...prev,
      [rank]: { ...prev[rank], ...patch, rank },
    }));
  };

  const hasActiveTags =
    noPointingRule || queenHolder || jackHolder || kingsDrawn > 0 || kingRules.length > 0;

  return (
    <div className="ohana-stack">
      <div className="game-header-bar" style={{ marginBlockEnd: 0 }}>
        <div className="game-header-left">
          <img
            src="/art/kings-cup.jpg"
            alt=""
            width={36}
            height={36}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ไพ่วงแตก (King&apos;s Cup)</h1>
        </div>
        <div className="nav-controls">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setRulesModalOpen(true);
            }}
          >
            <BookOpen size={15} aria-hidden="true" /> โพย
          </button>
          <button
            type="button"
            className="nav-pill icon-only"
            aria-label={`ประวัติไพ่ (${history.length})`}
            onClick={() => {
              soundEngine.playTap();
              setHistoryModalOpen(true);
            }}
          >
            <History size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="nav-pill icon-only"
            aria-label="สับสำรับใหม่"
            onClick={handleResetDeck}
          >
            <Shuffle size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="ohana-turn-bar">
        <span className="inline-player-tag">
          <span>ตาถัดไป:</span>
          {nextUpPlayer ? (
            <>
              <PlayerAvatar avatar={nextUpPlayer.avatar} size={22} />
              <strong style={{ color: 'var(--accent-amber)' }}>{nextUpPlayer.name}</strong>
            </>
          ) : (
            <strong>เปิดได้เลย</strong>
          )}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
          เหลือ {deck.length} / 52
        </span>
      </div>

      {hasActiveTags ? (
        <div className="pill-scroll" aria-label="กฎที่กำลังมีผล">
          {noPointingRule ? (
            <span className="rule-chip rule-chip-danger">
              <Ban size={13} aria-hidden="true" /> ห้ามชี้นิ้ว
            </span>
          ) : null}
          {queenHolder ? (
            <span className="rule-chip rule-chip-violet">
              <Crown size={13} aria-hidden="true" /> ห้ามคุยกับ {queenHolder}
            </span>
          ) : null}
          {jackHolder ? (
            <span className="rule-chip rule-chip-amber">
              <Hand size={13} aria-hidden="true" /> จับหน้า: {jackHolder}
            </span>
          ) : null}
          {kingsDrawn > 0 ? (
            <span className="rule-chip rule-chip-amber">
              <Crown size={13} aria-hidden="true" /> K {kingsDrawn}/4
            </span>
          ) : null}
          {kingRules.map((kr) => (
            <span key={kr.id} className="rule-chip rule-chip-cyan">
              <Crown size={13} aria-hidden="true" />
              {kr.text}
              <button
                type="button"
                onClick={() => setKingRules((prev) => prev.filter((item) => item.id !== kr.id))}
                aria-label={`ลบกฎ ${kr.text}`}
                style={{ background: 'transparent', border: 0, padding: '0 0.15rem', color: 'inherit' }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="surface-card card-stage">
        <div className="playing-card-scene">
          <button
            type="button"
            className={`playing-card-button ${isFlipped ? 'is-flipped' : ''}`}
            onClick={deck.length > 0 ? handleDrawCard : handleResetDeck}
            aria-label={deck.length > 0 ? `จั่วไพ่ (เหลือ ${deck.length} ใบ)` : 'สับไพ่ใหม่'}
          >
            <div className="card-face card-back">
              <div className="card-back-inner">
                <div className="card-back-crest">
                  <img
                    src="/art/brand-logo.jpg"
                    alt=""
                    width={66}
                    height={66}
                    style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }}
                  />
                </div>
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    fontSize: '1.1rem',
                    letterSpacing: '0.1em',
                    color: '#ffd166',
                  }}
                >
                  WONG TAEK
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  แตะเพื่อจั่วไพ่
                </span>
              </div>
            </div>

            <div className={`card-face card-front ${suitMeta?.isRed ? 'is-red' : ''}`}>
              <div className="card-corner">
                <span className="card-corner-rank">{currentCard?.rank ?? 'A'}</span>
                <SuitSvg suit={currentCard?.suit ?? 'spades'} size={18} />
              </div>
              <div className="card-center-art">
                <SuitSvg suit={currentCard?.suit ?? 'spades'} size={58} />
                {activeRule ? <span className="card-center-tag">{activeRule.badge}</span> : null}
              </div>
              <div className="card-corner bottom" aria-hidden="true">
                <span className="card-corner-rank">{currentCard?.rank ?? 'A'}</span>
                <SuitSvg suit={currentCard?.suit ?? 'spades'} size={18} />
              </div>
            </div>
          </button>
        </div>

        {currentCard && activeRule ? (
          <div style={{ textAlign: 'center', inlineSize: '100%', display: 'grid', gap: '0.65rem' }}>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.3rem, 1rem + 1.5vw, 1.75rem)',
                  color:
                    activeRule.accent === 'rose'
                      ? '#ff7ab0'
                      : activeRule.accent === 'emerald'
                        ? '#34d399'
                        : '#ffd166',
                }}
              >
                {activeRule.title}
              </h2>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.94rem', color: 'var(--text-secondary)' }}>
                {activeRule.description}
              </p>
            </div>

            {currentCard.rank === '4' && leftNeighbor ? (
              <div className="rule-chip rule-chip-danger" style={{ justifySelf: 'center' }}>
                <ArrowLeftIcon size={14} aria-hidden="true" />
                <span>ฝั่งซ้ายโดน:</span>
                <PlayerAvatar avatar={leftNeighbor.avatar} size={20} />
                <strong>{leftNeighbor.name}</strong>
              </div>
            ) : null}

            {currentCard.rank === '6' && rightNeighbor ? (
              <div className="rule-chip rule-chip-danger" style={{ justifySelf: 'center' }}>
                <ArrowRightIcon size={14} aria-hidden="true" />
                <span>ฝั่งขวาโดน:</span>
                <PlayerAvatar avatar={rightNeighbor.avatar} size={20} />
                <strong>{rightNeighbor.name}</strong>
              </div>
            ) : null}

            {activeRule.helperType === 'duel' ? (
              <div
                style={{
                  padding: '0.8rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-cyan-soft)',
                  textAlign: 'start',
                  display: 'grid',
                  gap: '0.55rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#67e8f9', fontSize: '0.9rem' }}>
                    <Swords size={15} aria-hidden="true" /> โจทย์ดวล
                  </strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      soundEngine.playTap();
                      setDuelPrompt((p) => pickRandom(OHANA_DUEL_PROMPTS, p));
                    }}
                  >
                    <Dices size={14} aria-hidden="true" /> สุ่ม
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>{duelPrompt}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-display)', fontWeight: 700 }}>
                    <Clock size={15} aria-hidden="true" /> {(stopwatchMs / 1000).toFixed(2)} วิ
                  </span>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${stopwatchRunning ? 'btn-rose' : 'btn-cyan'}`}
                      onClick={() => {
                        soundEngine.playTap();
                        if (!stopwatchRunning) {
                          stopwatchStartRef.current = performance.now() - stopwatchMs;
                        }
                        setStopwatchRunning((r) => !r);
                      }}
                    >
                      {stopwatchRunning ? <Square size={14} /> : <Play size={14} />}
                      {stopwatchRunning ? 'หยุด' : 'จับเวลา'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label="รีเซ็ตเวลา"
                      onClick={() => {
                        setStopwatchRunning(false);
                        setStopwatchMs(0);
                      }}
                    >
                      <RotateCcw size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {activeRule.helperType === 'minigame' ? (
              <div
                style={{
                  padding: '0.8rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-cyan-soft)',
                  textAlign: 'start',
                  display: 'grid',
                  gap: '0.4rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#67e8f9', fontSize: '0.9rem' }}>
                    <Brain size={15} aria-hidden="true" /> หัวข้อมินิเกม
                  </strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      soundEngine.playTap();
                      setMinigameTopic((prev) => pickRandom(OHANA_MINIGAME_TOPICS, prev));
                    }}
                  >
                    <Dices size={14} aria-hidden="true" /> สุ่มใหม่
                  </button>
                </div>
                <p style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.08rem', fontWeight: 700 }}>
                  {minigameTopic}
                </p>
              </div>
            ) : null}

            {activeRule.helperType === 'action' ? (
              <div
                style={{
                  padding: '0.8rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-violet-soft)',
                  textAlign: 'start',
                  display: 'grid',
                  gap: '0.4rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#e9d5ff', fontSize: '0.9rem' }}>
                    <Sparkles size={15} aria-hidden="true" /> ท่าทางสุ่มให้
                  </strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      soundEngine.playTap();
                      setTenAction((prev) => pickRandom(OHANA_TEN_ACTIONS, prev));
                    }}
                  >
                    <Dices size={14} aria-hidden="true" /> สุ่มใหม่
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>{tenAction}</p>
              </div>
            ) : null}

            {activeRule.helperType === 'king' ? (
              <div
                style={{
                  padding: '0.8rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-amber-soft)',
                  textAlign: 'start',
                  display: 'grid',
                  gap: '0.55rem',
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#ffd166', fontSize: '0.9rem' }}>
                  <Crown size={15} aria-hidden="true" /> ตั้งกฎเหล็ก (K ใบที่ {kingsDrawn}/4)
                </strong>
                <form
                  className="field-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddKingRule(kingInput);
                  }}
                >
                  <input
                    type="text"
                    className="text-input"
                    placeholder="พิมพ์กฎ เช่น ห้ามพูดภาษาอังกฤษ..."
                    value={kingInput}
                    onChange={(e) => setKingInput(e.target.value)}
                    aria-label="ตั้งกฎเหล็ก"
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={!kingInput.trim()}>
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </form>
                <div className="pill-scroll">
                  {OHANA_KING_RULE_IDEAS.slice(0, 5).map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      className="filter-pill"
                      style={{ fontSize: '0.78rem', minBlockSize: '1.9rem' }}
                      onClick={() => handleAddKingRule(idea)}
                    >
                      + {idea.slice(0, 22)}...
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <p style={{ margin: 0, textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            แตะกองไพ่หรือกดปุ่มด้านล่างเพื่อเปิดใบแรก!
          </p>
        )}

        {deck.length > 0 ? (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={handleDrawCard}>
            จั่วไพ่ ({nextUpPlayer?.name ?? 'ลุย!'})
          </button>
        ) : (
          <button type="button" className="btn btn-rose btn-lg btn-block" onClick={handleResetDeck}>
            <Shuffle size={18} aria-hidden="true" /> หมดสำรับแล้ว! สับใหม่
          </button>
        )}
      </div>

      <PenaltyQuickBar />

      <NativeDialog
        open={rulesModalOpen}
        onClose={() => {
          setEditingRank(null);
          setRulesModalOpen(false);
        }}
        title="โพยไพ่วงแตก (แก้ไขได้)"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                soundEngine.playTap();
                setRules({ ...DEFAULT_OHANA_RULES });
                setEditingRank(null);
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> รีเซ็ต
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingRank(null);
                setRulesModalOpen(false);
              }}
            >
              ปิด
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: '0.55rem' }}>
          {CARD_RANKS.map((rank) => {
            const rule = rules[rank];
            const isEditing = editingRank === rank;
            return (
              <div
                key={rank}
                style={{
                  padding: '0.7rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-surface)',
                  border: isEditing
                    ? '1px solid var(--accent-amber)'
                    : '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span
                      style={{
                        display: 'inline-grid',
                        placeItems: 'center',
                        minInlineSize: '1.85rem',
                        blockSize: '1.85rem',
                        borderRadius: '0.45rem',
                        background: 'var(--accent-amber)',
                        color: '#160d00',
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                      }}
                    >
                      {rank}
                    </span>
                    <strong style={{ fontSize: '0.96rem' }}>{rule.title}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setEditingRank(isEditing ? null : rank)}
                  >
                    {isEditing ? 'เสร็จ' : 'แก้'}
                  </button>
                </div>
                {isEditing ? (
                  <div style={{ display: 'grid', gap: '0.4rem', marginBlockStart: '0.5rem' }}>
                    <input
                      type="text"
                      className="text-input"
                      value={rule.title}
                      onChange={(e) => updateCustomRule(rank, { title: e.target.value })}
                    />
                    <textarea
                      className="text-area"
                      rows={2}
                      value={rule.description}
                      onChange={(e) => updateCustomRule(rank, { description: e.target.value })}
                    />
                  </div>
                ) : (
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {rule.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </NativeDialog>

      <NativeDialog
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={`ไพ่ที่เปิดไปแล้ว (${history.length})`}
      >
        {history.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>ยังไม่ได้เปิดไพ่เลย</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.4rem' }}>
            {history.map((entry, idx) => {
              const sm = getSuitMeta(entry.card.suit);
              return (
                <div
                  key={`${entry.card.id}-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      color: sm.isRed ? '#f87171' : '#f8fafc',
                      fontWeight: 800,
                      minInlineSize: '2.4rem',
                    }}
                  >
                    {entry.card.rank}
                    <SuitSvg suit={entry.card.suit} size={14} />
                  </span>
                  <div style={{ fontSize: '0.9rem' }}>
                    <strong>{rules[entry.card.rank].title}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      ({entry.playerName})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </NativeDialog>
    </div>
  );
};
