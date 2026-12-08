import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Crown,
  ExternalLink,
  KeyRound,
  Layers,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useVip } from '../context/VipContext';
import { NativeDialog } from './NativeDialog';

const STRIPE_VIP_URL = (import.meta.env.VITE_STRIPE_VIP_URL as string | undefined) ?? '';
const SUPPORT_CONTACT =
  (import.meta.env.VITE_SUPPORT_CONTACT as string | undefined) ?? 'LINE / ช่องทางติดต่อผู้ดูแลเว็บ';

export const VipModal: React.FC = () => {
  const { isVip, vipModalOpen, vipReason, siteConfig, closeVipModal, redeemCode, deactivateVip } =
    useVip();
  const stripeUrl = siteConfig.stripeVipUrl.trim() || STRIPE_VIP_URL;
  const supportContact = siteConfig.supportContact.trim() || SUPPORT_CONTACT;
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const result = await redeemCode(codeInput);
    setSubmitting(false);
    if (result.ok) {
      setCodeInput('');
      setJustUnlocked(true);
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
              {justUnlocked ? 'ปลดล็อก VIP เรียบร้อยแล้ว!' : 'สถานะของคุณ: VIP วงแตก'}
            </strong>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              ปลดล็อก {siteConfig.vipQuestionLimit} คำถามต่อรอบ, เพิ่มสมาชิกได้สูงสุด{' '}
              {siteConfig.vipMaxPlayers} คน และซ่อนโฆษณาทั้งหมดแล้ว ขอบคุณที่สนับสนุนครับ!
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

            {/* Automated Checkout Link (when Stripe/PromptPay link is configured) */}
            {stripeUrl ? (
              <a
                href={stripeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-lg btn-block"
                style={{ textDecoration: 'none' }}
              >
                <Crown size={18} aria-hidden="true" />
                <span>สมัคร VIP ผ่าน PromptPay / บัตร</span>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            ) : (
              <div
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                }}
              >
                ติดต่อรับรหัสปลดล็อก VIP ผ่าน <strong>{supportContact}</strong> แล้วนำรหัสมากรอกด้านล่างได้เลย
              </div>
            )}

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
