import React from 'react';
import { useRoom } from '../context/RoomContext';

interface RoomPenaltyBarProps {
  promptLabel?: string;
}

export const RoomPenaltyBar: React.FC<RoomPenaltyBarProps> = ({
  promptLabel = 'ใครโดนตานี้? แตะชื่อเพื่อบันทึกสถิติทั้งห้อง (+1)',
}) => {
  const { room, sendAction, activePunishmentEmoji, activePunishmentText } = useRoom();
  if (!room) return null;

  return (
    <section className="penalty-bar" aria-label="บันทึกคนโดนบทลงโทษของห้อง">
      <div className="penalty-bar-head">
        <span className="penalty-bar-title">
          {activePunishmentEmoji} {promptLabel}
        </span>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          บทลงโทษห้อง: {activePunishmentText}
        </span>
      </div>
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
    </section>
  );
};
