import React from 'react';
import { ArrowLeft, ChevronRight, Eye, Vote } from 'lucide-react';
import { LIKELY_CATEGORIES } from '../data/mostLikelyData';
import { useRoom } from '../context/RoomContext';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomMostLikelyGame: React.FC = () => {
  const {
    room,
    memberId,
    isHost,
    sendAction,
    activePunishmentEmoji,
    activePunishmentText,
  } = useRoom();

  if (!room) return null;
  const ml = room.mostLikely;
  const myVoteTarget = memberId ? ml.votes[memberId] : undefined;
  const totalVotes = Object.keys(ml.votes).length;
  const connectedCount = room.members.filter((m) => m.connected).length;

  // Build vote tally for reveal
  const tally = room.members
    .map((m) => {
      const voters = room.members.filter((voter) => ml.votes[voter.id] === m.id);
      return { member: m, count: voters.length, voters };
    })
    .sort((a, b) => b.count - a.count);

  const maxVotes = tally[0]?.count ?? 0;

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
            <h1 className="game-page-title">👉 ใครมีแนวโน้มสุด (โหวตลับบนมือถือ!)</h1>
            <p className="game-page-sub">
              แอบจิ้มโหวตเพื่อนบนเครื่องตัวเอง เฉลยพร้อมกัน! โดนเยอะสุดรับ {activePunishmentEmoji}{' '}
              {activePunishmentText}
            </p>
          </div>
        </div>
      </div>

      <div className="pill-group" style={{ marginBlockEnd: '1.15rem' }}>
        {LIKELY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            disabled={!isHost}
            className={`filter-pill ${ml.category === cat.id ? 'is-active' : ''}`}
            aria-pressed={ml.category === cat.id}
            onClick={() => sendAction({ type: 'likely_set_category', category: cat.id })}
          >
            {cat.emoji} {cat.label}
          </button>
        ))}
      </div>

      <div className="prompt-showcase" style={{ borderColor: 'rgba(16, 185, 129, 0.55)' }}>
        <div className="pill-group" style={{ justifyContent: 'center' }}>
          <span className="rule-chip rule-chip-cyan">
            ข้อที่ {ml.cardNumber} / {ml.totalCount}
          </span>
          <span className="rule-chip rule-chip-amber">
            <Vote size={14} aria-hidden="true" /> โหวตแล้ว {totalVotes} / {connectedCount} คน
          </span>
        </div>

        <p className="prompt-text">{ml.currentPrompt?.text}</p>

        {!ml.revealed ? (
          <>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              {myVoteTarget
                ? '✅ คุณลงคะแนนลับแล้ว! (เปลี่ยนใจจิ้มใหม่ได้ก่อนเฉลย)'
                : '👇 จิ้มชื่อเพื่อนที่คุณคิดว่าตรงที่สุดบนหน้าจอคุณเลย:'}
            </div>

            <div
              style={{
                inlineSize: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
                gap: '0.55rem',
              }}
            >
              {room.members.map((m) => {
                const picked = myVoteTarget === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`btn ${picked ? 'btn-emerald' : 'btn-secondary'}`}
                    aria-pressed={picked}
                    onClick={() => sendAction({ type: 'likely_vote', targetMemberId: m.id })}
                  >
                    <span aria-hidden="true">{m.avatar}</span>
                    <span>{m.name}</span>
                  </button>
                );
              })}
            </div>

            {isHost ? (
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginBlockStart: '0.35rem' }}
                onClick={() => sendAction({ type: 'likely_reveal' })}
              >
                <Eye size={18} aria-hidden="true" /> เฉลยผลโหวตเลย!
              </button>
            ) : null}
          </>
        ) : (
          <div style={{ inlineSize: '100%', display: 'grid', gap: '0.6rem', textAlign: 'start' }}>
            {tally.map(({ member, count, voters }) => {
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              const isWinner = maxVotes > 0 && count === maxVotes;
              return (
                <div
                  key={member.id}
                  style={{
                    padding: '0.65rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    background: isWinner ? 'var(--accent-rose-soft)' : 'var(--bg-surface)',
                    border: isWinner
                      ? '2px solid var(--accent-rose)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                      marginBlockEnd: '0.35rem',
                    }}
                  >
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.02rem' }}>
                      {isWinner ? '👑 ' : ''}
                      {member.avatar} {member.name}
                    </strong>
                    <span style={{ fontWeight: 700, color: isWinner ? '#ff85b3' : 'var(--text-secondary)' }}>
                      {count} โหวต ({pct}%)
                    </span>
                  </div>
                  <div
                    style={{
                      blockSize: '8px',
                      borderRadius: '999px',
                      background: 'rgba(255,255,255,0.1)',
                      overflow: 'clip',
                      marginBlockEnd: voters.length > 0 ? '0.35rem' : 0,
                    }}
                  >
                    <div
                      style={{
                        blockSize: '100%',
                        inlineSize: `${pct}%`,
                        background: isWinner ? 'var(--accent-rose)' : 'var(--accent-cyan)',
                      }}
                    />
                  </div>
                  {voters.length > 0 ? (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      โหวตโดย: {voters.map((v) => `${v.avatar}${v.name}`).join(', ')}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {isHost ? (
              <div style={{ textAlign: 'center', marginBlockStart: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => sendAction({ type: 'likely_next' })}
                >
                  เปิดข้อถัดไป <ChevronRight size={20} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', margin: '0.4rem 0 0' }}>
                รอหัวห้องกดเปิดข้อถัดไป...
              </p>
            )}
          </div>
        )}
      </div>

      <RoomPenaltyBar />
    </div>
  );
};
