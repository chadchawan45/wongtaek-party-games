import React from 'react';
import { PUNISHMENT_PRESETS, useParty } from '../context/PartyContext';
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
      title="⚖️ ตั้งค่าบทลงโทษ & กฎประจำวง"
      footer={
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          บันทึกและลุยต่อ!
        </button>
      }
    >
      <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
        ตกลงบทลงโทษของวงให้เรียบร้อยก่อนเริ่มเกม จะสายดื่ม น้ำเปล่า หรือทาแป้งสไตล์โอฮาน่าก็เลือกได้หมด!
      </p>

      <div style={{ display: 'grid', gap: '0.55rem', marginBlockEnd: '1rem' }}>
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
                alignItems: 'flex-start',
                gap: '0.75rem',
                padding: '0.8rem 0.95rem',
                borderRadius: 'var(--radius-md)',
                border: isSelected
                  ? '2px solid var(--accent-amber)'
                  : '1px solid var(--border-subtle)',
                background: isSelected ? 'var(--accent-amber-soft)' : 'var(--bg-surface)',
                textAlign: 'start',
              }}
            >
              <span style={{ fontSize: '1.5rem', lineHeight: 1.1 }} aria-hidden="true">
                {item.emoji}
              </span>
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: '1rem',
                    color: 'var(--text-primary)',
                  }}
                >
                  {item.label}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {item.description}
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
            placeholder="เช่น กินมะนาว 1 ซีก / ป้ายลิปสติก / ดื่มโซดา 1 แก้ว..."
            value={punishment.customText}
            onChange={(e) => setCustomPunishmentText(e.target.value)}
          />
        </div>
      ) : null}

      <div
        style={{
          padding: '0.85rem 1rem',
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
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>
            🚫 กฎเสริมยอดฮิต: ห้ามชี้นิ้วตลอดเกม
          </div>
          <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
            ใครเผลอชี้นิ้วใส่เพื่อน ให้โดนทำโทษทันที (ใช้ศอกหรือพยักหน้าแทน!)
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
          {noPointingRule ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>
    </NativeDialog>
  );
};
