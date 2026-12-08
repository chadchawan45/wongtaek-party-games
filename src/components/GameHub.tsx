import React from 'react';
import { Smartphone, Sparkles, Users } from 'lucide-react';
import type { GameId } from '../types/party';
import { useParty } from '../context/PartyContext';
import { soundEngine } from '../utils/sound';

interface GameHubProps {
  onSelectGame: (game: GameId) => void;
  onOpenPlayers: () => void;
  onOpenPunishment: () => void;
  onOpenRoomMode: () => void;
}

interface GameCatalogItem {
  id: Exclude<GameId, 'hub' | 'ohana'>;
  title: string;
  subtitle: string;
  emoji: string;
  playersHint: string;
  tag: string;
  accent: string;
  softBg: string;
}

const PARTY_GAMES: GameCatalogItem[] = [
  {
    id: 'spyfall',
    title: 'สปายฟอล (Spyfall)',
    subtitle:
      'ส่งมือถือดูบทบาทลับทีละคน! ใครคือสายลับที่เนียนไม่รู้สถานที่? พร้อม 32 สถานที่สไตล์ไทย + ตัวจับเวลา',
    emoji: '🕵️',
    playersHint: '3–12 คน • ส่งเครื่องวน',
    tag: 'จับโกหก & จิตวิทยา',
    accent: '#22d3ee',
    softBg: 'var(--accent-cyan-soft)',
  },
  {
    id: 'truth-or-dare',
    title: 'กล้าหรือท้า (Truth or Dare)',
    subtitle:
      'เลือกสายเบาๆ ฮาๆ หรือสายแซ่บ 18+! สุ่มคนโดน + คำถามล้วงความลับและคำท้าสุดปั่นกว่า 100 ข้อ',
    emoji: '🔥',
    playersHint: '2–16 คน • 3 ระดับความแรง',
    tag: 'ยอดฮิตตลอดกาล',
    accent: '#ff3b7f',
    softBg: 'var(--accent-rose-soft)',
  },
  {
    id: 'never-have-i-ever',
    title: 'ไม่เคย...เลย (Never Have I Ever)',
    subtitle:
      'เปิดประโยค "ฉันไม่เคย..." ใครในวงที่เคยทำมาแล้ว สารภาพแล้วรับบทลงโทษไปเลยแบบไม่ต้องหลบ!',
    emoji: '🙊',
    playersHint: '3–16 คน • ขุดวีรกรรม',
    tag: 'แฉเพื่อนกลางวง',
    accent: '#a855f7',
    softBg: 'var(--accent-violet-soft)',
  },
  {
    id: 'most-likely',
    title: 'ใครมีแนวโน้มสุด (Most Likely To)',
    subtitle:
      'อ่านโจทย์แล้วนับถอยหลัง 3-2-1 ชี้เป้าเพื่อนที่ตรงที่สุดพร้อมกัน! ใครโดนโหวตเยอะสุดรับจบไป',
    emoji: '👉',
    playersHint: '3–16 คน • นับถอยหลังชี้เป้า',
    tag: 'โหวตฮาทั้งโต๊ะ',
    accent: '#10b981',
    softBg: 'var(--accent-emerald-soft)',
  },
  {
    id: 'time-bomb',
    title: 'ระเบิดเวลาต่อคำ (Time Bomb)',
    subtitle:
      'ตอบคำตามหมวดหมู่แล้วรีบส่งมือถือให้คนถัดไปก่อนระเบิดจะดังตู้ม! ลุ้นระทึกด้วยเวลาระเบิดแบบสุ่ม',
    emoji: '💣',
    playersHint: '3–12 คน • ไหวพริบ & ลุ้นระทึก',
    tag: 'ตื่นเต้นสุดขีด',
    accent: '#fb923c',
    softBg: 'var(--accent-amber-soft)',
  },
  {
    id: 'party-wheel',
    title: 'วงล้อวัดดวง (Party Wheel)',
    subtitle:
      'หมุนวงล้อเสี่ยงทายบทลงโทษ หมุนสุ่มชื่อเพื่อนในวง หรือพิมพ์ช่องเองได้ตามใจชอบ!',
    emoji: '🎡',
    playersHint: '2–16 คน • ปรับช่องได้เอง',
    tag: 'วัดดวงล้วนๆ',
    accent: '#ffb703',
    softBg: 'var(--accent-amber-soft)',
  },
];

