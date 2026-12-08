import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Dices,
  Play,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import type { GameId } from '../types/party';
import { CARD_RANKS, DEFAULT_OHANA_RULES } from '../data/ohanaData';
import { SPYFALL_LOCATIONS } from '../data/spyfallData';
import { DEFAULT_TRUTH_OR_DARE } from '../data/truthOrDareData';
import { DEFAULT_NEVER_PROMPTS } from '../data/neverHaveIEverData';
import { MOST_LIKELY_PROMPTS } from '../data/mostLikelyData';
import { TIME_BOMB_CATEGORIES } from '../data/timeBombData';
import { DEFAULT_PUNISHMENT_SLICES } from '../data/wheelData';
import { soundEngine } from '../utils/sound';

type PlayableGameId = Exclude<GameId, 'hub'>;

interface GamePreviewSpec {
  id: PlayableGameId;
  shortLabel: string;
  title: string;
  tagline: string;
  art: string;
  accent: string;
  players: string;
  duration: string;
  sampleLabel: string;
  highlights: string[];
}

const PREVIEW_SPECS: GamePreviewSpec[] = [
  {
    id: 'ohana',
    shortLabel: 'ไพ่วงแตก',
    title: "ไพ่วงแตก (King's Cup)",
    tagline: 'จั่วไพ่ 52 ใบทีละใบ ทำตามกติกา A–K สุดปั่นประจำวงเหล้า',
    art: '/art/kings-cup.jpg',
    accent: '#ffb703',
    players: '3–16 คน',
    duration: '10–20 นาที',
    sampleLabel: 'ตัวอย่างหน้าไพ่จริง',
    highlights: [
      'ครบ 13 กติกา A–K พร้อมตัวช่วยสุ่มหัวข้อดวลและตั้งกฎไพ่คิง',
      'รู้ลำดับคนนั่งซ้าย (ไพ่ 4) และขวา (ไพ่ 6) อัตโนมัติ',
      'ปรับแก้กติกาแต่ละใบและบทลงโทษ (ดื่มน้ำ/สควอท/หมดแก้ว) ได้เอง',
    ],
  },
  {
    id: 'spyfall',
    shortLabel: 'สายลับในวง',
    title: 'สายลับในวง (Find the Spy)',
    tagline: 'ทุกคนรู้สถานที่ลับยกเว้นสายลับ ถามจับพิรุธก่อนหมดเวลา!',
    art: '/art/spy-hunt.jpg',
    accent: '#22d3ee',
    players: '3–12 คน',
    duration: '5–8 นาที',
    sampleLabel: 'ตัวอย่างการ์ดสถานที่ลับ',
    highlights: [
      'สถานที่ไทยสุดฮา เช่น ร้านหมูกระทะ คาราโอเกะ ตลาดนัดกลางคืน',
      'โหมดห้อง 4 หลักแจกบทบาทลับแยกบนมือถือแต่ละเครื่อง ไม่ต้องส่งวน',
      'มีตารางสถานที่ให้ติ๊กตัดช้อยส์และนาฬิกานับถอยหลังพร้อมเสียงเตือน',
    ],
  },
  {
    id: 'truth-or-dare',
    shortLabel: 'กล้าหรือท้า',
    title: 'กล้าหรือท้า (Truth or Dare)',
    tagline: 'ตอบความจริงสุดจี๊ด หรือทำคำท้าสุดปั่น ไม่กล้ารับบทลงโทษ!',
    art: '/art/truth-dare.jpg',
    accent: '#ff3b7f',
    players: '2–16 คน',
    duration: 'เล่นยาวตามใจ',
    sampleLabel: 'ตัวอย่างโจทย์จริงในกอง',
    highlights: [
      'ปลดล็อกครบ 3 ระดับ: สายฮาเบาๆ, สายปั่นวงเหล้า และสายแซ่บ 18+',
      'เลือกได้ทั้งแบบสุ่มคนโดนแบบลุ้นๆ หรือวนรอบวงตามลำดับ',
      'สมาชิก VIP ขยายคลังเป็น 50 ข้อ และแอบยัดโจทย์เองลงกองได้',
    ],
  },
  {
    id: 'never-have-i-ever',
    shortLabel: 'ไม่เคย...เลย',
    title: 'ไม่เคย...เลย (Never Have I Ever)',
    tagline: 'เปิดประโยคแฉความลับทีละข้อ ใครเคยทำต้องสารภาพแล้วรับโทษ!',
    art: '/art/never-ever.jpg',
    accent: '#a855f7',
    players: '3–16 คน',
    duration: '10–15 นาที',
    sampleLabel: 'ตัวอย่างประโยคแฉจริง',
    highlights: [
      'รวมหมวดปาร์ตี้ ความรัก เรื่องเปิ่นๆ และแซ่บ 18+ เลือกกรองได้',
      'ในโหมดห้อง 4 หลักทุกคนกดปุ่ม "ฉันเคย!" สดๆ บนมือถือโชว์ชื่อทั้งวง',
      'นับยอดโดนลงโทษของเพื่อนแต่ละคนให้อัตโนมัติ',
    ],
  },
  {
    id: 'most-likely',
    shortLabel: 'ใครมีแนวโน้มสุด',
    title: 'ใครมีแนวโน้มสุด (Most Likely To)',
    tagline: 'นับ 3-2-1 โหวตหาเพื่อนที่ตรงกับประโยคนั้นที่สุดในวง!',
    art: '/art/most-likely.jpg',
    accent: '#10b981',
    players: '3–16 คน',
    duration: '10 นาที',
    sampleLabel: 'ตัวอย่างคำถามโหวตจริง',
    highlights: [
      'มีปุ่มนับถอยหลัง 3-2-1 พร้อมเสียงติ๊กให้ชี้หรือตะโกนพร้อมกัน',
      'โหมดห้อง 4 หลักรองรับ "โหวตลับบนมือถือ" แล้วเฉลยกราฟคะแนนสด',
      'รองรับกฎห้ามชี้นิ้วตลอดวงเพื่อป้องกันหลุดโดนลงโทษเพิ่ม',
    ],
  },
  {
    id: 'time-bomb',
    shortLabel: 'ระเบิดเวลา',
    title: 'ระเบิดเวลา (Time Bomb)',
    tagline: 'ตอบคำศัพท์ตามหมวดให้ไวแล้วรีบโยนต่อก่อนระเบิดจะดังตู้ม!',
    art: '/art/time-bomb.jpg',
    accent: '#fb923c',
    players: '3–16 คน',
    duration: '1–2 นาที/รอบ',
    sampleLabel: 'ตัวอย่างหมวดหมู่คำจริง',
    highlights: [
      'สุ่มเวลาจุดชนวนแบบลับพร้อมเสียงติ๊กเร่งจังหวะให้หัวใจเต้นแรง',
      'เลือกความยาวเวลาได้ 3 ระดับ (สั้น / ปกติ / ยาว)',
      'ในโหมดห้อง 4 หลักโยนระเบิดข้ามหน้าจอมือถือเพื่อนแบบเรียลไทม์',
    ],
  },
  {
    id: 'party-wheel',
    shortLabel: 'วงล้อวัดดวง',
    title: 'วงล้อวัดดวง (Party Wheel)',
    tagline: 'หมุนวงล้อสุ่มบทลงโทษ สุ่มคนโดน หรือพิมพ์ช่องเองได้อิสระ',
    art: '/art/party-wheel.jpg',
    accent: '#ffb703',
    players: '2–16 คน',
    duration: '5 นาที',
    sampleLabel: 'ตัวอย่างช่องบนวงล้อ',
    highlights: [
      'สลับได้ 3 โหมดทันที: วงล้อบทลงโทษ, สุ่มชื่อเพื่อนในวง, หรือกำหนดเอง',
      'เพิ่ม/ลบช่องเองได้สูงสุด 14 ช่อง พร้อมเสียงติ๊กและเอฟเฟกต์ตอนหยุด',
      'โหมดห้อง 4 หลักหมุนพร้อมกันและหยุดตรงช่องเดียวกันทุกเครื่อง',
    ],
  },
];

