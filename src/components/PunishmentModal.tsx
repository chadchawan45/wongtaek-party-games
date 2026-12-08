import React from 'react';
import { Ban } from 'lucide-react';
import { PUNISHMENT_PRESETS, useParty } from '../context/PartyContext';
import { PunishmentIcon } from './PartyGraphics';
import { NativeDialog } from './NativeDialog';
import { soundEngine } from '../utils/sound';

interface PunishmentModalProps {
  open: boolean;
  onClose: () => void;
}

export const PunishmentModal: React.FC<PunishmentModalProps> = ({ open, onClose }) => {
  const {
    punishment,
    setPunishmentPreset,
    setCustomPunishmentText,
    noPointingRule,
    toggleNoPointingRule,
  } = useParty();

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="ตั้งค่าบทลงโทษ & กฎประจำวง"
      footer={
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          บันทึกและลุยต่อ
        </button>
      }
    >
      <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
        เลือกบทลงโทษของวงให้เรียบร้อย จะสายดื่ม น้ำเปล่า หรือทาแป้งหน้าขาวก็ปรับได้ตลอด
      </p>

      <div style={{ display: 'grid', gap: '0.5rem', marginBlockEnd: '1rem' }}>
        {PUNISHMENT_PRESETS.map((item) => {
          const isSelected = punishment.preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playTap();
                setPunishmentPreset(item.id);
              }}
              aria-pressed={isSelected}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                border: isSelected
                  ? '2px solid var(--accent-amber)'
                  : '1px solid var(--border-subtle)',
                background: isSelected ? 'var(--accent-amber-soft)' : 'var(--bg-surface)',
                textAlign: 'start',
              }}
            >
              <span
                className="vector-avatar"
                style={{
                  inlineSize: '2.25rem',
                  blockSize: '2.25rem',
                  background: isSelected
                    ? 'linear-gradient(135deg, #ffb703, #f48c06)'
                    : 'rgba(255,255,255,0.08)',
                  color: isSelected ? '#160d00' : 'var(--text-primary)',
                }}
              >
                <PunishmentIcon preset={item.id} size={18} />
              </span>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.98rem' }}>
                  {item.label}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {item.shortAction}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {punishment.preset === 'custom' ? (
        <div style={{ marginBlockEnd: '1rem' }}>
          <label
            htmlFor="custom-punishment-input"
            style={{ display: 'block', fontSize: '0.85rem', marginBlockEnd: '0.35rem' }}
          >
            ระบุบทลงโทษประจำวงของคุณ:
          </label>
          <input
            id="custom-punishment-input"
            type="text"
            className="text-input"
            placeholder="เช่น กินมะนาว 1 ซีก / ป้ายลิปสติก / ดื่มโซดา..."
            value={punishment.customText}
            onChange={(e) => setCustomPunishmentText(e.target.value)}
          />
        </div>
      ) : null}

      <div
        style={{
          padding: '0.8rem 0.9rem',
          borderRadius: 'var(--radius-md)',
          background: noPointingRule ? 'var(--accent-rose-soft)' : 'var(--bg-surface)',
          border: noPointingRule
            ? '1px solid rgba(255, 59, 127, 0.5)'
            : '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Ban size={18} color="#ff7ab0" aria-hidden="true" />
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem' }}>
              กฎเสริม: ห้ามชี้นิ้วตลอดเกม
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              ใครเผลอชี้นิ้วใส่เพื่อน โดนทำโทษทันที
            </div>
          </div>
        </div>
        <button
          type="button"
          className={`btn btn-sm ${noPointingRule ? 'btn-rose' : 'btn-secondary'}`}
          aria-pressed={noPointingRule}
          onClick={() => {
            soundEngine.playTap();
            toggleNoPointingRule();
          }}
        >
          {noPointingRule ? 'เปิด' : 'ปิด'}
        </button>
      </div>
    </NativeDialog>
  );
};
