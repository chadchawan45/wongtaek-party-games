import React from 'react';
import { ArrowLeft, ChevronRight, Eye, Vote } from 'lucide-react';
import { LIKELY_CATEGORIES } from '../data/mostLikelyData';
import { useRoom } from '../context/RoomContext';
import { RoomPenaltyBar } from './RoomPenaltyBar';

export const RoomMostLikelyGame: React.FC = () => {
  const { room, memberId, isHost, sendAction } = useRoom();

  if (!room) return null;
  const ml = room.mostLikely;
  const myVoteTarget = memberId ? ml.votes[memberId] : undefined;
  const totalVotes = Object.keys(ml.votes).length;
  const connectedCount = room.members.filter((m) => m.connected).length;

  const tally = room.members
    .map((m) => {
      const voters = room.members.filter((voter) => ml.votes[voter.id] === m.id);
      return { member: m, count: voters.length, voters };
    })
    .sort((a, b) => b.count - a.count);

  const maxVotes = tally[0]?.count ?? 0;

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
          <h1 className="game-page-title">👉 ใครมีแนวโน้มสุด</h1>
        </div>
        <span className="rule-chip rule-chip-amber">
          <Vote size={14} aria-hidden="true" /> {totalVotes}/{connectedCount}
        </span>
      </div>

      <div className="pill-scroll">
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

      <div className="prompt-showcase" style={{ borderColor: 'rgba(16, 185, 129, 0.45)' }}>
        <span className="rule-chip">
          {ml.cardNumber} / {ml.totalCount}
        </span>

        <p className="prompt-text">{ml.currentPrompt?.text}</p>

        {!ml.revealed ? (
          <>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              {myVoteTarget ? '✅ โหวตแล้ว (เปลี่ยนใจจิ้มใหม่ได้)' : '👇 แตะโหวตชื่อเพื่อนเลย:'}
            </div>
            <div
              style={{
                inlineSize: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                gap: '0.45rem',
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
                className="btn btn-primary btn-block"
                onClick={() => sendAction({ type: 'likely_reveal' })}
              >
                <Eye size={17} aria-hidden="true" /> เฉลยผลโหวต
              </button>
            ) : null}
          </>
        ) : (
          <div style={{ inlineSize: '100%', display: 'grid', gap: '0.55rem', textAlign: 'start' }}>
            {tally.map(({ member, count, voters }) => {
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              const isWinner = maxVotes > 0 && count === maxVotes;
              return (
                <div
                  key={member.id}
                  style={{
                    padding: '0.6rem 0.8rem',
                    borderRadius: 'var(--radius-md)',
                    background: isWinner ? 'var(--accent-rose-soft)' : 'var(--bg-surface)',
                    border: isWinner
                      ? '2px solid var(--accent-rose)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBlockEnd: '0.3rem' }}>
                    <strong>
                      {isWinner ? '👑 ' : ''}
                      {member.avatar} {member.name}
                    </strong>
                    <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {count} โหวต ({pct}%)
                    </span>
                  </div>
                  <div
                    style={{
                      blockSize: '7px',
                      borderRadius: '999px',
                      background: 'rgba(255,255,255,0.1)',
                      overflow: 'clip',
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
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBlockStart: '0.25rem' }}>
                      {voters.map((v) => `${v.avatar}${v.name}`).join(', ')}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {isHost ? (
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                style={{ marginBlockStart: '0.35rem' }}
                onClick={() => sendAction({ type: 'likely_next' })}
              >
                ข้อถัดไป <ChevronRight size={19} aria-hidden="true" />
              </button>
            ) : (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', margin: '0.25rem 0 0', fontSize: '0.86rem' }}>
                รอหัวห้องกดข้อถัดไป...
              </p>
            )}
          </div>
        )}
      </div>

      <RoomPenaltyBar />
    </div>
  );
};