function getSampleText(gameId: PlayableGameId, step: number): { title?: string; body: string } {
  switch (gameId) {
    case 'ohana': {
      const rank = CARD_RANKS[step % CARD_RANKS.length];
      const rule = DEFAULT_OHANA_RULES[rank];
      return { title: `ไพ่ ${rank} · ${rule.title}`, body: rule.description };
    }
    case 'spyfall': {
      const loc = SPYFALL_LOCATIONS[step % SPYFALL_LOCATIONS.length];
      const sampleRole = loc.roles[step % loc.roles.length];
      return {
        title: `สถานที่ลับ: ${loc.name}`,
        body: `บทบาทชาวบ้าน เช่น "${sampleRole}" — ส่วนสายลับ (SPY) จะไม่เห็นชื่อสถานที่นี้!`,
      };
    }
    case 'truth-or-dare': {
      const item = DEFAULT_TRUTH_OR_DARE[step % DEFAULT_TRUTH_OR_DARE.length];
      return {
        title: item.type === 'truth' ? 'กล้า (TRUTH)' : 'ท้า (DARE)',
        body: item.text,
      };
    }
    case 'never-have-i-ever': {
      const item = DEFAULT_NEVER_PROMPTS[step % DEFAULT_NEVER_PROMPTS.length];
      return { body: item.text };
    }
    case 'most-likely': {
      const item = MOST_LIKELY_PROMPTS[step % MOST_LIKELY_PROMPTS.length];
      return { body: item.text };
    }
    case 'time-bomb': {
      const cat = TIME_BOMB_CATEGORIES[step % TIME_BOMB_CATEGORIES.length];
      return { title: 'หมวดหมู่คำต้องตอบ', body: cat };
    }
    case 'party-wheel': {
      const slice = DEFAULT_PUNISHMENT_SLICES[step % DEFAULT_PUNISHMENT_SLICES.length];
      return { title: 'วงล้อหยุดที่...', body: slice.label };
    }
  }
}

