import React from 'react';
import { ChevronRight, Smartphone, Users } from 'lucide-react';
import type { GameId } from '../types/party';
import { useParty } from '../context/PartyContext';
import { soundEngine } from '../utils/sound';

interface GameHubProps {
  onSelectGame: (game: GameId) => void;
  onOpenPlayers: () => void;
  onOpenPunishment: () => void;
  onOpenRoomMode: () => void;
}

interface GameListItem {
  id: Exclude<GameId, 'hub' | 'ohana'>;
  title: string;
  hint: string;
  emoji: string;
  accent: string;
}

const OTHER_GAMES: GameListItem[] = [
  { id: 'spyfall', title: 'สปายฟอล', hint: 'หาสายลับที่ไม่รู้สถานที่', emoji: '🕵️', accent: '#22d3ee' },
  { id: 'truth-or-dare', title: 'กล้าหรือท้า', hint: 'ตอบความจริง หรือ ทำคำท้า', emoji: '🔥', accent: '#ff3b7f' },
  { id: 'never-have-i-ever', title: 'ไม่เคย...เลย', hint: 'ใครเคยทำ รับโทษ', emoji: '🙊', accent: '#a855f7' },
  { id: 'most-likely', title: 'ใครมีแนวโน้มสุด', hint: 'นับ 3-2-1 แล้วโหวตพร้อมกัน', emoji: '👉', accent: '#10b981' },
  { id: 'time-bomb', title: 'ระเบิดเวลา', hint: 'ตอบคำแล้วส่งต่อก่อนระเบิด', emoji: '💣', accent: '#fb923c' },
  { id: 'party-wheel', title: 'วงล้อวัดดวง', hint: 'หมุนสุ่มบทลงโทษหรือคนโดน', emoji: '🎡', accent: '#ffb703' },
];

export const GameHub: React.FC<GameHubProps> = ({
  onSelectGame,
  onOpenPlayers,
  onOpenPunishment,
  onOpenRoomMode,
}) => {
  const { players, activePunishmentEmoji, activePunishmentText } = useParty();

  const launch = (id: GameId) => {
    soundEngine.playTap();
    onSelectGame(id);
  };

  return (
    <div className="hub">
      {/* Quick table setup */}
      <div className="hub-setup">
        <button type="button" className="setup-chip" onClick={onOpenPlayers}>
          <Users size={16} aria-hidden="true" />
          <span>{players.length} คนในวง</span>
        </button>
        <button type="button" className="setup-chip" onClick={onOpenPunishment}>
          <span aria-hidden="true">{activePunishmentEmoji}</span>
          <span className="setup-chip-text">{activePunishmentText}</span>
        </button>
      </div>

      {/* Two main actions */}
      <div className="hub-feature-grid">
        <button type="button" className="feature-card feature-ohana" onClick={() => launch('ohana')}>
          <span className="feature-emoji" aria-hidden="true">🃏</span>
          <span className="feature-body">
            <span className="feature-title">ไพ่โอฮาน่า</span>
            <span className="feature-hint">จั่วไพ่ทีละใบ ทำตามกติกา</span>
          </span>
          <ChevronRight size={22} aria-hidden="true" className="feature-chevron" />
        </button>

        <button
          type="button"
          className="feature-card feature-room"
          onClick={() => {
            soundEngine.playTap();
            onOpenRoomMode();
          }}
        >
          <span className="feature-emoji" aria-hidden="true">
            <Smartphone size={26} />
          </span>
          <span className="feature-body">
            <span className="feature-title">เล่นหลายเครื่อง</span>
            <span className="feature-hint">ใส่เลขห้อง 4 หลัก ใช้มือถือทุกคน</span>
          </span>
          <ChevronRight size={22} aria-hidden="true" className="feature-chevron" />
        </button>
      </div>

      {/* Other games */}
      <h2 className="hub-section-title">เกมอื่น ๆ</h2>
      <ul className="game-list" role="list">
        {OTHER_GAMES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className="game-row"
              style={{ '--row-accent': g.accent } as React.CSSProperties}
              onClick={() => launch(g.id)}
            >
              <span className="game-row-icon" aria-hidden="true">
                {g.emoji}
              </span>
              <span className="game-row-body">
                <span className="game-row-title">{g.title}</span>
                <span className="game-row-hint">{g.hint}</span>
              </span>
              <ChevronRight size={20} aria-hidden="true" className="game-row-chevron" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
