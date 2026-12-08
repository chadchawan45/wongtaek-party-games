import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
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
import { CARD_RANKS, getSuitMeta, OHANA_KING_RULE_IDEAS } from '../data/ohanaData';
import type { CardRank } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { PlayerAvatar, SuitSvg } from '../components/PartyGraphics';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomOhanaGame: React.FC = () => {
  const { room, memberId, isHost, sendAction } = useRoom();

  const [kingInput, setKingInput] = useState('');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [editingRank, setEditingRank] = useState<CardRank | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const [stopwatchMs, setStopwatchMs] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const stopwatchStartRef = useRef(0);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => {
      setStopwatchMs(performance.now() - stopwatchStartRef.current);
    }, 50);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  const members = room?.members ?? [];
  const ohana = room?.ohana;

  const safeTurnIndex = members.length > 0 && ohana ? ohana.turnIndex % members.length : 0;
  const nextUpMember = members[safeTurnIndex] ?? null;

  const foundDrawerIdx =
    ohana && ohana.lastDrawerId ? members.findIndex((m) => m.id === ohana.lastDrawerId) : -1;
  const drawerIndex = foundDrawerIdx >= 0 ? foundDrawerIdx : safeTurnIndex;

  const leftNeighbor =
    members.length >= 2 ? members[(drawerIndex - 1 + members.length) % members.length] : null;
  const rightNeighbor =
    members.length >= 2 ? members[(drawerIndex + 1) % members.length] : null;

  if (!room || !ohana) return null;

  const currentCard = ohana.currentCard;
  const activeRule = currentCard ? ohana.rules[currentCard.rank] : null;
  const suitMeta = currentCard ? getSuitMeta(currentCard.suit) : null;
  const isMyTurn = nextUpMember?.id === memberId;
  const canDraw = ohana.remainingCount > 0 && (isMyTurn || isHost);

  const handleDraw = () => {
    if (!canDraw) return;
    setStopwatchRunning(false);
    setStopwatchMs(0);
    sendAction({ type: 'ohana_draw' });
  };

  const handleAddKingRule = (text: string) => {
    if (!text.trim()) return;
    sendAction({ type: 'ohana_add_king_rule', text: text.trim() });
    setKingInput('');
  };

  const startEditRank = (rank: CardRank) => {
    if (editingRank === rank) {
      sendAction({
        type: 'ohana_update_rule',
        rank,
        title: editTitle,
        description: editDesc,
      });
      setEditingRank(null);
    } else {
      setEditingRank(rank);
      setEditTitle(ohana.rules[rank].title);
      setEditDesc(ohana.rules[rank].description);
    }
  };

  const hasActiveTags =
    room.noPointingRule ||
    ohana.queenHolder ||
    ohana.jackHolder ||
    ohana.kingsDrawn > 0 ||
    ohana.kingRules.length > 0;

  return (
    <div className="ohana-stack">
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
            src="/art/kings-cup.jpg"
            alt=""
            width={34}
            height={34}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ไพ่วงแตก</h1>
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
            aria-label={`ประวัติ (${ohana.history.length})`}
            onClick={() => {
              soundEngine.playTap();
              setHistoryModalOpen(true);
            }}
          >
            <History size={16} aria-hidden="true" />
          </button>
          {isHost || ohana.remainingCount === 0 ? (
            <button
              type="button"
              className="nav-pill icon-only"
              aria-label="สับสำรับใหม่"
              onClick={() => sendAction({ type: 'ohana_shuffle' })}
            >
              <Shuffle size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="ohana-turn-bar">
        <span className="inline-player-tag">
          <span>คิวถัดไป:</span>
          {nextUpMember ? (
            <>
              <PlayerAvatar avatar={nextUpMember.avatar} size={22} />
              <strong style={{ color: isMyTurn ? '#34d399' : 'var(--accent-amber)' }}>
                {nextUpMember.name}
                {isMyTurn ? ' (ตาคุณ!)' : ''}
              </strong>
            </>
          ) : (
            <span>-</span>
          )}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
          เหลือ {ohana.remainingCount} / 52
        </span>
      </div>

      {hasActiveTags ? (
        <div className="pill-scroll">
          {room.noPointingRule ? (
            <span className="rule-chip rule-chip-danger">
              <Ban size={13} aria-hidden="true" /> ห้ามชี้นิ้ว
            </span>
          ) : null}
          {ohana.queenHolder ? (
            <span className="rule-chip rule-chip-violet">
              <Crown size={13} aria-hidden="true" /> ห้ามคุยกับ {ohana.queenHolder}
            </span>
          ) : null}
          {ohana.jackHolder ? (
            <span className="rule-chip rule-chip-amber">
              <Hand size={13} aria-hidden="true" /> จับหน้า: {ohana.jackHolder}
            </span>
          ) : null}
          {ohana.kingsDrawn > 0 ? (
            <span className="rule-chip rule-chip-amber">
              <Crown size={13} aria-hidden="true" /> K {ohana.kingsDrawn}/4
            </span>
          ) : null}
          {ohana.kingRules.map((kr) => (
            <span key={kr.id} className="rule-chip rule-chip-cyan">
              <Crown size={13} aria-hidden="true" />
              {kr.text}
              {isHost ? (
                <button
                  type="button"
                  aria-label={`ลบกฎ ${kr.text}`}
                  onClick={() => sendAction({ type: 'ohana_remove_king_rule', ruleId: kr.id })}
                  style={{ background: 'transparent', border: 0, color: 'inherit', padding: '0 0.15rem' }}
                >
                  ×
                </button>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}

      <div className="surface-card card-stage">
        <div className="playing-card-scene">
          <button
            type="button"
            className={`playing-card-button ${currentCard ? 'is-flipped' : ''}`}
            disabled={!canDraw && ohana.remainingCount > 0}
            onClick={
              ohana.remainingCount > 0 ? handleDraw : () => sendAction({ type: 'ohana_shuffle' })
            }
            aria-label={isMyTurn ? 'แตะเพื่อจั่วไพ่ตาคุณ' : 'กองไพ่วงแตก'}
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
                  {isMyTurn ? 'แตะเพื่อจั่วไพ่' : `รอ ${nextUpMember?.name ?? ''}`}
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
                <ArrowLeft size={14} aria-hidden="true" />
                <span>ฝั่งซ้ายโดน:</span>
                <PlayerAvatar avatar={leftNeighbor.avatar} size={20} />
                <strong>{leftNeighbor.name}</strong>
              </div>
            ) : null}

            {currentCard.rank === '6' && rightNeighbor ? (
              <div className="rule-chip rule-chip-danger" style={{ justifySelf: 'center' }}>
                <ArrowRight size={14} aria-hidden="true" />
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
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#67e8f9', fontSize: '0.9rem' }}>
                    <Swords size={15} aria-hidden="true" /> โจทย์ดวล
                  </strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => sendAction({ type: 'ohana_roll_helper', helper: 'duel' })}
                  >
                    <Dices size={14} aria-hidden="true" /> สุ่ม
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: '0.94rem', fontWeight: 600 }}>{ohana.duelPrompt}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-display)', fontWeight: 700 }}>
                    <Clock size={15} aria-hidden="true" /> {(stopwatchMs / 1000).toFixed(2)} วิ
                  </span>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${stopwatchRunning ? 'btn-rose' : 'btn-cyan'}`}
                      onClick={() => {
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
                    onClick={() => sendAction({ type: 'ohana_roll_helper', helper: 'minigame' })}
                  >
                    <Dices size={14} aria-hidden="true" /> สุ่มใหม่
                  </button>
                </div>
                <p style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.08rem', fontWeight: 700 }}>
                  {ohana.minigameTopic}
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
                    onClick={() => sendAction({ type: 'ohana_roll_helper', helper: 'action' })}
                  >
                    <Dices size={14} aria-hidden="true" /> สุ่มใหม่
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: '0.94rem', fontWeight: 600 }}>{ohana.tenAction}</p>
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
                  gap: '0.5rem',
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#ffd166', fontSize: '0.9rem' }}>
                  <Crown size={15} aria-hidden="true" /> ตั้งกฎเหล็ก (K {ohana.kingsDrawn}/4)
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
                    placeholder="พิมพ์กฎประจำห้อง..."
                    value={kingInput}
                    onChange={(e) => setKingInput(e.target.value)}
                    aria-label="ตั้งกฎเหล็ก"
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={!kingInput.trim()}>
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </form>
                <div className="pill-scroll">
                  {OHANA_KING_RULE_IDEAS.slice(0, 4).map((idea) => (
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
            {isMyTurn
              ? 'ตาคุณเปิดไพ่ใบแรกเลย!'
              : `รอ ${nextUpMember?.name ?? ''} เปิดไพ่ใบแรก...`}
          </p>
        )}

        {ohana.remainingCount > 0 ? (
          <button
            type="button"
            className={`btn btn-lg btn-block ${isMyTurn ? 'btn-emerald' : 'btn-primary'}`}
            disabled={!canDraw}
            onClick={handleDraw}
          >
            {isMyTurn
              ? 'ตาคุณแล้ว! แตะจั่วไพ่'
              : isHost
                ? `จั่วแทน ${nextUpMember?.name ?? ''}`
                : `รอ ${nextUpMember?.name ?? ''} จั่วไพ่...`}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-rose btn-lg btn-block"
            onClick={() => sendAction({ type: 'ohana_shuffle' })}
          >
            <Shuffle size={18} aria-hidden="true" /> หมดสำรับ! สับใหม่
          </button>
        )}
      </div>

      <RoomPenaltyBar />

      <NativeDialog
        open={rulesModalOpen}
        onClose={() => {
          setEditingRank(null);
          setRulesModalOpen(false);
        }}
        title="โพยไพ่วงแตก"
        footer={
          <>
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => sendAction({ type: 'ohana_reset_rules' })}
              >
                <RotateCcw size={15} aria-hidden="true" /> รีเซ็ต
              </button>
            ) : null}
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
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          {CARD_RANKS.map((rank) => {
            const rule = ohana.rules[rank];
            const isEditing = editingRank === rank;
            return (
              <div
                key={rank}
                style={{
                  padding: '0.7rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-surface)',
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
                  {isHost ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEditRank(rank)}>
                      {isEditing ? 'บันทึก' : 'แก้'}
                    </button>
                  ) : null}
                </div>
                {isEditing ? (
                  <div style={{ display: 'grid', gap: '0.4rem', marginBlockStart: '0.5rem' }}>
                    <input
                      type="text"
                      className="text-input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                    <textarea
                      className="text-area"
                      rows={2}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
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
        title={`ไพ่ที่เปิดไปแล้ว (${ohana.history.length})`}
      >
        {ohana.history.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>ยังไม่ได้เปิดไพ่เลย</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.4rem' }}>
            {ohana.history.map((h, i) => {
              const sm = getSuitMeta(h.card.suit);
              return (
                <div
                  key={`${h.card.id}-${i}`}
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
                      color: sm.isRed ? '#f87171' : '#fff',
                      fontWeight: 800,
                      minInlineSize: '2.4rem',
                    }}
                  >
                    {h.card.rank}
                    <SuitSvg suit={h.card.suit} size={14} />
                  </span>
                  <div style={{ fontSize: '0.9rem' }}>
                    <strong>{ohana.rules[h.card.rank].title}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      ({h.playerName})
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
