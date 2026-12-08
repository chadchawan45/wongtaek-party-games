import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Dices,
  Flame,
  MessageCircleQuestion,
  Plus,
  RotateCcw,
  Shuffle,
  Skull,
  Snowflake,
  Wine,
} from 'lucide-react';
import { HEAT_LEVEL_META } from '../data/truthOrDareData';
import type { HeatLevel } from '../types/party';
import { useRoom } from '../context/RoomContext';
import { useVip } from '../context/VipContext';
import { PlayerAvatar } from '../components/PartyGraphics';
import { soundEngine } from '../utils/sound';
import { NativeDialog } from '../components/NativeDialog';
import { RoomPenaltyBar } from './RoomPenaltyBar';

const HeatIcon: React.FC<{ level: HeatLevel; size?: number }> = ({ level, size = 14 }) => {
  if (level === 'chill') return <Snowflake size={size} aria-hidden="true" />;
  if (level === 'party') return <Wine size={size} aria-hidden="true" />;
  return <Flame size={size} aria-hidden="true" />;
};

export const RoomTruthOrDareGame: React.FC = () => {
  const { room, memberId, isHost, sendAction } = useRoom();
  const { isVip, openVipModal } = useVip();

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
  const reachedLimit = tod.questionsPlayed >= room.questionLimit && !tod.activePrompt;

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
            src="/art/truth-dare.jpg"
            alt=""
            width={34}
            height={34}
            className="game-header-thumb"
          />
          <h1 className="game-page-title">กล้าหรือท้า</h1>
        </div>
        <div className="nav-controls">
          {isHost ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                sendAction({
                  type: 'tod_set_turn_mode',
                  turnMode: tod.turnMode === 'random' ? 'circle' : 'random',
                })
              }
            >
              <Shuffle size={14} aria-hidden="true" />
              {tod.turnMode === 'random' ? 'สุ่มคน' : 'วนวง'}
            </button>
          ) : null}
          <button
            type="button"
            className="nav-pill"
            aria-label="แอบเพิ่มโจทย์ลงกอง (VIP)"
            onClick={() => {
              soundEngine.playTap();
              if (!room.isVip && !isVip) {
                openVipModal('ปลดล็อก VIP เพื่อแอบยัดโจทย์ลงกองและเพิ่มเป็น 50 คำถามต่อรอบ!');
                return;
              }
              setAddModalOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            {!room.isVip && !isVip ? <Crown size={13} color="#ffd166" aria-hidden="true" /> : null}
          </button>
        </div>
      </div>

      <div className="pill-scroll">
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
              <HeatIcon level={lvl} /> {meta.label}
            </button>
          );
        })}
      </div>

      <div
        className={`prompt-showcase ${
          tod.activePrompt
            ? tod.activePrompt.type === 'truth'
              ? 'is-truth'
              : 'is-dare'
            : ''
        }`}
      >
        <span className="rule-chip">
          ข้อที่ {Math.min(tod.questionsPlayed, room.questionLimit)} / {room.questionLimit}
        </span>

        {tod.lastOutcome ? (
          <span className={`rule-chip ${tod.lastOutcome.accepted ? 'rule-chip-cyan' : 'rule-chip-danger'}`}>
            {tod.lastOutcome.accepted ? <Check size={13} /> : <Skull size={13} />}
            <span>
              {tod.lastOutcome.playerName} {tod.lastOutcome.accepted ? 'ทำสำเร็จ' : 'รับบทลงโทษ'}
            </span>
          </span>
        ) : null}

        {targetMember ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span className="rule-chip rule-chip-amber" style={{ fontSize: '0.96rem', paddingInlineStart: '0.35rem' }}>
              <PlayerAvatar avatar={targetMember.avatar} size={22} />
              <span>
                {targetMember.name}
                {isMyTurn ? ' (ตาคุณ!)' : ''}
              </span>
            </span>
            {isHost ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="สุ่มคนใหม่"
                onClick={() => sendAction({ type: 'tod_next_player' })}
              >
                <Dices size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}

        {reachedLimit ? (
          <>
            <h2 className="prompt-text">
              {room.isVip
                ? `เล่นครบ ${room.questionLimit} คำถามแล้ว!`
                : `ครบโควตาห้องฟรี ${room.questionLimit} คำถามแล้ว!`}
            </h2>
            {!room.isVip ? (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() =>
                  openVipModal(
                    'ปลดล็อก VIP เพื่ออัปเกรดห้องนี้เป็น 50 คำถามต่อรอบ และรองรับได้ถึง 16 คน!'
                  )
                }
              >
                <Crown size={18} aria-hidden="true" /> ปลดล็อก VIP เพิ่มเป็น 50 ข้อ
              </button>
            ) : null}
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => sendAction({ type: 'tod_reset_round' })}
              >
                <RotateCcw size={16} aria-hidden="true" /> สับกองเริ่มรอบใหม่
              </button>
            ) : null}
          </>
        ) : !tod.activePrompt ? (
          <>
            <h2 className="prompt-text">
              {isMyTurn ? 'เลือก กล้า หรือ ท้า!' : `รอ ${targetMember?.name ?? ''} เลือก...`}
            </h2>
            {canControlTurn ? (
              <>
                <div className="action-stack two-col">
                  <button
                    type="button"
                    className="btn btn-cyan btn-lg"
                    onClick={() => sendAction({ type: 'tod_choose', choice: 'truth' })}
                  >
                    <MessageCircleQuestion size={19} aria-hidden="true" /> กล้า (Truth)
                  </button>
                  <button
                    type="button"
                    className="btn btn-rose btn-lg"
                    onClick={() => sendAction({ type: 'tod_choose', choice: 'dare' })}
                  >
                    <Flame size={19} aria-hidden="true" /> ท้า (Dare)
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  onClick={() => sendAction({ type: 'tod_choose', choice: 'random' })}
                >
                  <Dices size={17} aria-hidden="true" /> สุ่มให้เลย
                </button>
              </>
            ) : null}
          </>
        ) : (
          <>
            <span
              className={`rule-chip ${
                tod.activePrompt.type === 'truth' ? 'rule-chip-cyan' : 'rule-chip-danger'
              }`}
            >
              {tod.activePrompt.type === 'truth' ? (
                <MessageCircleQuestion size={14} aria-hidden="true" />
              ) : (
                <Flame size={14} aria-hidden="true" />
              )}
              <span>{tod.activePrompt.type === 'truth' ? 'กล้า (TRUTH)' : 'ท้า (DARE)'}</span>
              <span>·</span>
              <HeatIcon level={tod.activePrompt.level} size={13} />
            </span>

            <p className="prompt-text">{tod.activePrompt.text}</p>

            {canControlTurn ? (
              <div className="action-stack two-col">
                <button
                  type="button"
                  className="btn btn-emerald btn-lg"
                  onClick={() => sendAction({ type: 'tod_complete', accepted: true })}
                >
                  <Check size={19} aria-hidden="true" /> ทำสำเร็จ
                </button>
                <button
                  type="button"
                  className="btn btn-rose btn-lg"
                  onClick={() => sendAction({ type: 'tod_complete', accepted: false })}
                >
                  <Skull size={19} aria-hidden="true" /> ไม่กล้า รับโทษ
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>

      <RoomPenaltyBar />

      <NativeDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="แอบยัดโจทย์ลงกอง"
      >
        <form onSubmit={handleSaveCustom} style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="pill-group">
            <button
              type="button"
              className={`filter-pill ${newType === 'truth' ? 'is-active' : ''}`}
              aria-pressed={newType === 'truth'}
              onClick={() => setNewType('truth')}
            >
              <MessageCircleQuestion size={14} aria-hidden="true" /> กล้า
            </button>
            <button
              type="button"
              className={`filter-pill ${newType === 'dare' ? 'is-active' : ''}`}
              aria-pressed={newType === 'dare'}
              onClick={() => setNewType('dare')}
            >
              <Flame size={14} aria-hidden="true" /> ท้า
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
                <HeatIcon level={lvl} /> {HEAT_LEVEL_META[lvl].label}
              </button>
            ))}
          </div>
          <textarea
            className="text-area"
            rows={3}
            placeholder="พิมพ์คำถามหรือคำท้า..."
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={!newText.trim()}>
            แอบใส่ลงกอง
          </button>
        </form>
      </NativeDialog>
    </div>
  );
};
