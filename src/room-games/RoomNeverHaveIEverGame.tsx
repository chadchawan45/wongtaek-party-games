import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Crown, Hand, Plus, RotateCcw, Shuffle } from 'lucide-react';
import { NEVER_CATEGORIES } from '../data/neverHaveIEverData';
import type { NeverCategory } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { useVip } from '../context/VipContext';
import { PlayerAvatar } from '../components/PartyGraphics';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomNeverHaveIEverGame: React.FC = () => {
  const { room, memberId, isHost, sendAction } = useRoom();
  const { isVip, openVipModal } = useVip();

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
    <div style={{ display: 'grid', gap: '0.85rem' }}>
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
            src="/art/never-ever.jpg"
            alt=""
            width={34}
            height={34}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">ไม่เคย...เลย</h1>
        </div>
        <div className="nav-controls">
          <button
            type="button"
            className="nav-pill"
            aria-label="แอบเพิ่มประโยคลงกอง (VIP)"
            onClick={() => {
              soundEngine.playTap();
              if (!room.isVip && !isVip) {
                openVipModal('ปลดล็อก VIP เพื่อแอบเพิ่มประโยคแฉเพื่อนลงกองได้ไม่จำกัด!');
                return;
              }
              setAddModalOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            {!room.isVip && !isVip ? <Crown size={13} color="#ffd166" aria-hidden="true" /> : null}
          </button>
          {isHost ? (
            <button
              type="button"
              className="nav-pill icon-only"
              aria-label="สับกองใหม่"
              onClick={() => sendAction({ type: 'never_shuffle' })}
            >
              <Shuffle size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="pill-scroll">
        {NEVER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            disabled={!isHost}
            className={`filter-pill ${nh.category === cat.id ? 'is-active' : ''}`}
            aria-pressed={nh.category === cat.id}
            onClick={() => sendAction({ type: 'never_set_category', category: cat.id })}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(168, 85, 247, 0.45)' }}>
        <span className="rule-chip">
          {nh.cardNumber} / {nh.totalCount}
        </span>

        <p className="prompt-text">{nh.currentPrompt?.text ?? 'พร้อมเริ่ม!'}</p>

        <div className="action-stack two-col">
          <button
            type="button"
            className={`btn btn-lg ${myAnswer === 'did' ? 'btn-rose' : 'btn-secondary'}`}
            aria-pressed={myAnswer === 'did'}
            onClick={() => sendAction({ type: 'never_respond', answer: 'did' })}
          >
            <Hand size={18} aria-hidden="true" /> ฉันเคย! (รับโทษ)
          </button>
          <button
            type="button"
            className={`btn btn-lg ${myAnswer === 'never' ? 'btn-emerald' : 'btn-secondary'}`}
            aria-pressed={myAnswer === 'never'}
            onClick={() => sendAction({ type: 'never_respond', answer: 'never' })}
          >
            <Check size={18} aria-hidden="true" /> ไม่เคย
          </button>
        </div>

        {(confessedMembers.length > 0 || innocentMembers.length > 0) ? (
          <div className="pill-group" style={{ justifyContent: 'center' }}>
            {confessedMembers.map((m) => (
              <span key={m.id} className="rule-chip rule-chip-danger" style={{ paddingInlineStart: '0.35rem' }}>
                <PlayerAvatar avatar={m.avatar} size={20} />
                <span>{m.name} (เคย)</span>
              </span>
            ))}
            {innocentMembers.map((m) => (
              <span key={m.id} className="rule-chip" style={{ paddingInlineStart: '0.35rem' }}>
                <PlayerAvatar avatar={m.avatar} size={20} />
                <span>{m.name} (ไม่เคย)</span>
              </span>
            ))}
          </div>
        ) : null}

        {nh.cardNumber >= nh.totalCount && !room.isVip ? (
          <div className="action-stack" style={{ inlineSize: '100%' }}>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() =>
                openVipModal(
                  'ครบโควตาห้องฟรี 20 คำถามแล้ว! ปลดล็อก VIP เพื่อเล่นเพิ่มได้สูงสุด 50 คำถามต่อรอบ'
                )
              }
            >
              <Crown size={18} aria-hidden="true" /> ปลดล็อก VIP เพิ่มเป็น 50 ข้อ
            </button>
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => sendAction({ type: 'never_shuffle' })}
              >
                <RotateCcw size={16} aria-hidden="true" /> สับกองเริ่มใหม่ (20 ข้อ)
              </button>
            ) : null}
          </div>
        ) : isHost ? (
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => sendAction({ type: 'never_next' })}
          >
            {nh.cardNumber >= nh.totalCount ? 'สับกองเริ่มรอบใหม่' : 'ข้อถัดไป'}{' '}
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        ) : (
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>รอหัวห้องกดข้อถัดไป...</span>
        )}
      </div>

      <RoomPenaltyBar />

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
            placeholder="พิมพ์ประโยคแฉเพื่อน..."
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={!newText.trim()}>
            เพิ่มเข้ากอง
          </button>
        </form>
      </NativeDialog>
    </div>
  );
};