export const GameHub: React.FC<GameHubProps> = ({
  onSelectGame,
  onOpenPlayers,
  onOpenPunishment,
  onOpenRoomMode,
}) => {
  const { players, activePunishmentEmoji, activePunishmentText, noPointingRule } = useParty();

  const handleLaunch = (id: GameId) => {
    soundEngine.playTap();
    onSelectGame(id);
  };

  return (
    <div>
      {/* Multi-Phone Online Room Banner */}
      <section className="room-promo-card" aria-label="โหมดห้องเล่นบนมือถือทุกคน">
        <div className="room-promo-content">
          <div className="room-promo-badge">
            <Smartphone size={15} aria-hidden="true" />
            <span>ใหม่! โหมดห้องออนไลน์ ใส่เลขห้อง 4 หลัก</span>
          </div>
          <h2 className="room-promo-title">🌐 เล่นร่วมกันบนมือถือของทุกคนในวง!</h2>
          <p className="room-promo-desc">
            สร้างห้องรับเลข 4 หลักหรือสแกน QR ให้เพื่อนเข้าวงพร้อมกัน — สปายฟอลดูบทบาทลับบนจอมือถือตัวเองได้เลย,
            โหวตลับใครมีแนวโน้มสุด, และโยนระเบิดเวลาข้ามมือถือจริง!
          </p>
        </div>
        <div className="room-promo-actions">
          <button
            type="button"
            className="btn btn-cyan btn-lg"
            onClick={() => {
              soundEngine.playTap();
              onOpenRoomMode();
            }}
          >
            <Smartphone size={20} aria-hidden="true" />
            เข้าห้อง / สร้างห้อง 4 หลัก
          </button>
        </div>
      </section>

      {/* Flagship Hero: OHANA Card Game */}
      <section className="hub-hero" aria-label="เกมแนะนำประจำวง ไพ่โอฮาน่า">
        <div className="hub-hero-grid">
          <div>
            <span className="eyebrow-badge">
              <Sparkles size={14} aria-hidden="true" />
              เกมยอดฮิตอันดับ 1 ประจำวง
            </span>
            <h1 className="hero-title">🃏 เกมไพ่โอฮาน่า (OHANA Card Game)</h1>
            <p className="hero-desc">
              ผลัดกันจั่วไพ่ 52 ใบทีละใบแล้วทำตามกติกาสุดปั่น! ครบทุกใบตั้งแต่ A โดนคนเดียว, 5
              ห้าเฮฮาทั้งวง, J จับหน้า, Q แหม่มเพื่อนไม่คบ ยัน K ตั้งกฎเหล็กประจำวง —
              พร้อมตัวช่วยสุ่มโจทย์ดวล/มินิเกม และแก้ไขกติกาได้เอง!
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => handleLaunch('ohana')}
              >
                🃏 เริ่มจั่วไพ่โอฮาน่าเลย!
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenPlayers}>
                <Users size={18} aria-hidden="true" />
                ตั้งชื่อเพื่อน ({players.length} คน)
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenPunishment}>
                {activePunishmentEmoji} โหมด: {activePunishmentText}
              </button>
            </div>
          </div>

          <div className="hero-card-fan" aria-hidden="true">
            <div className="mini-poker-card is-red card-left">
              <span>Q♥</span>
              <span style={{ fontSize: '2.2rem', textAlign: 'center' }}>♥</span>
              <span style={{ fontSize: '0.7rem', textAlign: 'center' }}>เพื่อนไม่คบ</span>
            </div>
            <div className="mini-poker-card card-mid">
              <span>K♠</span>
              <span style={{ fontSize: '2.5rem', textAlign: 'center' }}>👑</span>
              <span style={{ fontSize: '0.72rem', textAlign: 'center' }}>ตั้งกฎเหล็ก</span>
            </div>
            <div className="mini-poker-card is-red card-right">
              <span>J♦</span>
              <span style={{ fontSize: '2.2rem', textAlign: 'center' }}>♦</span>
              <span style={{ fontSize: '0.7rem', textAlign: 'center' }}>จับหน้า!</span>
            </div>
          </div>
        </div>
      </section>

      {/* Active Party Table Bar */}
      <div className="active-rules-strip" style={{ marginBlockEnd: '1.5rem' }}>
        <span className="rule-chip rule-chip-amber">
          {activePunishmentEmoji} บทลงโทษวง: {activePunishmentText}
        </span>
        <span className="rule-chip">
          👥 ในวงตอนนี้: {players.map((p) => `${p.avatar}${p.name}`).join(' · ')}
        </span>
        {noPointingRule ? (
          <span className="rule-chip rule-chip-danger">🚫 กฎเสริม: ห้ามชี้นิ้วตลอดเกม!</span>
        ) : null}
      </div>

      {/* Multi-Game Party Catalog */}
      <div className="section-heading">
        <h2>🎉 รวมเกมวงเหล้า &amp; ปาร์ตี้ทั้งหมด (7 เกม)</h2>
        <span>วางมือถือกลางวงหรือส่งวนกันเล่นได้เลย</span>
      </div>

      <div className="games-grid">
        {PARTY_GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            className="game-tile"
            style={
              {
                '--tile-accent': game.accent,
                '--tile-soft': game.softBg,
              } as React.CSSProperties
            }
            onClick={() => handleLaunch(game.id)}
          >
            <div className="game-tile-head">
              <span className="game-tile-icon" aria-hidden="true">
                {game.emoji}
              </span>
              <span className="game-tile-tag">{game.tag}</span>
            </div>
            <h3 className="game-tile-title">{game.title}</h3>
            <p className="game-tile-desc">{game.subtitle}</p>
            <div className="game-tile-foot">
              <span>{game.playersHint}</span>
              <span className="game-tile-cta">เข้าเล่น →</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
