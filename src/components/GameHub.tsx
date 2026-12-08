import React from 'react';
import { ChevronDown, Crown, Megaphone, Play, Smartphone, Users } from 'lucide-react';
import type { GameId } from '../types/party';
import type { InfoPageId } from './InfoPages';
import { useParty } from '../context/PartyContext';
import { useVip } from '../context/VipContext';
import { PunishmentIcon } from './PartyGraphics';
import { AdSlot } from './AdSlot';
import { GamePreviewShowcase } from './GamePreviewShowcase';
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

  const scrollToPreviews = () => {
    soundEngine.playTap();
    const el = document.getElementById('game-previews');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="hub">
      {siteConfig.announcement ? (
        <div className="announcement-banner" role="status">
          <Megaphone size={15} aria-hidden="true" />
          <span>{siteConfig.announcement}</span>
        </div>
      ) : null}

      {/* PROMINENT TOP HERO START SECTION */}
      <section className="hub-hero-start" aria-label="เริ่มเกมทันที">
        <div className="hub-hero-top">
          <img
            src="/art/kings-cup.jpg"
            alt=""
            width={76}
            height={76}
            className="hub-hero-art"
          />
          <div className="hub-hero-copy">
            <span className="feature-kicker hub-hero-kicker">
              <Crown size={12} aria-hidden="true" />
              รวม 7 เกมปาร์ตี้ภาษาไทย · เล่นฟรีไม่ต้องโหลดแอป
            </span>
            <h1 className="hub-hero-title">เปิดวงแตก เริ่มเกมได้ทันที!</h1>
            <p className="hub-hero-sub">
              เลือกเล่นรวมกันบนเครื่องเดียว หรือเปิดห้อง 4 หลักซิงก์สดบนมือถือเพื่อนทุกคน
            </p>
          </div>
        </div>

        {/* BIG START GAME BUTTONS */}
        <div className="hub-hero-actions">
          <button
            type="button"
            className="btn btn-primary btn-hero"
            onClick={() => launch('ohana')}
          >
            <Play size={22} aria-hidden="true" />
            <span className="btn-hero-text">
              <strong>เริ่มเล่นเกมเลย</strong>
              <small>ไพ่วงแตก (King&apos;s Cup) · จั่วไพ่ 52 ใบ</small>
            </span>
          </button>

          <button
            type="button"
            className="btn btn-cyan btn-hero"
            onClick={() => {
              soundEngine.playTap();
              onOpenRoomMode();
            }}
          >
            <Smartphone size={21} aria-hidden="true" />
            <span className="btn-hero-text">
              <strong>
                <span className="live-dot live-dot-inline" aria-hidden="true" /> เปิดห้องเล่นหลายเครื่อง
              </strong>
              <small>ใส่เลข 4 หลัก / สแกน QR เล่นพร้อมกัน</small>
            </span>
          </button>
        </div>

        {/* Compact Quick Table Setup + Jump to Previews */}
        <div className="hub-hero-bar">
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

          <button type="button" className="hub-preview-jump" onClick={scrollToPreviews}>
            <span>เลื่อนดูพรีวิวทั้ง 7 เกม</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 2-Column Mobile / 3-Column Desktop Illustrated Party Games Grid */}
      <div className="hub-section-row">
        <h2 className="hub-section-title">เลือกเกมอื่นๆ ในวง</h2>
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

      {/* INTERACTIVE 7-GAME PREVIEW SHOWCASE FOR SCROLLERS */}
      <div id="game-previews" style={{ scrollMarginTop: '4.5rem' }}>
        <GamePreviewShowcase
          onSelectGame={launch}
          onOpenRoomMode={() => {
            soundEngine.playTap();
            onOpenRoomMode();
          }}
        />
      </div>

      <AdSlot
        placement="home"
        slot={(import.meta.env.VITE_ADSENSE_SLOT_HOME as string | undefined) ?? ''}
      />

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
