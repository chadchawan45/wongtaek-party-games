import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Plus, Shuffle } from 'lucide-react';
import { NEVER_CATEGORIES } from '../data/neverHaveIEverData';
import type { NeverCategory } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomNeverHaveIEverGame: React.FC = () => {
  const {
    room,
    memberId,
    isHost,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState<Exclude<NeverCategory, 'all'>>('drinking');

  if (!room) return null;
  const nh = room.neverHaveIEver;
  const myAnswer = memberId ? nh.responses[memberId] : undefined;
  const confessedMembers = room.members.filter((m) => nh.responses[m.id] === 'did');
  const innocentMembers = room.members.filter((m) => nh.responses[m.id] === 'never');

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    sendAction({ type: 'never_add_custom', category: newCat, text: newText.trim() });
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
            <h1 className="game-page-title">🙊 ไม่เคย...เลย (กดสารภาพบนมือถือ!)</h1>
            <p className="game-page-sub">
              ใครเคยทำ กดสารภาพบนมือถือตัวเองเลย! • บทลงโทษ: {activePunishmentEmoji}{' '}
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
              setAddModalOpen(true);
            }}
          >
            <Plus size={15} aria-hidden="true" /> แอบเพิ่มประโยค
          </button>
          {isHost ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => sendAction({ type: 'never_shuffle' })}
            >
              <Shuffle size={15} aria-hidden="true" /> สับกองใหม่
            </button>
          ) : null}
        </div>
      </div>

      <div className="pill-group" style={{ marginBlockEnd: '1.15rem' }}>
        {NEVER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            disabled={!isHost}
            className={`filter-pill ${nh.category === cat.id ? 'is-active' : ''}`}
            aria-pressed={nh.category === cat.id}
            onClick={() => sendAction({ type: 'never_set_category', category: cat.id })}
          >
            {cat.emoji} {cat.label}
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(168, 85, 247, 0.55)' }}>
        <div className="pill-group" style={{ justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-violet">
            ใบที่ {nh.cardNumber} / {nh.totalCount}
          </span>
          {nh.currentPrompt?.isCustom ? (
            <span className="rule-chip rule-chip-amber">✨ ประโยคลับจากเพื่อนในห้อง!</span>
          ) : null}
        </div>

        <p className="prompt-text">{nh.currentPrompt?.text ?? 'พร้อมเริ่ม!'}</p>

        {/* Everyone answers on their OWN phone! */}
        <div className="pill-group" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className={`btn btn-lg ${myAnswer === 'did' ? 'btn-rose' : 'btn-secondary'}`}
            aria-pressed={myAnswer === 'did'}
            onClick={() => sendAction({ type: 'never_respond', answer: 'did' })}
          >
            🙋‍♂️ ฉันเคยทำ! (รับโทษ {activePunishmentEmoji})
          </button>
          <button
            type="button"
            className={`btn btn-lg ${myAnswer === 'never' ? 'btn-emerald' : 'btn-secondary'}`}
            aria-pressed={myAnswer === 'never'}
            onClick={() => sendAction({ type: 'never_respond', answer: 'never' })}
          >
            😇 ฉันไม่เคย!
          </button>
        </div>

        {/* Live Confession Tally */}
        <div
          style={{
            inlineSize: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.65rem',
            marginBlockStart: '0.5rem',
            textAlign: 'start',
          }}
        >
          <div
            style={{
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-rose-soft)',
              border: '1px solid rgba(255, 59, 127, 0.45)',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBlockEnd: '0.35rem' }}>
              🍻 สารภาพว่าเคยทำ ({confessedMembers.length} คน):
            </div>
            <div className="pill-group">
              {confessedMembers.length === 0 ? (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  ยังไม่มีใครยกมือ...
                </span>
              ) : (
                confessedMembers.map((m) => (
                  <span key={m.id} className="rule-chip rule-chip-danger">
                    {m.avatar} {m.name}
                  </span>
                ))
              )}
            </div>
          </div>

          <div
            style={{
              padding: '0.75rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-emerald-soft)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBlockEnd: '0.35rem' }}>
              😇 ใสสะอาด ไม่เคย ({innocentMembers.length} คน):
            </div>
            <div className="pill-group">
              {innocentMembers.length === 0 ? (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  รอเพื่อนกดตอบ...
                </span>
              ) : (
                innocentMembers.map((m) => (
                  <span key={m.id} className="rule-chip">
                    {m.avatar} {m.name}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {isHost ? (
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => sendAction({ type: 'never_next' })}
          >
            เปิดประโยคถัดไป <ChevronRight size={20} aria-hidden="true" />
          </button>
        ) : (
          <span style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            รอหัวห้องกดเปิดประโยคถัดไป...
          </span>
        )}
      </div>

      <RoomPenaltyBar />

      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="✨ แอบเพิ่มประโยค 'ฉันไม่เคย...' เข้าห้อง"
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
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>
          <textarea
            className="text-area"
            rows={3}
            placeholder="พิมพ์ประโยคแฉเพื่อนแบบเนียนๆ..."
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
              ใส่เข้ากองถัดไป!
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};
