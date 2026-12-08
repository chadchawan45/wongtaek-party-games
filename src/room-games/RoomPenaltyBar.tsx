import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useRoom } from '../context/RoomContext';

interface RoomPenaltyBarProps {
  promptLabel?: string;
}

export const RoomPenaltyBar: React.FC<RoomPenaltyBarProps> = ({
  promptLabel = 'บันทึกคนโดน',
}) => {
  const { room, sendAction, activePunishmentEmoji } = useRoom();
  if (!room) return null;
  const total = room.members.reduce((sum, m) => sum + m.penalties, 0);

  return (
    <details className="penalty-bar">
      <summary className="penalty-summary">
        <span>
          {activePunishmentEmoji} {promptLabel}
        </span>
        <span className="penalty-summary-meta">
          รวม {total} ครั้ง
          <ChevronDown size={18} aria-hidden="true" className="penalty-chevron" />
        </span>
      </summary>
      <div className="penalty-players">
        {room.members.map((m) => (
          <button
            key={m.id}
            type="button"
            className="penalty-player-btn"
            style={{ opacity: m.connected ? 1 : 0.6 }}
            onClick={() => sendAction({ type: 'add_penalty', targetMemberId: m.id, amount: 1 })}
          >
            <span aria-hidden="true">{m.avatar}</span>
            <span>{m.name}</span>
            <span className="penalty-count">{m.penalties}</span>
          </button>
        ))}
      </div>
    </details>
  );
};
