import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Crown,
  Dices,
  History,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Square,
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
    // Fallback to defaults
  }
  return { ...DEFAULT_OHANA_RULES };
}

export const OhanaGame: React.FC<OhanaGameProps> = ({ onBack }) => {
  const { players, activePunishmentEmoji, activePunishmentText, noPointingRule } = useParty();

  const [rules, setRules] = useState<Record<CardRank, OhanaCardRule>>(() => loadOhanaRules());
  const [deck, setDeck] = useState<PlayingCard[]>(() => shuffleArray(createStandardDeck()));
  const [currentCard, setCurrentCard] = useState<PlayingCard | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [turnIndex, setTurnIndex] = useState(0);
  const [lastDrawerIndex, setLastDrawerIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<{ card: PlayingCard; playerName: string }[]>([]);

  // Active table state (Queen, Jack holder, King's laws, Kings drawn count)
  const [queenHolder, setQueenHolder] = useState<string | null>(null);
  const [jackHolder, setJackHolder] = useState<string | null>(null);
  const [kingRules, setKingRules] = useState<ActiveKingRule[]>([]);
  const [kingsDrawn, setKingsDrawn] = useState(0);

  // Interactive card helpers (Duel 7, Minigame 9, Action 10, King input)
  const [duelPrompt, setDuelPrompt] = useState(() => pickRandom(OHANA_DUEL_PROMPTS));
  const [minigameTopic, setMinigameTopic] = useState(() => pickRandom(OHANA_MINIGAME_TOPICS));
  const [tenAction, setTenAction] = useState(() => pickRandom(OHANA_TEN_ACTIONS));
  const [kingInput, setKingInput] = useState('');

  // Breath duel stopwatch for card 7
  const [stopwatchMs, setStopwatchMs] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const stopwatchStartRef = useRef<number>(0);

  // Modals
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [editingRank, setEditingRank] = useState<CardRank | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_RULES_STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // Ignore storage errors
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

    // Reset stopwatch on new card
    setStopwatchRunning(false);
    setStopwatchMs(0);

    // Special card side effects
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

  const resetAllRulesToDefault = () => {
    soundEngine.playTap();
    setRules({ ...DEFAULT_OHANA_RULES });
    setEditingRank(null);
  };

  const isLeftHighlighted = currentCard?.rank === '4';
  const isRightHighlighted = currentCard?.rank === '6';
  const isAllHighlighted = currentCard?.rank === '5';

  return (
    <div>
      {/* Header */}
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
            <h1 className="game-page-title">🃏 เกมไพ่โอฮาน่า (OHANA Card Game)</h1>
            <p className="game-page-sub">
              เหลือไพ่ในสำรับ {deck.length} / 52 ใบ • บทลงโทษ: {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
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
            <BookOpen size={16} aria-hidden="true" />
            โพยไพ่ &amp; แก้กติกา
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setHistoryModalOpen(true);
            }}
          >
            <History size={16} aria-hidden="true" />
            ประวัติ ({history.length})
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetDeck}>
            <Shuffle size={16} aria-hidden="true" />
            สับสำรับใหม่
          </button>
        </div>
      </div>

      {/* Active Global & Special Rules HUD */}
      <div className="active-rules-strip" aria-label="กฎที่กำลังมีผลบนโต๊ะ">
        {noPointingRule ? (
          <span className="rule-chip rule-chip-danger">🚫 ห้ามชี้นิ้วตลอดเกม!</span>
        ) : null}
        {queenHolder ? (
          <span className="rule-chip rule-chip-violet">
            👸 แหม่มเพื่อนไม่คบ: <strong>{queenHolder}</strong> (ห้ามคุยด้วย!)
          </span>
        ) : null}
        {jackHolder ? (
          <span className="rule-chip rule-chip-amber">
            🤚 สิทธิ์จับหน้าล่าสุด: <strong>{jackHolder}</strong>
          </span>
        ) : null}
        {kingsDrawn > 0 ? (
          <span className="rule-chip rule-chip-amber">
            <Crown size={14} aria-hidden="true" />
            ไพ่ K ออกแล้ว {kingsDrawn} / 4 ใบ
          </span>
        ) : null}
        {kingRules.map((kr) => (
          <span key={kr.id} className="rule-chip rule-chip-cyan">
            👑 กฎของ {kr.author}: {kr.text}
            <button
              type="button"
              onClick={() => setKingRules((prev) => prev.filter((item) => item.id !== kr.id))}
              aria-label={`ลบกฎ ${kr.text}`}
              style={{
                background: 'transparent',
                border: 0,
                padding: '0 0.15rem',
                color: 'inherit',
                fontSize: '0.85rem',
              }}
            >
              ×
            </button>
          </span>
        ))}
      </div>

      {/* Circle Position Bar (Shows Left / Active / Right neighbors!) */}
      {players.length >= 2 ? (
        <div className="neighbor-bar" aria-label="ตำแหน่งที่นั่งรอบวง">
          <div
            className={`neighbor-slot ${
              isLeftHighlighted || isAllHighlighted ? 'is-highlighted' : ''
            }`}
          >
            <span className="neighbor-label">⬅️ ฝั่งซ้าย (ไพ่ 4)</span>
            <span className="neighbor-name">
              {leftNeighbor?.avatar} {leftNeighbor?.name}
            </span>
          </div>
          <div
            className={`neighbor-slot ${
              currentCard?.rank === 'A' || isAllHighlighted ? 'is-highlighted' : 'is-current'
            }`}
          >
            <span className="neighbor-label">
              {currentCard ? '🃏 คนเปิดไพ่ตานี้' : '🎯 ตาแรกของวง'}
            </span>
            <span className="neighbor-name">
              {currentActor?.avatar} {currentActor?.name}
            </span>
          </div>
          <div
            className={`neighbor-slot ${
              isRightHighlighted || isAllHighlighted ? 'is-highlighted' : ''
            }`}
          >
            <span className="neighbor-label">ฝั่งขวา (ไพ่ 6) ➡️</span>
            <span className="neighbor-name">
              {rightNeighbor?.avatar} {rightNeighbor?.name}
            </span>
          </div>
        </div>
      ) : null}

      {/* Main OHANA Stage */}
      <div className="ohana-layout">
        {/* Left column: 3D Deck & Draw CTA */}
        <div className="surface-card card-stage">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              inlineSize: '100%',
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              ตาถัดไป:{' '}
              <strong style={{ color: 'var(--accent-amber)' }}>
                {nextUpPlayer ? `${nextUpPlayer.avatar} ${nextUpPlayer.name}` : 'เปิดได้เลย'}
              </strong>
            </span>
            <span>เหลือ {deck.length} ใบ</span>
          </div>

          <div className="playing-card-scene">
            <button
              type="button"
              className={`playing-card-button ${isFlipped ? 'is-flipped' : ''}`}
              onClick={deck.length > 0 ? handleDrawCard : handleResetDeck}
              aria-label={
                deck.length > 0
                  ? `จั่วไพ่ใบถัดไป (เหลือ ${deck.length} ใบ)`
                  : 'หมดสำรับแล้ว กดเพื่อสับไพ่ใหม่'
              }
            >
              {/* Back Face */}
              <div className="card-face card-back">
                <div className="card-back-inner">
                  <span style={{ fontSize: '2.7rem' }} aria-hidden="true">
                    🃏
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: '1.35rem',
                      color: '#ffd166',
                      letterSpacing: '0.06em',
                    }}
                  >
                    OHANA
                  </span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    แตะที่กองไพ่เพื่อจั่ว!
                  </span>
                </div>
              </div>

              {/* Front Face */}
              <div className={`card-face card-front ${suitMeta?.isRed ? 'is-red' : ''}`}>
                <div className="card-corner">
                  <span className="card-corner-rank">{currentCard?.rank ?? 'A'}</span>
                  <span className="card-corner-suit">{suitMeta?.symbol ?? '♠'}</span>
                </div>

                <div className="card-center-art">
                  <span className="card-center-suit" aria-hidden="true">
                    {suitMeta?.symbol ?? '♠'}
                  </span>
                  {activeRule ? (
                    <span className="card-center-tag">{activeRule.badge}</span>
                  ) : null}
                </div>

                <div className="card-corner bottom" aria-hidden="true">
                  <span className="card-corner-rank">{currentCard?.rank ?? 'A'}</span>
                  <span className="card-corner-suit">{suitMeta?.symbol ?? '♠'}</span>
                </div>
              </div>
            </button>
          </div>

          {deck.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ inlineSize: '100%' }}
              onClick={handleDrawCard}
            >
              🃏 จั่วไพ่ใบถัดไป ({nextUpPlayer?.name ?? 'ลุย!'})
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-rose btn-lg"
              style={{ inlineSize: '100%' }}
              onClick={handleResetDeck}
            >
              <Shuffle size={20} aria-hidden="true" />
              หมดสำรับ 52 ใบแล้ว! สับไพ่เล่นรอบใหม่
            </button>
          )}
        </div>

        {/* Right column: Drawn Card Explanation & Interactive Mini-Helpers */}
        <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
          {currentCard && activeRule ? (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <span className={`rule-chip rule-chip-${activeRule.accent === 'rose' ? 'danger' : activeRule.accent === 'emerald' ? 'cyan' : activeRule.accent}`}>
                  ไพ่ {currentCard.rank}
                  {suitMeta?.symbol} ({suitMeta?.label}) • {activeRule.badge}
                </span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  เปิดโดย {currentActor?.avatar} {currentActor?.name}
                </span>
              </div>

              <div>
                <h2
                  style={{
                    margin: '0 0 0.45rem',
                    fontFamily: 'var(--font-display)',
                    fontSize: 'clamp(1.5rem, 3.6vw, 2.15rem)',
                    fontWeight: 800,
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
                <p style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  {activeRule.description}
                </p>
              </div>

              {/* Contextual target callout for 4, 5, 6, A */}
              {currentCard.rank === '4' && leftNeighbor ? (
                <div className="rule-chip rule-chip-danger" style={{ justifyContent: 'center', padding: '0.65rem 1rem', fontSize: '1rem' }}>
                  🎯 เป้าหมายฝั่งซ้าย: <strong>{leftNeighbor.avatar} {leftNeighbor.name}</strong> รับไปเลย {activePunishmentEmoji}
                </div>
              ) : null}

              {currentCard.rank === '6' && rightNeighbor ? (
                <div className="rule-chip rule-chip-danger" style={{ justifyContent: 'center', padding: '0.65rem 1rem', fontSize: '1rem' }}>
                  🎯 เป้าหมายฝั่งขวา: <strong>{rightNeighbor.avatar} {rightNeighbor.name}</strong> รับไปเลย {activePunishmentEmoji}
                </div>
              ) : null}

              {currentCard.rank === '5' ? (
                <div className="rule-chip rule-chip-danger" style={{ justifyContent: 'center', padding: '0.65rem 1rem', fontSize: '1rem' }}>
                  🍻 ชนพร้อมกันทั้งวง! ทุกคนโดน ({activePunishmentText})
                </div>
              ) : null}

              {/* Interactive Helper for Card 7: Duel Generator + Breath Stopwatch */}
              {activeRule.helperType === 'duel' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-cyan-soft)',
                    border: '1px solid rgba(34, 211, 238, 0.45)',
                    display: 'grid',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', color: '#67e8f9' }}>
                      ⚔️ โจทย์ดวลแนะนำ
                    </strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        soundEngine.playTap();
                        setDuelPrompt((p) => pickRandom(OHANA_DUEL_PROMPTS, p));
                      }}
                    >
                      <Dices size={15} aria-hidden="true" />
                      สุ่มโจทย์ดวลอื่น
                    </button>
                  </div>
                  <p style={{ margin: 0, fontSize: '1.08rem', fontWeight: 600 }}>{duelPrompt}</p>

                  {/* Mini Stopwatch for Breath Duels */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                      paddingTop: '0.55rem',
                      borderTop: '1px solid rgba(255,255,255,0.12)',
                    }}
                  >
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700 }}>
                      ⏱️ {(stopwatchMs / 1000).toFixed(2)} วินาที
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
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
                        {stopwatchRunning ? (
                          <>
                            <Square size={14} aria-hidden="true" /> หยุด
                          </>
                        ) : (
                          <>
                            <Play size={14} aria-hidden="true" /> จับเวลาดวลปอด
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setStopwatchRunning(false);
                          setStopwatchMs(0);
                        }}
                        aria-label="รีเซ็ตเวลา"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Interactive Helper for Card 9: Mini-game Topic Picker */}
              {activeRule.helperType === 'minigame' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-cyan-soft)',
                    border: '1px solid rgba(34, 211, 238, 0.45)',
                    display: 'grid',
                    gap: '0.65rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', color: '#67e8f9' }}>
                      🧠 หัวข้อมินิเกมไหวพริบ
                    </strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        soundEngine.playTap();
                        setMinigameTopic((prev) => pickRandom(OHANA_MINIGAME_TOPICS, prev));
                      }}
                    >
                      <Dices size={15} aria-hidden="true" />
                      สุ่มหัวข้อใหม่
                    </button>
                  </div>
                  <p style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.22rem', fontWeight: 700 }}>
                    {minigameTopic}
                  </p>
                </div>
              ) : null}

              {/* Interactive Helper for Card 10: Action / Dare Picker */}
              {activeRule.helperType === 'action' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-violet-soft)',
                    border: '1px solid rgba(168, 85, 247, 0.5)',
                    display: 'grid',
                    gap: '0.65rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', color: '#e9d5ff' }}>
                      🎭 ท่าทาง / บทลงโทษสุ่มให้
                    </strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        soundEngine.playTap();
                        setTenAction((prev) => pickRandom(OHANA_TEN_ACTIONS, prev));
                      }}
                    >
                      <Dices size={15} aria-hidden="true" />
                      สุ่มท่าอื่น
                    </button>
                  </div>
                  <p style={{ margin: 0, fontSize: '1.08rem', fontWeight: 600 }}>{tenAction}</p>
                </div>
              ) : null}

              {/* Interactive Helper for Card K: Pin King's Rule */}
              {activeRule.helperType === 'king' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-amber-soft)',
                    border: '1px solid rgba(255, 183, 3, 0.5)',
                    display: 'grid',
                    gap: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', color: '#ffd166' }}>
                      👑 บันทึกกฎเหล็กขึ้นจอ (ไพ่ K ใบที่ {kingsDrawn}/4)
                    </strong>
                    {kingsDrawn >= 4 ? (
                      <span className="rule-chip rule-chip-danger">🔥 ราชาใบสุดท้าย!</span>
                    ) : null}
                  </div>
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
                      placeholder="พิมพ์กฎเหล็กประจำวง เช่น ห้ามพูดภาษาอังกฤษ..."
                      value={kingInput}
                      onChange={(e) => setKingInput(e.target.value)}
                      aria-label="ตั้งกฎเหล็กประจำวง"
                    />
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={!kingInput.trim()}
                    >
                      <Plus size={16} aria-hidden="true" />
                      ประกาศกฎ
                    </button>
                  </form>
                  <div className="pill-group">
                    {OHANA_KING_RULE_IDEAS.slice(0, 5).map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        className="filter-pill"
                        style={{ fontSize: '0.78rem', minBlockSize: '1.9rem' }}
                        onClick={() => handleAddKingRule(idea)}
                      >
                        + {idea.slice(0, 26)}...
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div style={{ textAlign: 'center', paddingBlock: '1.5rem' }}>
              <div style={{ fontSize: '3rem', marginBlockEnd: '0.5rem' }} aria-hidden="true">
                🍻🃏
              </div>
              <h2
                style={{
                  margin: '0 0 0.5rem',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.5rem',
                }}
              >
                พร้อมเปิดวงไพ่โอฮาน่าแล้ว!
              </h2>
              <p style={{ margin: '0 auto 1rem', maxInlineSize: '42ch', color: 'var(--text-secondary)' }}>
                นั่งล้อมวงกันแล้วผลัดกันแตะที่กองไพ่ด้านซ้ายเพื่อจั่วไพ่ทีละใบ
                ใครเปิดได้ใบไหนทุกคนต้องทำตามคำสั่งทันที!
              </p>
              <div className="pill-group" style={{ justifyContent: 'center' }}>
                <span className="rule-chip">A โดนคนเดียว</span>
                <span className="rule-chip">5 ห้าเฮฮาทั้งวง</span>
                <span className="rule-chip">7 ดวลปอด</span>
                <span className="rule-chip">J จับหน้า</span>
                <span className="rule-chip">Q แหม่มเพื่อนไม่คบ</span>
                <span className="rule-chip">K ตั้งกฎเหล็ก</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Penalty Logger */}
      <PenaltyQuickBar />

      {/* Rules Cheat Sheet & Editor Modal */}
      <NativeDialog
        open={rulesModalOpen}
        onClose={() => {
          setEditingRank(null);
          setRulesModalOpen(false);
        }}
        title="📖 โพยความหมายหน้าไพ่โอฮาน่า (แก้ไขได้)"
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetAllRulesToDefault}>
              <RotateCcw size={15} aria-hidden="true" />
              รีเซ็ตเป็นโพยโอฮาน่าเดิม
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingRank(null);
                setRulesModalOpen(false);
              }}
            >
              ปิดโพย
            </button>
          </>
        }
      >
        <p style={{ marginTop: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          แตะปุ่ม "แก้ไข" ที่ไพ่ใบไหนก็ได้เพื่อปรับกติกาให้ตรงกับสูตรประจำแก๊งของคุณ (ระบบบันทึกให้อัตโนมัติ)
        </p>

        <div style={{ display: 'grid', gap: '0.6rem' }}>
          {CARD_RANKS.map((rank) => {
            const rule = rules[rank];
            const isEditing = editingRank === rank;
            return (
              <div
                key={rank}
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-surface)',
                  border: isEditing
                    ? '1px solid var(--accent-amber)'
                    : '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    marginBlockEnd: isEditing ? '0.6rem' : '0.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <span
                      style={{
                        display: 'inline-grid',
                        placeItems: 'center',
                        minInlineSize: '2rem',
                        blockSize: '2rem',
                        borderRadius: '0.5rem',
                        background: 'var(--accent-amber)',
                        color: '#160d00',
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                      }}
                    >
                      {rank}
                    </span>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1rem' }}>
                      {rule.title}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setEditingRank(isEditing ? null : rank)}
                  >
                    {isEditing ? 'เสร็จ' : 'แก้ไข'}
                  </button>
                </div>

                {isEditing ? (
                  <div style={{ display: 'grid', gap: '0.45rem' }}>
                    <input
                      type="text"
                      className="text-input"
                      value={rule.title}
                      onChange={(e) => updateCustomRule(rank, { title: e.target.value })}
                      aria-label={`ชื่อกติกาไพ่ ${rank}`}
                    />
                    <textarea
                      className="text-area"
                      rows={2}
                      value={rule.description}
                      onChange={(e) => updateCustomRule(rank, { description: e.target.value })}
                      aria-label={`รายละเอียดกติกาไพ่ ${rank}`}
                    />
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    {rule.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </NativeDialog>

      {/* Card History Modal */}
      <NativeDialog
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={`📜 ประวัติไพ่ที่เปิดไปแล้ว (${history.length} ใบ)`}
        footer={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setHistoryModalOpen(false)}
          >
            ปิด
          </button>
        }
      >
        {history.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginBlock: '1.5rem' }}>
            ยังไม่ได้เปิดไพ่เลย ลองจั่วใบแรกกัน!
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '0.45rem' }}>
            {history.map((entry, idx) => {
              const sm = getSuitMeta(entry.card.suit);
              const r = rules[entry.card.rank];
              return (
                <div
                  key={`${entry.card.id}-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                    padding: '0.55rem 0.8rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                        fontSize: '1.05rem',
                        color: sm.isRed ? '#f87171' : '#f8fafc',
                        minInlineSize: '2.2rem',
                      }}
                    >
                      {entry.card.rank}
                      {sm.symbol}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{r.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        เปิดโดย {entry.playerName} • ใบที่ {history.length - idx}
                      </div>
                    </div>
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