interface GamePreviewShowcaseProps {
  onSelectGame: (game: GameId) => void;
  onOpenRoomMode: () => void;
}

export const GamePreviewShowcase: React.FC<GamePreviewShowcaseProps> = ({
  onSelectGame,
  onOpenRoomMode,
}) => {
  const [selectedId, setSelectedId] = useState<PlayableGameId>('ohana');
  const [sampleSteps, setSampleSteps] = useState<Record<PlayableGameId, number>>({
    ohana: 0,
    spyfall: 0,
    'truth-or-dare': 4,
    'never-have-i-ever': 2,
    'most-likely': 1,
    'time-bomb': 0,
    'party-wheel': 0,
  });

  const tabRefs = useRef<Partial<Record<PlayableGameId, HTMLButtonElement | null>>>({});

  const activeSpec = PREVIEW_SPECS.find((s) => s.id === selectedId) ?? PREVIEW_SPECS[0];
  const sample = getSampleText(activeSpec.id, sampleSteps[activeSpec.id] ?? 0);

  const selectGameTab = (id: PlayableGameId) => {
    soundEngine.playTap();
    setSelectedId(id);
    tabRefs.current[id]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let targetIdx: number | null = null;
    if (e.key === 'ArrowRight') targetIdx = (idx + 1) % PREVIEW_SPECS.length;
    else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + PREVIEW_SPECS.length) % PREVIEW_SPECS.length;
    else if (e.key === 'Home') targetIdx = 0;
    else if (e.key === 'End') targetIdx = PREVIEW_SPECS.length - 1;
    if (targetIdx !== null) {
      e.preventDefault();
      const nextId = PREVIEW_SPECS[targetIdx].id;
      selectGameTab(nextId);
      tabRefs.current[nextId]?.focus();
    }
  };

  const cycleSample = () => {
    soundEngine.playCardFlip();
    setSampleSteps((prev) => ({
      ...prev,
      [activeSpec.id]: (prev[activeSpec.id] ?? 0) + 1,
    }));
  };

  return (
    <section className="preview-section" aria-labelledby="preview-showcase-heading">
      <div className="preview-section-head">
        <div>
          <span className="rule-chip rule-chip-amber" style={{ marginBlockEnd: '0.35rem' }}>
            <Sparkles size={13} aria-hidden="true" />
            ลองดูก่อนเริ่มวง
          </span>
          <h2 id="preview-showcase-heading" className="preview-section-title">
            พรีวิวตัวอย่างครบทั้ง 7 เกม
          </h2>
          <p className="preview-section-sub">
            แตะเลือกแต่ละเกมเพื่อดูวิธีเล่นย่อ และลองสุ่มดูตัวอย่างไพ่หรือคำถามจริงก่อนเปิดวงได้เลย
          </p>
        </div>
      </div>

      {/* Single-row scrollable accessible tablist */}
      <div role="tablist" aria-label="เลือกดูพรีวิวแต่ละเกม" className="admin-tablist preview-tablist">
        {PREVIEW_SPECS.map((spec, idx) => {
          const selected = spec.id === selectedId;
          return (
            <button
              key={spec.id}
              ref={(el) => {
                tabRefs.current[spec.id] = el;
              }}
              type="button"
              role="tab"
              id={`preview-tab-${spec.id}`}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className="admin-tab-btn"
              onClick={() => selectGameTab(spec.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <span>{spec.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Preview Stage Card */}
      <div
        role="tabpanel"
        aria-labelledby={`preview-tab-${activeSpec.id}`}
        className="surface-card preview-stage-card"
        style={{ '--preview-accent': activeSpec.accent } as React.CSSProperties}
      >
        <div className="preview-stage-grid">
          {/* Left: Artwork + Live Interactive Sample Box */}
          <div className="preview-visual-col">
            <div className="preview-hero-row">
              <img
                src={activeSpec.art}
                alt={activeSpec.title}
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="preview-art-thumb"
              />
              <div style={{ minInlineSize: 0 }}>
                <h3 className="preview-game-title">{activeSpec.title}</h3>
                <p className="preview-game-tagline">{activeSpec.tagline}</p>
              </div>
            </div>

            <div className="pill-group">
              <span className="rule-chip">
                <Users size={13} aria-hidden="true" /> {activeSpec.players}
              </span>
              <span className="rule-chip">
                <Clock size={13} aria-hidden="true" /> {activeSpec.duration}
              </span>
              <span className="rule-chip rule-chip-cyan">
                <Smartphone size={13} aria-hidden="true" /> เล่นได้ทั้ง 1 เครื่อง &amp; หลายเครื่อง
              </span>
            </div>

            {/* Interactive Sample Box */}
            <div className="preview-sample-box">
              <div className="preview-sample-head">
                <span className="preview-sample-label">{activeSpec.sampleLabel}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={cycleSample}>
                  <Dices size={14} aria-hidden="true" /> สุ่มตัวอย่างอื่น
                </button>
              </div>
              {sample.title ? <strong className="preview-sample-title">{sample.title}</strong> : null}
              <p className="preview-sample-body">&ldquo;{sample.body}&rdquo;</p>
            </div>
          </div>

          {/* Right: Highlights + Direct Launch Buttons */}
          <div className="preview-info-col">
            <strong className="preview-highlights-heading">จุดเด่นของเกมนี้</strong>
            <ul className="preview-highlights-list">
              {activeSpec.highlights.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={16} color="#34d399" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="preview-cta-stack">
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => {
                  soundEngine.playTap();
                  onSelectGame(activeSpec.id);
                }}
              >
                <Play size={18} aria-hidden="true" />
                <span>เริ่มเล่น {activeSpec.shortLabel} เลย</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => {
                  soundEngine.playTap();
                  onOpenRoomMode();
                }}
              >
                <Smartphone size={16} aria-hidden="true" />
                <span>เปิดห้อง 4 หลักเล่นเกมนี้กับเพื่อน</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
