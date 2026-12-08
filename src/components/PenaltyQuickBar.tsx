import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useParty } from '../context/PartyContext';
import { PlayerAvatar, PunishmentIcon } from './PartyGraphics';

interface PenaltyQuickBarProps {
  promptLabel?: string;
}

export const PenaltyQuickBar: React.FC<PenaltyQuickBarProps> = ({
  promptLabel = 'บันทึกคนโดน',
}) => {
  const { players, incrementPenalty, punishment } = useParty();
  const total = players.reduce((sum, p) => sum + p.penalties, 0);

  return (
    <details className="penalty-bar">
      <summary className="penalty-summary">
        <span className="penalty-summary-label">
          <PunishmentIcon preset={punishment.preset} size={16} />
          <span>{promptLabel}</span>
        </span>
        <span className="penalty-summary-meta">
          รวม {total} ครั้ง
          <ChevronDown size={18} aria-hidden="true" className="penalty-chevron" />
        </span>
      </summary>
      <div className="penalty-players">
        {players.map((p) => (
          <button
            key={p.id}
            type="button"
            className="penalty-player-btn"
            onClick={() => incrementPenalty(p.id, 1)}
          >
            <PlayerAvatar avatar={p.avatar} size={22} />
            <span>{p.name}</span>
            <span className="penalty-count">{p.penalties}</span>
          </button>
        ))}
      </div>
    </details>
  );
};
