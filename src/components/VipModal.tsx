import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Crown,
  KeyRound,
  Layers,
  PlusCircle,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useVip } from '../context/VipContext';
import { CopyButton } from './CopyButton';
import { NativeDialog } from './NativeDialog';
import { soundEngine } from '../utils/sound';

interface VipModalProps {
  onOpenVipStore: () => void;
}

function formatExpiryLabel(iso: string | null): string {
  if (!iso) return 'สมาชิก VIP ถาวร (ไม่มีวันหมดอายุ)';
  try {
    return `ใช้งานได้ถึง ${new Intl.DateTimeFormat('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))}`;
  } catch {
    return iso;
  }
}

export const VipModal: React.FC<VipModalProps> = ({ onOpenVipStore }) => {
  const {
    isVip,
    vipCode,
    vipLabel,
    vipExpiresAt,
    vipModalOpen,
    vipReason,
    siteConfig,
    closeVipModal,
    redeemCode,
    deactivateVip,
  } = useVip();
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [justTransferred, setJustTransferred] = useState(false);

  const enabledPlans = siteConfig.plans.filter((p) => p.enabled);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const result = await redeemCode(codeInput);
    setSubmitting(false);
    if (result.ok) {
      setCodeInput('');
      setJustUnlocked(true);
      setJustTransferred(Boolean(result.transferred));
    } else {
      setErrorMsg(result.message ?? 'รหัสไม่ถูกต้อง');
    }
  };

  return (
    <NativeDialog
      open={vipModalOpen}
      onClose={() => {
        setErrorMsg(null);
        setJustUnlocked(false);
        closeVipModal();
      }}
      title="แพ็ก VIP วงแตก"
      footer={
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setErrorMsg(null);
            setJustUnlocked(false);
            closeVipModal();
          }}
        >
          ปิดหน้าต่าง
        </button>
      }
    >
      <div style={{ display: 'grid', gap: '1rem' }}>
        {vipReason && !isVip ? (
          <div className="rule-chip rule-chip-amber" style={{ whiteSpace: 'normal', padding: '0.55rem 0.85rem' }}>
            <Crown size={15} aria-hidden="true" />
            <span>{vipReason}</span>
          </div>
        ) : null}

        {isVip ? (
          <div
            style={{
              padding: '1.1rem',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--accent-amber-soft)',
              border: '1.5px solid var(--accent-amber)',
              textAlign: 'center',
              display: 'grid',
              gap: '0.5rem',
              justifyItems: 'center',
            }}
          >
            <span
              className="vector-avatar"
              style={{
                inlineSize: '3.2rem',
                blockSize: '3.2rem',
                background: 'linear-gradient(135deg, #ffb703, #f48c06)',
                color: '#160d00',
              }}
            >
              <Crown size={24} aria-hidden="true" />
            </span>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
              {justUnlocked
                ? justTransferred
                  ? 'ย้ายสิทธิ์ VIP มาเครื่องนี้แล้ว!'
                  : 'ปลดล็อก VIP เรียบร้อยแล้ว!'
                : `สถานะของคุณ: ${vipLabel ?? 'VIP วงแตก'}`}
            </strong>
            <span className="rule-chip rule-chip-amber">{formatExpiryLabel(vipExpiresAt)}</span>
            {vipCode ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <code id="active-vip-code" style={{ fontWeight: 700, color: '#ffd166', fontSize: '0.92rem' }}>
                  {vipCode}
                </code>
                <CopyButton
                  targetId="active-vip-code"
                  label="คัดลอกรหัส"
                  className="btn btn-secondary btn-sm"
                />
              </div>
            ) : null}
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {justTransferred
                ? 'ระบบตัดสิทธิ์เครื่องเดิมอัตโนมัติแล้ว (1 รหัสใช้ได้ทีละ 1 เครื่อง)'
                : `ปลดล็อก ${siteConfig.vipQuestionLimit} คำถามต่อรอบ, เพิ่มสมาชิกได้สูงสุด ${siteConfig.vipMaxPlayers} คน · นำรหัสไปกรอกเครื่องใหม่เพื่อย้ายเครื่องได้`}
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}
              onClick={deactivateVip}
            >
              สลับกลับโหมดฟรี (สำหรับทดสอบ)
            </button>
          </div>
        ) : (
          <>
            {/* Perks List */}
            <div
              style={{
                padding: '0.95rem',
                borderRadius: 'var(--radius-lg)',
                background:
                  'radial-gradient(circle at 90% 10%, rgba(255,183,3,0.18), transparent 55%), var(--bg-surface)',
                border: '1px solid rgba(255, 183, 3, 0.35)',
                display: 'grid',
                gap: '0.6rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.45rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: '#ffd166' }}>
                  <Crown size={17} aria-hidden="true" />
                  <span>สิทธิพิเศษสมาชิก VIP</span>
                </span>
                {siteConfig.vipPriceText ? (
                  <span className="rule-chip rule-chip-amber" style={{ fontSize: '0.78rem' }}>
                    {siteConfig.vipPriceText}
                  </span>
                ) : null}
              </div>
              <ul style={{ margin: 0, paddingInlineStart: '0.1rem', listStyle: 'none', display: 'grid', gap: '0.45rem', fontSize: '0.9rem' }}>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Layers size={15} color="#ffd166" aria-hidden="true" />
                  <span>
                    เพิ่มโควตาคำถามเป็น <strong>{siteConfig.vipQuestionLimit} คำถามต่อรอบ</strong>{' '}
                    (ฟรี {siteConfig.freeQuestionLimit} ข้อ)
                  </span>
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Users size={15} color="#22d3ee" aria-hidden="true" />
                  <span>
                    เพิ่มสมาชิกในวงและห้องออนไลน์ได้ <strong>สูงสุด {siteConfig.vipMaxPlayers} คน</strong>{' '}
                    (ฟรี {siteConfig.freeMaxPlayers} คน)
                  </span>
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <PlusCircle size={15} color="#ff5c93" aria-hidden="true" />
                  <span><strong>เพิ่มโจทย์ &amp; ประโยคลงกองเอง</strong> แอบยัดคำถามเฉพาะวงได้ไม่จำกัด</span>
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldCheck size={15} color="#34d399" aria-hidden="true" />
                  <span><strong>ปิดโฆษณาทั้งหมด</strong> หน้าจอโล่งเล่นลื่นทุกเกม</span>
                </li>
              </ul>
            </div>

            {/* 4-Tier Mini Price Strip + Go to Auto Wallet Checkout Button */}
            <div style={{ display: 'grid', gap: '0.55rem' }}>
              <div className="vip-mini-prices">
                {enabledPlans.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="vip-mini-price-pill"
                    onClick={() => {
                      soundEngine.playTap();
                      closeVipModal();
                      onOpenVipStore();
                    }}
                  >
                    <span>{p.name.replace(/^VIP\s*/, '')}</span>
                    <strong>{p.price}.-</strong>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => {
                  soundEngine.playTap();
                  closeVipModal();
                  onOpenVipStore();
                }}
              >
                <Wallet size={18} aria-hidden="true" />
                <span>ชำระผ่านวอเล็ท / พร้อมเพย์ (รับรหัสออโต้)</span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>

            {/* Redeem VIP Code Form */}
            <form onSubmit={handleRedeem} style={{ display: 'grid', gap: '0.55rem' }}>
              <label
                htmlFor="vip-code-input"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.88rem' }}
              >
                <KeyRound size={15} aria-hidden="true" />
                มีรหัสปลดล็อก VIP แล้ว? กรอกที่นี่:
              </label>
              <div className="field-row">
                <input
                  id="vip-code-input"
                  type="text"
                  className="text-input"
                  placeholder="กรอกรหัส VIP..."
                  value={codeInput}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setCodeInput(e.target.value.toUpperCase());
                  }}
                  autoCapitalize="characters"
                  maxLength={32}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={submitting || !codeInput.trim()}
                >
                  <Check size={16} aria-hidden="true" />
                  ยืนยัน
                </button>
              </div>
              {errorMsg ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#ff8cb7', fontSize: '0.82rem' }}>
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}
            </form>
          </>
        )}
      </div>
    </NativeDialog>
  );
};
