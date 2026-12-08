import React from 'react';
import { ChevronRight, Crown, Megaphone, Users } from 'lucide-react';
import type { GameId } from '../types/party';
import type { InfoPageId } from './InfoPages';
import { useParty } from '../context/PartyContext';
import { useVip } from '../context/VipContext';
import { PunishmentIcon } from './PartyGraphics';
import { AdSlot } from './AdSlot';
import { soundEngine } from '../utils/sound';

interface GameHubProps {
  onSelectGame: (game: GameId) => void;
  onOpenPlayers: () => void;
  onOpenPunishment: () => void;
  onOpenRoomMode: () => void;
  onOpenInfoPage: (page: InfoPageId) => void;
}

interface GameTileItem {
  id: Exclude<GameId, 'hub' | 'ohana'>;
  title: string;
  hint: string;
  art: string;
  accent: string;
}

const OTHER_GAMES: GameTileItem[] = [
  {
    id: 'spyfall',
    title: 'สายลับในวง',
    hint: 'จับโกหกหาคนไม่รู้สถานที่',
    art: '/art/spy-hunt.jpg',
    accent: '#22d3ee',
  },
  {
    id: 'truth-or-dare',
    title: 'กล้าหรือท้า',
    hint: 'ตอบความจริง หรือ ทำคำท้า',
    art: '/art/truth-dare.jpg',
    accent: '#ff3b7f',
  },
  {
    id: 'never-have-i-ever',
    title: 'ไม่เคย...เลย',
    hint: 'ใครเคยทำ สารภาพรับโทษ',
    art: '/art/never-ever.jpg',
    accent: '#a855f7',
  },
  {
    id: 'most-likely',
    title: 'ใครมีแนวโน้มสุด',
    hint: 'นับ 3-2-1 โหวตพร้อมกัน',
    art: '/art/most-likely.jpg',
    accent: '#10b981',
  },
  {
    id: 'time-bomb',
    title: 'ระเบิดเวลา',
    hint: 'ตอบให้ไว ส่งก่อนตู้ม',
    art: '/art/time-bomb.jpg',
    accent: '#fb923c',
  },
  {
    id: 'party-wheel',
    title: 'วงล้อวัดดวง',
    hint: 'หมุนสุ่มบทลงโทษหรือชื่อ',
    art: '/art/party-wheel.jpg',
    accent: '#ffb703',
  },
];

export const GameHub: React.FC<GameHubProps> = ({
  onSelectGame,
  onOpenPlayers,
  onOpenPunishment,
  onOpenRoomMode,
  onOpenInfoPage,
}) => {
  const { players, punishment, activePunishmentText } = useParty();
  const { siteConfig } = useVip();

  const launch = (id: GameId) => {
    soundEngine.playTap();
    onSelectGame(id);
  };

  return (
    <div className="hub">
      {siteConfig.announcement ? (
        <div className="announcement-banner" role="status">
          <Megaphone size={15} aria-hidden="true" />
          <span>{siteConfig.announcement}</span>
        </div>
      ) : null}

      {/* Quick table setup */}
      <div className="hub-setup">
        <button type="button" className="setup-chip" onClick={onOpenPlayers}>
          <Users size={16} aria-hidden="true" />
          <span>{players.length} คนในวง</span>
        </button>
        <button type="button" className="setup-chip" onClick={onOpenPunishment}>
          <PunishmentIcon preset={punishment.preset} size={16} />
          <span className="setup-chip-text">{activePunishmentText}</span>
        </button>
      </div>

      {/* Two Illustrated Flagship Feature Cards */}
      <div className="hub-feature-grid">
        <button type="button" className="feature-card feature-kings" onClick={() => launch('ohana')}>
          <span className="feature-art-wrap">
            <img
              src="/art/kings-cup.jpg"
              alt=""
              width={72}
              height={72}
              className="feature-art-img"
            />
          </span>
          <span className="feature-body">
            <span className="feature-kicker">
              <Crown size={12} aria-hidden="true" />
              เกมฮิตประจำวง
            </span>
            <span className="feature-title">ไพ่วงแตก (King&apos;s Cup)</span>
            <span className="feature-hint">จั่วไพ่ 52 ใบ ทำตามกติกา A–K สุดปั่น</span>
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
          <span className="feature-art-wrap">
            <img
              src="/art/multi-room.jpg"
              alt=""
              width={72}
              height={72}
              className="feature-art-img"
            />
          </span>
          <span className="feature-body">
            <span className="feature-kicker">
              <span className="live-dot" aria-hidden="true" />
              ออนไลน์ 4 หลัก
            </span>
            <span className="feature-title">เล่นหลายเครื่อง</span>
            <span className="feature-hint">ใส่เลขห้อง เล่นร่วมกันบนมือถือทุกคน</span>
          </span>
          <ChevronRight size={22} aria-hidden="true" className="feature-chevron" />
        </button>
      </div>

      {/* 2-Column Illustrated Party Games Grid */}
      <div className="hub-section-row">
        <h2 className="hub-section-title">เกมวงเหล้าทั้งหมด</h2>
        <span className="hub-section-count">6 เกม</span>
      </div>

      <ul className="arcade-grid" role="list">
        {OTHER_GAMES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className="arcade-tile"
              style={{ '--tile-accent': g.accent } as React.CSSProperties}
              onClick={() => launch(g.id)}
            >
              <span className="arcade-art-frame">
                <img
                  src={g.art}
                  alt=""
                  width={240}
                  height={180}
                  loading="lazy"
                  decoding="async"
                  className="arcade-art-img"
                />
              </span>
              <span className="arcade-tile-meta">
                <span className="arcade-tile-title">{g.title}</span>
                <span className="arcade-tile-hint">{g.hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <AdSlot slot={(import.meta.env.VITE_ADSENSE_SLOT_HOME as string | undefined) ?? ''} />

      {/* Official Site Footer */}
      <footer className="hub-footer-wrap" aria-label="ลิงก์ข้อมูลเว็บไซต์">
        <div className="hub-footer">
          <button type="button" className="footer-link-btn" onClick={() => onOpenInfoPage('guide')}>
            วิธีเล่น &amp; กติกา
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="footer-link-btn" onClick={() => onOpenInfoPage('privacy')}>
            ความเป็นส่วนตัว
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="footer-link-btn" onClick={() => onOpenInfoPage('terms')}>
            ข้อกำหนดการใช้งาน
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="footer-link-btn" onClick={() => onOpenInfoPage('about')}>
            เกี่ยวกับเรา
          </button>
        </div>
        <p className="hub-footer-copy">
          © 2026 WONG TAEK (วงแตก) · เพื่อความบันเทิงเท่านั้น โปรดสังสรรค์อย่างรับผิดชอบ
        </p>
      </footer>
    </div>
  );
};
