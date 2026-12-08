import React, { useEffect, useRef, useState } from 'react';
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
import { CARD_RANKS, getSuitMeta, OHANA_KING_RULE_IDEAS } from '../data/ohanaData';
import type { CardRank } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomOhanaGame: React.FC = () => {
  const {
    room,
    memberId,
    isHost,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

  const [kingInput, setKingInput] = useState('');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [editingRank, setEditingRank] = useState<CardRank | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  // Local stopwatch for Card 7 Breath Duels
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

  const currentActor = members[drawerIndex] ?? nextUpMember;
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

  const isLeftHighlighted = currentCard?.rank === '4';
  const isRightHighlighted = currentCard?.rank === '6';
  const isAllHighlighted = currentCard?.rank === '5';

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
            <h1 className="game-page-title">🃏 ไพ่โอฮาน่า (ห้อง #{room.code})</h1>
            <p className="game-page-sub">
              เหลือไพ่ {ohana.remainingCount} / 52 ใบ • บทลงโทษ: {activePunishmentEmoji}{' '}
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
            <BookOpen size={15} aria-hidden="true" />
            โพยกติกา
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              soundEngine.playTap();
              setHistoryModalOpen(true);
            }}
          >
            <History size={15} aria-hidden="true" />
            ประวัติ ({ohana.history.length})
          </button>
          {isHost || ohana.remainingCount === 0 ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => sendAction({ type: 'ohana_shuffle' })}
            >
              <Shuffle size={15} aria-hidden="true" />
              สับสำรับใหม่
            </button>
          ) : null}
        </div>
      </div>

      {/* Active Rules HUD */}
      <div className="active-rules-strip">
        {room.noPointingRule ? (
          <span className="rule-chip rule-chip-danger">🚫 ห้ามชี้นิ้วตลอดเกม!</span>
        ) : null}
        {ohana.queenHolder ? (
          <span className="rule-chip rule-chip-violet">
            👸 แหม่มเพื่อนไม่คบ: <strong>{ohana.queenHolder}</strong> (ห้ามคุยด้วย!)
          </span>
        ) : null}
        {ohana.jackHolder ? (
          <span className="rule-chip rule-chip-amber">
            🤚 สิทธิ์จับหน้าล่าสุด: <strong>{ohana.jackHolder}</strong>
          </span>
        ) : null}
        {ohana.kingsDrawn > 0 ? (
          <span className="rule-chip rule-chip-amber">
            <Crown size={14} aria-hidden="true" /> K ออกแล้ว {ohana.kingsDrawn}/4
          </span>
        ) : null}
        {ohana.kingRules.map((kr) => (
          <span key={kr.id} className="rule-chip rule-chip-cyan">
            👑 {kr.author}: {kr.text}
            {isHost ? (
              <button
                type="button"
                aria-label={`ลบกฎ ${kr.text}`}
                onClick={() => sendAction({ type: 'ohana_remove_king_rule', ruleId: kr.id })}
                style={{
                  background: 'transparent',
                  border: 0,
                  color: 'inherit',
                  padding: '0 0.2rem',
                }}
              >
                ×
              </button>
            ) : null}
          </span>
        ))}
      </div>

      {/* Circle Neighbors */}
      {members.length >= 2 ? (
        <div className="neighbor-bar">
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
              {currentCard ? '🃏 คนเปิดไพ่ใบนี้' : '🎯 ตาแรก'}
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

      {/* Main Stage */}
      <div className="ohana-layout">
        <div className="surface-card card-stage">
          <div
            style={{
              inlineSize: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.88rem',
            }}
          >
            <span>
              คิวถัดไป:{' '}
              <strong style={{ color: isMyTurn ? '#34d399' : 'var(--accent-amber)' }}>
                {nextUpMember
                  ? `${nextUpMember.avatar} ${nextUpMember.name}${isMyTurn ? ' (ตาคุณ!)' : ''}`
                  : '-'}
              </strong>
            </span>
            <span style={{ color: 'var(--text-muted)' }}>เหลือ {ohana.remainingCount} ใบ</span>
          </div>

          <div className="playing-card-scene">
            <button
              type="button"
              className={`playing-card-button ${currentCard ? 'is-flipped' : ''}`}
              disabled={!canDraw && ohana.remainingCount > 0}
              onClick={
                ohana.remainingCount > 0
                  ? handleDraw
                  : () => sendAction({ type: 'ohana_shuffle' })
              }
              aria-label={isMyTurn ? 'แตะเพื่อจั่วไพ่ตาคุณ' : 'กองไพ่โอฮาน่า'}
            >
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
                    }}
                  >
                    OHANA
                  </span>
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {isMyTurn ? 'ตาคุณแล้ว! แตะจั่วไพ่เลย' : `รอ ${nextUpMember?.name ?? ''} จั่ว`}
                  </span>
                </div>
              </div>

              <div className={`card-face card-front ${suitMeta?.isRed ? 'is-red' : ''}`}>
                <div className="card-corner">
                  <span className="card-corner-rank">{currentCard?.rank ?? 'A'}</span>
                  <span className="card-corner-suit">{suitMeta?.symbol ?? '♠'}</span>
                </div>
                <div className="card-center-art">
                  <span className="card-center-suit" aria-hidden="true">
                    {suitMeta?.symbol ?? '♠'}
                  </span>
                  {activeRule ? <span className="card-center-tag">{activeRule.badge}</span> : null}
                </div>
                <div className="card-corner bottom" aria-hidden="true">
                  <span className="card-corner-rank">{currentCard?.rank ?? 'A'}</span>
                  <span className="card-corner-suit">{suitMeta?.symbol ?? '♠'}</span>
                </div>
              </div>
            </button>
          </div>

          {ohana.remainingCount > 0 ? (
            <button
              type="button"
              className={`btn btn-lg ${isMyTurn ? 'btn-emerald' : 'btn-primary'}`}
              style={{ inlineSize: '100%' }}
              disabled={!canDraw}
              onClick={handleDraw}
            >
              {isMyTurn
                ? '🃏 ตาคุณแล้ว! แตะจั่วไพ่เลย!'
                : isHost
                  ? `🃏 จั่วแทน ${nextUpMember?.name ?? ''} (หัวห้อง)`
                  : `⏳ รอ ${nextUpMember?.name ?? ''} จั่วไพ่...`}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-rose btn-lg"
              style={{ inlineSize: '100%' }}
              onClick={() => sendAction({ type: 'ohana_shuffle' })}
            >
              <Shuffle size={18} aria-hidden="true" />
              หมดสำรับแล้ว! สับไพ่เล่นต่อ
            </button>
          )}
        </div>

        {/* Synced Rule Panel */}
        <div className="surface-card" style={{ display: 'grid', gap: '1rem' }}>
          {currentCard && activeRule ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="rule-chip rule-chip-amber">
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
                    fontSize: 'clamp(1.45rem, 3.6vw, 2.1rem)',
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
                <p style={{ margin: 0, fontSize: '1.04rem' }}>{activeRule.description}</p>
              </div>

              {currentCard.rank === '4' && leftNeighbor ? (
                <div className="rule-chip rule-chip-danger" style={{ justifyContent: 'center', padding: '0.6rem 1rem' }}>
                  🎯 ฝั่งซ้ายโดน: <strong>{leftNeighbor.avatar} {leftNeighbor.name}</strong> {activePunishmentEmoji}
                </div>
              ) : null}

              {currentCard.rank === '6' && rightNeighbor ? (
                <div className="rule-chip rule-chip-danger" style={{ justifyContent: 'center', padding: '0.6rem 1rem' }}>
                  🎯 ฝั่งขวาโดน: <strong>{rightNeighbor.avatar} {rightNeighbor.name}</strong> {activePunishmentEmoji}
                </div>
              ) : null}

              {activeRule.helperType === 'duel' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-cyan-soft)',
                    border: '1px solid rgba(34, 211, 238, 0.45)',
                    display: 'grid',
                    gap: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#67e8f9' }}>⚔️ โจทย์ดวล (ซิงก์ทุกจอ)</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => sendAction({ type: 'ohana_roll_helper', helper: 'duel' })}
                    >
                      <Dices size={15} aria-hidden="true" /> สุ่มใหม่
                    </button>
                  </div>
                  <p style={{ margin: 0, fontWeight: 600 }}>{ohana.duelPrompt}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700 }}>
                      ⏱️ {(stopwatchMs / 1000).toFixed(2)} วิ
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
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
                        {stopwatchRunning ? 'หยุด' : 'จับเวลาดวล'}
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
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-cyan-soft)',
                    border: '1px solid rgba(34, 211, 238, 0.45)',
                    display: 'grid',
                    gap: '0.55rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#67e8f9' }}>🧠 หัวข้อมินิเกมไหวพริบ</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => sendAction({ type: 'ohana_roll_helper', helper: 'minigame' })}
                    >
                      <Dices size={15} aria-hidden="true" /> สุ่มหัวข้อ
                    </button>
                  </div>
                  <p style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700 }}>
                    {ohana.minigameTopic}
                  </p>
                </div>
              ) : null}

              {activeRule.helperType === 'action' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-violet-soft)',
                    border: '1px solid rgba(168, 85, 247, 0.5)',
                    display: 'grid',
                    gap: '0.55rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#e9d5ff' }}>🎭 ท่าทาง / บทลงโทษพิเศษ</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => sendAction({ type: 'ohana_roll_helper', helper: 'action' })}
                    >
                      <Dices size={15} aria-hidden="true" /> สุ่มท่า
                    </button>
                  </div>
                  <p style={{ margin: 0, fontWeight: 600 }}>{ohana.tenAction}</p>
                </div>
              ) : null}

              {activeRule.helperType === 'king' ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-amber-soft)',
                    border: '1px solid rgba(255, 183, 3, 0.5)',
                    display: 'grid',
                    gap: '0.65rem',
                  }}
                >
                  <strong style={{ color: '#ffd166' }}>
                    👑 ตั้งกฎเหล็กขึ้นจอทุกคน (K ใบที่ {ohana.kingsDrawn}/4)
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
                      placeholder="พิมพ์กฎเหล็กประจำห้อง..."
                      value={kingInput}
                      onChange={(e) => setKingInput(e.target.value)}
                      aria-label="ตั้งกฎเหล็กประจำห้อง"
                    />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={!kingInput.trim()}>
                      <Plus size={16} aria-hidden="true" /> ประกาศ
                    </button>
                  </form>
                  <div className="pill-group">
                    {OHANA_KING_RULE_IDEAS.slice(0, 4).map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        className="filter-pill"
                        style={{ fontSize: '0.76rem', minBlockSize: '1.85rem' }}
                        onClick={() => handleAddKingRule(idea)}
                      >
                        + {idea.slice(0, 24)}...
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div style={{ textAlign: 'center', paddingBlock: '1.5rem' }}>
              <div style={{ fontSize: '3rem' }} aria-hidden="true">
                🃏📱
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', margin: '0.4rem 0' }}>
                ทุกคนพร้อมจั่วไพ่บนมือถือตัวเองแล้ว!
              </h2>
              <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                คิวแรกคือ <strong>{nextUpMember?.avatar} {nextUpMember?.name}</strong> —
                เมื่อจั่วไพ่ หน้าจอของทุกคนในห้องจะพลิกไพ่พร้อมกันทันที!
              </p>
            </div>
          )}
        </div>
      </div>

      <RoomPenaltyBar />

      {/* Rules Modal */}
      <NativeDialog
        open={rulesModalOpen}
        onClose={() => {
          setEditingRank(null);
          setRulesModalOpen(false);
        }}
        title="📖 โพยไพ่โอฮาน่าของห้องนี้"
        footer={
          <>
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => sendAction({ type: 'ohana_reset_rules' })}
              >
                <RotateCcw size={15} aria-hidden="true" /> รีเซ็ตโพยเดิม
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
        <div style={{ display: 'grid', gap: '0.55rem' }}>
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
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span
                      style={{
                        display: 'inline-grid',
                        placeItems: 'center',
                        minInlineSize: '1.9rem',
                        blockSize: '1.9rem',
                        borderRadius: '0.45rem',
                        background: 'var(--accent-amber)',
                        color: '#160d00',
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                      }}
                    >
                      {rank}
                    </span>
                    <strong>{rule.title}</strong>
                  </div>
                  {isHost ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => startEditRank(rank)}
                    >
                      {isEditing ? 'บันทึก' : 'แก้ไข'}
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
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {rule.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </NativeDialog>

      {/* History Modal */}
      <NativeDialog
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={`📜 ประวัติไพ่ที่เปิดไปแล้ว (${ohana.history.length} ใบ)`}
      >
        {ohana.history.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>ยังไม่ได้เปิดไพ่เลย</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.45rem' }}>
            {ohana.history.map((h, i) => {
              const sm = getSuitMeta(h.card.suit);
              return (
                <div
                  key={`${h.card.id}-${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <strong style={{ color: sm.isRed ? '#f87171' : '#fff', minInlineSize: '2rem' }}>
                    {h.card.rank}
                    {sm.symbol}
                  </strong>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {ohana.rules[h.card.rank].title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      เปิดโดย {h.playerName}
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
