import React, { useState } from 'react';
import { ArrowLeft, Check, Dices, Flame, Plus, Shuffle, Skull } from 'lucide-react';
import { HEAT_LEVEL_META } from '../data/truthOrDareData';
import type { HeatLevel } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomTruthOrDareGame: React.FC = () => {
  const {
    room,
    memberId,
    isHost,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newType, setNewType] = useState<'truth' | 'dare'>('dare');
  const [newLevel, setNewLevel] = useState<HeatLevel>('party');
  const [newText, setNewText] = useState('');

  if (!room) return null;
  const tod = room.truthOrDare;
  const targetMember =
    room.members.find((m) => m.id === tod.targetMemberId) ?? room.members[0] ?? null;
  const isMyTurn = targetMember?.id === memberId;
  const canControlTurn = isMyTurn || isHost;

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    sendAction({
      type: 'tod_add_custom',
      promptType: newType,
      level: newLevel,
      text: newText.trim(),
    });
    setNewText('');
    setAddModalOpen(false);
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
            <h1 className="game-page-title">🔥 กล้าหรือท้า (ห้อง #{room.code})</h1>
            <p className="game-page-sub">
              พร้อมเล่น {tod.poolCount} ข้อ • ไม่กล้า = {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            soundEngine.playTap();
            setAddModalOpen(true);
          }}
        >
          <Plus size={15} aria-hidden="true" />
          แอบยัดโจทย์ลงกอง!
        </button>
      </div>

      {/* Host controls: Heat Levels & Turn Mode */}
      <div
        className="surface-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
          flexWrap: 'wrap',
          marginBlockEnd: '1.15rem',
        }}
      >
        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBlockEnd: '0.3rem' }}>
            ระดับความแรง {isHost ? '(หัวห้องเลือกผสมได้)' : ''}:
          </div>
          <div className="pill-group">
            {(['chill', 'party', 'spicy'] as HeatLevel[]).map((lvl) => {
              const meta = HEAT_LEVEL_META[lvl];
              const active = tod.selectedLevels.includes(lvl);
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!isHost}
                  className={`filter-pill ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => sendAction({ type: 'tod_toggle_level', level: lvl })}
                >
                  {meta.emoji} {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBlockEnd: '0.3rem' }}>
            เลือกคนโดน:
          </div>
          <div className="pill-group">
            <button
              type="button"
              disabled={!isHost}
              className={`filter-pill ${tod.turnMode === 'random' ? 'is-active' : ''}`}
              aria-pressed={tod.turnMode === 'random'}
              onClick={() => sendAction({ type: 'tod_set_turn_mode', turnMode: 'random' })}
            >
              <Shuffle size={14} aria-hidden="true" /> สุ่มคนโดน
            </button>
            <button
              type="button"
              disabled={!isHost}
              className={`filter-pill ${tod.turnMode === 'circle' ? 'is-active' : ''}`}
              aria-pressed={tod.turnMode === 'circle'}
              onClick={() => sendAction({ type: 'tod_set_turn_mode', turnMode: 'circle' })}
            >
              🔄 วนตามลำดับ
            </button>
          </div>
        </div>
      </div>

      {/* Main Prompt Stage */}
      <div
        className={`prompt-showcase ${
          tod.activePrompt
            ? tod.activePrompt.type === 'truth'
              ? 'is-truth'
              : 'is-dare'
            : ''
        }`}
      >
        {tod.lastOutcome ? (
          <span
            className={`rule-chip ${
              tod.lastOutcome.accepted ? 'rule-chip-cyan' : 'rule-chip-danger'
            }`}
          >
            รอบที่แล้ว: {tod.lastOutcome.playerName}{' '}
            {tod.lastOutcome.accepted ? 'ทำสำเร็จ! ✅' : `ยอมแพ้รับบทลงโทษ! ${activePunishmentEmoji}`}
          </span>
        ) : null}

        {targetMember ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className="rule-chip rule-chip-amber" style={{ fontSize: '1.05rem', padding: '0.45rem 1.05rem' }}>
              🎯 ตาของ: <strong>{targetMember.avatar} {targetMember.name}{isMyTurn ? ' (ตาคุณ!)' : ''}</strong>
            </span>
            {isHost ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => sendAction({ type: 'tod_next_player' })}
              >
                <Dices size={15} aria-hidden="true" /> สุ่มคนใหม่
              </button>
            ) : null}
          </div>
        ) : null}

        {!tod.activePrompt ? (
          <>
            <h2 className="prompt-text" style={{ fontSize: 'clamp(1.3rem, 3.2vw, 1.75rem)' }}>
              {isMyTurn
                ? 'ตาคุณแล้ว! จะเลือก กล้า หรือ ท้า ดี?'
                : `กำลังรอ ${targetMember?.name ?? 'เพื่อน'} กดเลือกบนมือถือ...`}
            </h2>

            {canControlTurn ? (
              <div className="pill-group" style={{ justifyContent: 'center', marginBlockStart: '0.4rem' }}>
                <button
                  type="button"
                  className="btn btn-cyan btn-lg"
                  onClick={() => sendAction({ type: 'tod_choose', choice: 'truth' })}
                >
                  💬 กล้า (Truth)
                </button>
                <button
                  type="button"
                  className="btn btn-rose btn-lg"
                  onClick={() => sendAction({ type: 'tod_choose', choice: 'dare' })}
                >
                  <Flame size={20} aria-hidden="true" /> ท้า (Dare)
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => sendAction({ type: 'tod_choose', choice: 'random' })}
                >
                  🎲 สุ่มให้เลย!
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className="pill-group" style={{ justifyContent: 'center' }}>
              <span
                className={`rule-chip ${
                  tod.activePrompt.type === 'truth' ? 'rule-chip-cyan' : 'rule-chip-danger'
                }`}
              >
                {tod.activePrompt.type === 'truth' ? '💬 กล้า (TRUTH)' : '🔥 ท้า (DARE)'}
              </span>
              <span className="rule-chip">
                {HEAT_LEVEL_META[tod.activePrompt.level].emoji}{' '}
                {HEAT_LEVEL_META[tod.activePrompt.level].label}
              </span>
              {tod.activePrompt.isCustom ? (
                <span className="rule-chip rule-chip-violet">✨ โจทย์ลับจากเพื่อนในห้อง!</span>
              ) : null}
            </div>

            <p className="prompt-text">{tod.activePrompt.text}</p>

            {canControlTurn ? (
              <div className="pill-group" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-emerald btn-lg"
                  onClick={() => sendAction({ type: 'tod_complete', accepted: true })}
                >
                  <Check size={20} aria-hidden="true" /> ทำสำเร็จ / ตอบจริง!
                </button>
                <button
                  type="button"
                  className="btn btn-rose btn-lg"
                  onClick={() => sendAction({ type: 'tod_complete', accepted: false })}
                >
                  <Skull size={20} aria-hidden="true" /> ไม่กล้า! รับบทลงโทษ ({activePunishmentEmoji})
                </button>
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                ลุ้นดูว่า {targetMember?.name} จะกล้าทำหรือยอมโดนลงโทษ!
              </p>
            )}
          </>
        )}
      </div>

      <RoomPenaltyBar />

      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="✨ แอบยัดโจทย์ลับลงกองของห้องนี้"
      >
        <form onSubmit={handleSaveCustom} style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="pill-group">
            <button
              type="button"
              className={`filter-pill ${newType === 'truth' ? 'is-active' : ''}`}
              aria-pressed={newType === 'truth'}
              onClick={() => setNewType('truth')}
            >
              💬 กล้า (Truth)
            </button>
            <button
              type="button"
              className={`filter-pill ${newType === 'dare' ? 'is-active' : ''}`}
              aria-pressed={newType === 'dare'}
              onClick={() => setNewType('dare')}
            >
              🔥 ท้า (Dare)
            </button>
          </div>

          <div className="pill-group">
            {(['chill', 'party', 'spicy'] as HeatLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`filter-pill ${newLevel === lvl ? 'is-active' : ''}`}
                aria-pressed={newLevel === lvl}
                onClick={() => setNewLevel(lvl)}
              >
                {HEAT_LEVEL_META[lvl].emoji} {HEAT_LEVEL_META[lvl].label}
              </button>
            ))}
          </div>

          <textarea
            className="text-area"
            rows={3}
            placeholder="พิมพ์คำถามหรือคำท้าสุดปั่น (ไม่มีใครรู้ว่าใครใส่!)"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            required
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAddModalOpen(false)}
            >
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!newText.trim()}>
              แอบใส่ลงกองเลย!
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};
