import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  Clock,
  Crown,
  Download,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Layers,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import type { OrderStatus, VipPlanId } from '../types/admin';
import { useVip } from '../context/VipContext';
import {
  buildPromptPayPayload,
  detectPromptPayType,
  formatPromptPayDisplay,
} from '../utils/promptPayQr';
import { CopyButton } from './CopyButton';
import { soundEngine } from '../utils/sound';

interface VipStorePageProps {
  onStartPlay: () => void;
}

interface ActiveOrderState {
  orderId: string;
  status: OrderStatus;
  planName: string;
  amount: number;
  vipCode: string | null;
  vipSessionToken?: string | null;
  vipExpiresAt: string | null;
  rejectReason: string | null;
}

const PENDING_ORDER_KEY = 'wongtaek_pending_vip_order_v1';

function formatThaiExpiry(iso: string | null): string {
  if (!iso) return 'ปลดล็อกถาวร (ไม่มีวันหมดอายุ)';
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

function compressSlipImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const maxSide = 1100;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function loadSavedPendingOrderId(): string | null {
  try {
    return sessionStorage.getItem(PENDING_ORDER_KEY);
  } catch {
    return null;
  }
}

export const VipStorePage: React.FC<VipStorePageProps> = ({ onStartPlay }) => {
  const {
    isVip,
    vipLabel,
    vipExpiresAt,
    siteConfig,
    autoVerifyEnabled,
    activateVipSession,
    redeemCode,
  } = useVip();

  const enabledPlans = useMemo(
    () => siteConfig.plans.filter((p) => p.enabled),
    [siteConfig.plans]
  );

  const [selectedPlanId, setSelectedPlanId] = useState<VipPlanId>('day1');
  const selectedPlan =
    enabledPlans.find((p) => p.id === selectedPlanId) ?? enabledPlans[0] ?? siteConfig.plans[0];

  const [qrState, setQrState] = useState<{ payload: string; url: string }>({ payload: '', url: '' });
  const [slipPreview, setSlipPreview] = useState<string>('');
  const [customerNote, setCustomerNote] = useState<string>('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveOrderState | null>(null);

  // Manual code redeem section
  const [manualCode, setManualCode] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const walletId = siteConfig.walletPromptPayId.trim();
  const walletType = detectPromptPayType(walletId);
  const promptPayPayload = useMemo(
    () => (walletId && selectedPlan ? buildPromptPayPayload(walletId, selectedPlan.price) : null),
    [walletId, selectedPlan]
  );

  const qrDataUrl =
    promptPayPayload && qrState.payload === promptPayPayload ? qrState.url : '';

  // Generate QR image whenever plan or wallet ID changes
  useEffect(() => {
    if (!promptPayPayload) return;
    let active = true;
    void QRCode.toDataURL(promptPayPayload, {
      width: 280,
      margin: 2,
      color: { dark: '#110b1c', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrState({ payload: promptPayPayload, url });
      })
      .catch(() => {
        if (active) setQrState({ payload: promptPayPayload, url: '' });
      });
    return () => {
      active = false;
    };
  }, [promptPayPayload]);

  // Restore any pending order from sessionStorage
  useEffect(() => {
    const savedId = loadSavedPendingOrderId();
    if (!savedId) return;
    let active = true;
    void fetch(`/api/vip/order/${encodeURIComponent(savedId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: (ActiveOrderState & { ok?: boolean }) | null) => {
        if (!active || !data || !data.ok) return;
        setActiveOrder(data);
        if (data.status === 'approved' && data.vipCode) {
          activateVipSession({
            code: data.vipCode,
            sessionToken: data.vipSessionToken ?? null,
            label: data.planName,
            expiresAt: data.vipExpiresAt,
          });
          try {
            sessionStorage.removeItem(PENDING_ORDER_KEY);
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {
        // Ignore
      });
    return () => {
      active = false;
    };
  }, [activateVipSession]);

  // Poll pending order every 4s until admin approves or rejects
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'pending') return;
    const interval = window.setInterval(() => {
      void fetch(`/api/vip/order/${encodeURIComponent(activeOrder.orderId)}`, {
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: (ActiveOrderState & { ok?: boolean }) | null) => {
          if (!data || !data.ok) return;
          setActiveOrder(data);
          if (data.status === 'approved') {
            activateVipSession({
              code: data.vipCode,
              sessionToken: data.vipSessionToken ?? null,
              label: data.planName,
              expiresAt: data.vipExpiresAt,
            });
            try {
              sessionStorage.removeItem(PENDING_ORDER_KEY);
            } catch {
              // Ignore
            }
          } else if (data.status === 'rejected') {
            try {
              sessionStorage.removeItem(PENDING_ORDER_KEY);
            } catch {
              // Ignore
            }
          }
        })
        .catch(() => {
          // Ignore transient network errors
        });
    }, 4000);
    return () => window.clearInterval(interval);
  }, [activeOrder, activateVipSession]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOrderError(null);
    try {
      const compressed = await compressSlipImage(file);
      setSlipPreview(compressed);
      soundEngine.playTap();
    } catch (err) {
      setOrderError((err as Error).message || 'อ่านรูปสลิปไม่สำเร็จ');
    }
  };

  const handleSubmitSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !slipPreview) return;
    setOrderError(null);
    setSubmittingOrder(true);
    try {
      const res = await fetch('/api/vip/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan.id,
          slipDataUrl: slipPreview,
          customerNote: customerNote.trim(),
        }),
      });
      const data = (await res.json()) as Partial<ActiveOrderState> & {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.orderId) {
        setOrderError(data.message ?? 'ส่งสลิปไม่สำเร็จ กรุณาลองใหม่');
        return;
      }

      const nextOrder: ActiveOrderState = {
        orderId: data.orderId,
        status: data.status ?? 'pending',
        planName: data.planName ?? selectedPlan.name,
        amount: data.amount ?? selectedPlan.price,
        vipCode: data.vipCode ?? null,
        vipSessionToken: data.vipSessionToken ?? null,
        vipExpiresAt: data.vipExpiresAt ?? null,
        rejectReason: data.rejectReason ?? null,
      };
      setActiveOrder(nextOrder);
      setSlipPreview('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (nextOrder.status === 'approved') {
        activateVipSession({
          code: nextOrder.vipCode,
          sessionToken: nextOrder.vipSessionToken ?? null,
          label: nextOrder.planName,
          expiresAt: nextOrder.vipExpiresAt,
        });
      } else {
        try {
          sessionStorage.setItem(PENDING_ORDER_KEY, nextOrder.orderId);
        } catch {
          // Ignore
        }
        soundEngine.playTap();
      }
    } catch {
      setOrderError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleManualRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemError(null);
    setRedeemBusy(true);
    const res = await redeemCode(manualCode);
    setRedeemBusy(false);
    if (res.ok) {
      setManualCode('');
    } else {
      setRedeemError(res.message ?? 'รหัสไม่ถูกต้อง');
    }
  };

  return (
    <div className="vip-store-page">
      {/* Hero Header */}
      <section className="surface-card vip-store-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span
            className="vector-avatar"
            style={{
              inlineSize: '3rem',
              blockSize: '3rem',
              background: 'linear-gradient(135deg, #ffc42c, #f48c06)',
              color: '#160d00',
            }}
          >
            <Crown size={24} aria-hidden="true" />
          </span>
          <div>
            <h1 className="game-page-title">อัปเกรด VIP วงแตก</h1>
            <p className="game-page-sub">
              ชำระผ่าน TrueMoney Wallet / พร้อมเพย์ รับรหัสปลดล็อกอัตโนมัติ
            </p>
          </div>
        </div>

        <ul className="vip-perks-compact">
          <li>
            <Layers size={14} color="#ffd166" aria-hidden="true" />
            <span>
              เพิ่มเป็น <strong>{siteConfig.vipQuestionLimit} คำถาม/รอบ</strong> (ฟรี{' '}
              {siteConfig.freeQuestionLimit} ข้อ)
            </span>
          </li>
          <li>
            <Users size={14} color="#22d3ee" aria-hidden="true" />
            <span>
              สมาชิกได้สูงสุด <strong>{siteConfig.vipMaxPlayers} คน</strong> (ฟรี{' '}
              {siteConfig.freeMaxPlayers} คน)
            </span>
          </li>
          <li>
            <PlusCircle size={14} color="#ff5c93" aria-hidden="true" />
            <span>เพิ่มโจทย์ &amp; ประโยคลงกองเองได้ไม่จำกัด</span>
          </li>
          <li>
            <ShieldCheck size={14} color="#34d399" aria-hidden="true" />
            <span>ปิดโฆษณาทั้งหมด เล่นลื่นทุกเกม</span>
          </li>
        </ul>

        {isVip ? (
          <div className="vip-active-banner">
            <Sparkles size={16} color="#ffd166" aria-hidden="true" />
            <div>
              <strong>สถานะปัจจุบัน: {vipLabel ?? 'VIP วงแตก'}</strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {formatThaiExpiry(vipExpiresAt)}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* ACTIVE ORDER STATUS (APPROVED / PENDING / REJECTED) */}
      {activeOrder ? (
        <section
          className={`surface-card vip-order-status ${
            activeOrder.status === 'approved'
              ? 'is-approved'
              : activeOrder.status === 'rejected'
                ? 'is-rejected'
                : 'is-pending'
          }`}
        >
          {activeOrder.status === 'approved' ? (
            <>
              <div className="vip-status-icon is-approved">
                <Check size={26} aria-hidden="true" />
              </div>
              <h2 className="vip-status-title">ชำระเงินสำเร็จ! ปลดล็อก VIP ให้แล้ว</h2>
              <p className="vip-status-sub">
                แพ็กเกจ <strong>{activeOrder.planName}</strong> ({activeOrder.amount} บาท) ·{' '}
                {formatThaiExpiry(activeOrder.vipExpiresAt)}
              </p>
              {activeOrder.vipCode ? (
                <div className="vip-issued-code-box">
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    บันทึกรหัสนี้ไว้! ย้ายเครื่องได้ตลอดเวลา (ใช้ได้ทีละ 1 เครื่อง)
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <code id="issued-vip-code" className="vip-issued-code">
                      {activeOrder.vipCode}
                    </code>
                    <CopyButton
                      targetId="issued-vip-code"
                      label="คัดลอกรหัส"
                      className="btn btn-secondary btn-sm"
                    />
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => {
                  soundEngine.playTap();
                  onStartPlay();
                }}
              >
                <Crown size={18} aria-hidden="true" />
                เริ่มเล่นเกมแบบ VIP เลย!
              </button>
            </>
          ) : activeOrder.status === 'pending' ? (
            <>
              <div className="vip-status-icon is-pending">
                <Loader2 size={24} className="spin-icon" aria-hidden="true" />
              </div>
              <h2 className="vip-status-title">ได้รับสลิปแล้ว กำลังตรวจสอบ...</h2>
              <p className="vip-status-sub">
                แพ็กเกจ <strong>{activeOrder.planName}</strong> ({activeOrder.amount} บาท)
                <br />
                เปิดหน้านี้ค้างไว้ได้เลย ทันทีที่อนุมัติระบบจะส่งรหัสและปลดล็อก VIP ให้อัตโนมัติ!
              </p>
              <span className="rule-chip rule-chip-amber">
                <Clock size={13} aria-hidden="true" /> รหัสออเดอร์: {activeOrder.orderId}
              </span>
            </>
          ) : (
            <>
              <div className="vip-status-icon is-rejected">
                <AlertCircle size={24} aria-hidden="true" />
              </div>
              <h2 className="vip-status-title">ตรวจสอบสลิปไม่ผ่าน</h2>
              <p className="vip-status-sub">
                {activeOrder.rejectReason ?? 'กรุณาตรวจสอบยอดโอนแล้วแนบสลิปใหม่อีกครั้ง'}
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActiveOrder(null)}
              >
                ส่งสลิปใหม่อีกครั้ง
              </button>
            </>
          )}
        </section>
      ) : null}

      {/* STEP 1: CHOOSE PLAN */}
      <section style={{ display: 'grid', gap: '0.6rem' }}>
        <div className="hub-section-row">
          <h2 className="hub-section-title">1. เลือกแพ็กเกจที่ต้องการ</h2>
          <span className="hub-section-count">{enabledPlans.length} แพ็กเกจ</span>
        </div>

        <div className="vip-plan-grid" role="radiogroup" aria-label="เลือกแพ็กเกจ VIP">
          {enabledPlans.map((plan) => {
            const active = selectedPlan?.id === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`vip-plan-card ${active ? 'is-selected' : ''} ${plan.id === 'lifetime' ? 'is-highlight' : ''}`}
                onClick={() => {
                  soundEngine.playTap();
                  setSelectedPlanId(plan.id);
                  setOrderError(null);
                }}
              >
                {plan.badge ? <span className="vip-plan-badge">{plan.badge}</span> : null}
                <span className="vip-plan-name">{plan.name}</span>
                <strong className="vip-plan-price">
                  {plan.price}
                  <span className="vip-plan-unit"> บาท</span>
                </strong>
                <span className="vip-plan-sub">{plan.subtitle}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 2 & 3: SCAN QR + UPLOAD SLIP (2-col on desktop, stacked on mobile) */}
      {selectedPlan ? (
        <section className="surface-card vip-checkout-card">
          <div className="hub-section-row">
            <h2 className="hub-section-title">2. สแกนชำระเงิน &amp; แนบสลิป</h2>
            <span className="rule-chip rule-chip-amber">
              <Wallet size={13} aria-hidden="true" /> {selectedPlan.price}.00 บาท
            </span>
          </div>

          <div className="vip-checkout-columns">
            <div style={{ display: 'grid', gap: '0.7rem', alignContent: 'start' }}>
              {qrDataUrl && walletId ? (
            <div className="vip-qr-panel">
              <div className="vip-qr-frame">
                <img
                  src={qrDataUrl}
                  alt={`QR ชำระเงิน ${selectedPlan.price} บาท`}
                  width={220}
                  height={220}
                  className="vip-qr-img"
                />
              </div>

              <div className="vip-wallet-meta">
                <span
                  className="rule-chip rule-chip-cyan"
                  style={{ whiteSpace: 'normal', textAlign: 'center', maxInlineSize: '100%' }}
                >
                  {walletType === 'ewallet'
                    ? 'TrueMoney e-Wallet · สแกนได้ทุกแอป'
                    : siteConfig.walletLabel}
                </span>
                {siteConfig.walletReceiverName ? (
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                    ชื่อบัญชี: {siteConfig.walletReceiverName}
                  </div>
                ) : null}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <code id="wallet-promptpay-id" className="vip-wallet-id">
                    {formatPromptPayDisplay(walletId)}
                  </code>
                  <CopyButton
                    targetId="wallet-promptpay-id"
                    label="คัดลอกเลข"
                    className="btn btn-secondary btn-sm"
                  />
                  <a
                    href={qrDataUrl}
                    download={`wongtaek-${selectedPlan.id}-${selectedPlan.price}thb.png`}
                    className="btn btn-secondary btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={14} aria-hidden="true" /> บันทึก QR
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="admin-alert-bar" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
                <Wallet size={16} aria-hidden="true" />
                <span>ยังไม่ได้ตั้งค่าเลข TrueMoney e-Wallet / พร้อมเพย์ในระบบหลังบ้าน</span>
              </div>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                เจ้าของเว็บสามารถใส่เลข TrueMoney e-Wallet 15 หลัก หรือเบอร์พร้อมเพย์ได้ที่หน้า{' '}
                <code>/admin → ตั้งค่าเว็บ</code> เพื่อเปิดสร้าง QR อัตโนมัติทันที
              </span>
              {siteConfig.stripeVipUrl ? (
                <a
                  href={siteConfig.stripeVipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                  style={{ textDecoration: 'none', marginBlockStart: '0.25rem' }}
                >
                  ไปหน้าชำระเงินภายนอก <ExternalLink size={14} aria-hidden="true" />
                </a>
              ) : (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  หรือติดต่อรับโค้ดผ่าน: <strong>{siteConfig.supportContact}</strong>
                </span>
              )}
            </div>
          )}
            </div>

          {/* STEP 3: UPLOAD SLIP */}
          <form onSubmit={handleSubmitSlip} style={{ display: 'grid', gap: '0.75rem', alignContent: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: '0.98rem' }}>
                3. แนบสลิปเพื่อรับรหัสอัตโนมัติ
              </strong>
              <span className="rule-chip">
                {autoVerifyEnabled ? 'ตรวจสลิปออโต้ใน 2 วิ' : 'ส่งสลิปตรวจรับรหัสออโต้'}
              </span>
            </div>

            <label htmlFor="slip-file-input" className={`vip-slip-dropzone ${slipPreview ? 'has-preview' : ''}`}>
              <input
                ref={fileInputRef}
                id="slip-file-input"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void handleFileChange(e)}
              />
              {slipPreview ? (
                <div className="vip-slip-preview-wrap">
                  <img src={slipPreview} alt="ตัวอย่างสลิปที่เลือก" className="vip-slip-preview-img" />
                  <span className="btn btn-secondary btn-sm">
                    <ImagePlus size={15} aria-hidden="true" /> เปลี่ยนรูปสลิป
                  </span>
                </div>
              ) : (
                <>
                  <Upload size={24} color="#ffd166" aria-hidden="true" />
                  <strong>แตะเพื่อเลือกรูปสลิปการโอนเงิน</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    ใช้สลิปจากแอป TrueMoney Wallet หรือแอปธนาคารใดก็ได้ที่มี QR
                  </span>
                </>
              )}
            </label>

            <input
              type="text"
              className="text-input"
              placeholder="ชื่อเล่น / โน้ตเพิ่มเติม (ไม่บังคับ)"
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              maxLength={80}
            />

            {orderError ? (
              <div role="alert" className="rule-chip rule-chip-danger" style={{ whiteSpace: 'normal', padding: '0.55rem 0.85rem' }}>
                <AlertCircle size={15} aria-hidden="true" />
                <span>{orderError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={!slipPreview || submittingOrder}
            >
              {submittingOrder ? (
                <>
                  <Loader2 size={18} className="spin-icon" aria-hidden="true" />
                  กำลังตรวจสอบสลิป...
                </>
              ) : (
                <>
                  <Crown size={18} aria-hidden="true" />
                  ยืนยันสลิป {selectedPlan.price} บาท ({selectedPlan.name})
                </>
              )}
            </button>
          </form>
          </div>
        </section>
      ) : null}

      {/* EXISTING CODE REDEEM */}
      <section className="surface-card" style={{ display: 'grid', gap: '0.6rem' }}>
        <form onSubmit={handleManualRedeem} style={{ display: 'grid', gap: '0.55rem' }}>
          <label
            htmlFor="store-vip-code-input"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.9rem' }}
          >
            <KeyRound size={15} aria-hidden="true" />
            มีรหัสปลดล็อก VIP อยู่แล้ว? กรอกที่นี่:
          </label>
          <div className="field-row">
            <input
              id="store-vip-code-input"
              type="text"
              className="text-input"
              placeholder="กรอกรหัส VIP..."
              value={manualCode}
              onChange={(e) => {
                setRedeemError(null);
                setManualCode(e.target.value.toUpperCase());
              }}
              autoCapitalize="characters"
              maxLength={32}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={redeemBusy || !manualCode.trim()}
            >
              <Check size={16} aria-hidden="true" /> ยืนยัน
            </button>
          </div>
          {redeemError ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#ff8cb7', fontSize: '0.82rem' }}>
              <AlertCircle size={14} aria-hidden="true" />
              <span>{redeemError}</span>
            </div>
          ) : null}
        </form>
      </section>
    </div>
  );
};
