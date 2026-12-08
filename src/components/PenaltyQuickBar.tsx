import React from 'react';
import { useParty } from '../context/PartyContext';

interface PenaltyQuickBarProps {
  promptLabel?: string;
}

export const PenaltyQuickBar: React.FC<PenaltyQuickBarProps> = ({
  promptLabel = 'ใครโดนตานี้? แตะชื่อเพื่อบันทึกสถิติ (+1)',
}) => {
  const { players, incrementPenalty, activePunishmentEmoji, activePunishmentText } = useParty();

  return (
    <section className="penalty-bar" aria-label="บันทึกคนโดนบทลงโทษ">
      <div className="penalty-bar-head">
        <span className="penalty-bar-title">
          {activePunishmentEmoji} {promptLabel}
        </span>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          บทลงโทษ: {activePunishmentText}
        </span>
      </div>
      <div className="penalty-players">
        {players.map((p) => (
          <button
            key={p.id}
            type="button"
            className="penalty-player-btn"
            onClick={() => incrementPenalty(p.id, 1)}
          >
            <span aria-hidden="true">{p.avatar}</span>
            <span>{p.name}</span>
            <span className="penalty-count">{p.penalties}</span>
          </button>
        ))}
      </div>
    </section>
  );
};
