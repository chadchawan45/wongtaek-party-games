import React, { useRef, useState } from 'react';
import {
  Check,
  Crown,
  ExternalLink,
  ImagePlus,
  Megaphone,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { AdBannerPlacement, AdBannerRecord } from '../types/admin';
import { soundEngine } from '../utils/sound';

interface AdminAdManagerTabProps {
  adBanners: AdBannerRecord[];
  activeAdBanners: number;
  totalAdClicks: number;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const PLACEMENT_LABELS: Record<AdBannerPlacement, string> = {
  all: 'ทุกหน้า (หน้าแรก + คู่มือ)',
  home: 'เฉพาะหน้าแรก',
  info: 'เฉพาะหน้าคู่มือ & ข้อมูล',
};

const QUICK_PRESETS: { label: string; badgeText: string; ctaText: string }[] = [
  { label: 'Shopee / Lazada Affiliate', badgeText: 'แนะนำสายตี้', ctaText: 'ช้อปเลย' },
  { label: 'สปอนเซอร์ร้าน / แบรนด์', badgeText: 'สปอนเซอร์', ctaText: 'ดูโปรโมชัน' },
  { label: 'โค้ดส่วนลด / ดีลพิเศษ', badgeText: 'ดีลพิเศษ', ctaText: 'รับสิทธิ์เลย' },
];

function compressBannerImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const maxWidth = 1200;
        const maxHeight = 720;
        let { width, height } = img;
        const ratio = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Prefer WebP when supported for smaller banners; fallback to JPEG
        const webp = canvas.toDataURL('image/webp', 0.84);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function formatShortDate(iso: string | null): string {
  if (!iso) return 'ยังไม่มีคลิก';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export const AdminAdManagerTab: React.FC<AdminAdManagerTabProps> = ({
  adBanners,
  activeAdBanners,
  totalAdClicks,
  onRefresh,
  onToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [badgeText, setBadgeText] = useState('แนะนำสายตี้');
  const [ctaText, setCtaText] = useState('ดูโปรโมชัน');
  const [targetUrl, setTargetUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [placement, setPlacement] = useState<AdBannerPlacement>('all');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setBadgeText('แนะนำสายตี้');
    setCtaText('ดูโปรโมชัน');
    setTargetUrl('');
    setImageUrl('');
    setPlacement('all');
    setActive(true);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startEdit = (banner: AdBannerRecord) => {
    soundEngine.playTap();
    setEditingId(banner.id);
    setTitle(banner.title);
    setSubtitle(banner.subtitle);
    setBadgeText(banner.badgeText);
    setCtaText(banner.ctaText);
    setTargetUrl(banner.targetUrl);
    setImageUrl(banner.imageUrl);
    setPlacement(banner.placement);
    setActive(banner.active);
    setErrorMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const compressed = await compressBannerImage(file);
      setImageUrl(compressed);
      soundEngine.playTap();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim()) {
      setErrorMsg('กรุณาใส่หัวข้อหรือชื่อป้ายโฆษณา');
      return;
    }
    if (!targetUrl.trim()) {
      setErrorMsg('กรุณาใส่ลิงก์ปลายทาง (เช่น https://s.shopee.co.th/...)');
      return;
    }

    setBusy(true);
    try {
      const endpoint = editingId
        ? `/api/admin/ads/${encodeURIComponent(editingId)}`
        : '/api/admin/ads';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          subtitle,
          badgeText,
          ctaText,
          imageUrl,
          targetUrl,
          placement,
          active,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.message ?? 'บันทึกป้ายแบนเนอร์ไม่สำเร็จ');
        return;
      }
      soundEngine.playSuccess();
      onToast(editingId ? 'บันทึกการแก้ไขแบนเนอร์แล้ว' : 'เพิ่มป้ายแบนเนอร์โฆษณาแล้ว');
      resetForm();
      await onRefresh();
    } catch {
      setErrorMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (banner: AdBannerRecord) => {
    soundEngine.playTap();
    const res = await fetch(`/api/admin/ads/${encodeURIComponent(banner.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !banner.active }),
    });
    if (res.ok) {
      onToast(!banner.active ? 'เปิดแสดงแบนเนอร์แล้ว' : 'พักการแสดงแบนเนอร์แล้ว');
      await onRefresh();
    }
  };

  const handleResetClicks = async (banner: AdBannerRecord) => {
    soundEngine.playTap();
    const res = await fetch(`/api/admin/ads/${encodeURIComponent(banner.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetClicks: true }),
    });
    if (res.ok) {
      onToast('รีเซ็ตยอดคลิกเป็น 0 แล้ว');
      await onRefresh();
    }
  };

  const handleDelete = async (banner: AdBannerRecord) => {
    soundEngine.playTap();
    const res = await fetch(`/api/admin/ads/${encodeURIComponent(banner.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      if (editingId === banner.id) resetForm();
      onToast('ลบป้ายแบนเนอร์แล้ว');
      await onRefresh();
    }
  };

  return (
    <section role="tabpanel" aria-labelledby="admin-tab-ads" className="admin-panel-stack">
      {/* KPI Overview */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">กำลังแสดงผล</span>
          <strong className="admin-kpi-value" style={{ color: '#34d399' }}>
            {activeAdBanners}
          </strong>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">แบนเนอร์ทั้งหมด</span>
          <strong className="admin-kpi-value" style={{ color: '#ffd166' }}>
            {adBanners.length}
          </strong>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">ยอดคลิกรวม</span>
          <strong className="admin-kpi-value" style={{ color: '#22d3ee' }}>
            {totalAdClicks.toLocaleString('th-TH')}
          </strong>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">สิทธิ์ VIP</span>
          <strong className="admin-kpi-value" style={{ fontSize: '0.96rem', color: '#c4b5fd' }}>
            ซ่อนอัตโนมัติ
          </strong>
        </div>
      </div>

      {/* Create / Edit Banner Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-card"
        style={{ display: 'grid', gap: '0.85rem' }}
      >
        <div className="hub-section-row">
          <h2 className="hub-section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <Megaphone size={17} color="#ffd166" aria-hidden="true" />
            <span>{editingId ? 'แก้ไขป้ายแบนเนอร์โฆษณา' : 'เพิ่มป้ายโฆษณา / ลิงก์ Affiliate'}</span>
          </h2>
          {editingId ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetForm}>
              <X size={14} aria-hidden="true" /> ยกเลิกแก้ไข
            </button>
          ) : null}
        </div>

        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          ใส่ลิงก์ Shopee / Lazada Affiliate หรือสปอนเซอร์ร้านค้าได้เลย แบนเนอร์จะแสดงแบบไม่รบกวนการเล่น และ
          <strong> ซ่อนให้อัตโนมัติสำหรับผู้ใช้ VIP</strong>
        </p>

        {/* Quick Style Presets */}
        <div className="pill-group" role="group" aria-label="เทมเพลตป้ายด่วน">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="filter-pill"
              onClick={() => {
                soundEngine.playTap();
                setBadgeText(preset.badgeText);
                setCtaText(preset.ctaText);
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {errorMsg ? (
          <div className="admin-alert-bar" role="alert">
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <div className="admin-form-grid">
          <div className="validated-field">
            <label htmlFor="ad-title" className="admin-field-label">
              หัวข้อโฆษณา *
            </label>
            <input
              id="ad-title"
              type="text"
              className="text-input"
              maxLength={120}
              required
              placeholder="เช่น ลำโพงบลูทูธปาร์ตี้ ลด 50% บน Shopee"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="validated-field">
            <label htmlFor="ad-target-url" className="admin-field-label">
              ลิงก์ปลายทาง (URL) *
            </label>
            <input
              id="ad-target-url"
              type="url"
              className="text-input"
              required
              placeholder="https://s.shopee.co.th/..."
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
            />
          </div>
        </div>

        <div className="validated-field">
          <label htmlFor="ad-subtitle" className="admin-field-label">
            คำโปรยเพิ่มเติม (ไม่บังคับ)
          </label>
          <input
            id="ad-subtitle"
            type="text"
            className="text-input"
            maxLength={180}
            placeholder="เช่น เก็บโค้ดส่งฟรีเพิ่มได้ · ของมันต้องมีสำหรับสายตี้"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>

        <div className="admin-form-grid-3">
          <div className="validated-field">
            <label htmlFor="ad-badge" className="admin-field-label">
              ป้ายกำกับมุมบน
            </label>
            <input
              id="ad-badge"
              type="text"
              className="text-input"
              maxLength={28}
              placeholder="สปอนเซอร์"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
            />
          </div>

          <div className="validated-field">
            <label htmlFor="ad-cta" className="admin-field-label">
              ข้อความบนปุ่ม
            </label>
            <input
              id="ad-cta"
              type="text"
              className="text-input"
              maxLength={28}
              placeholder="ช้อปเลย"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
            />
          </div>

          <div className="validated-field">
            <label htmlFor="ad-placement" className="admin-field-label">
              ตำแหน่งแสดงผล
            </label>
            <select
              id="ad-placement"
              className="select-input"
              value={placement}
              onChange={(e) => setPlacement(e.target.value as AdBannerPlacement)}
            >
              <option value="all">ทุกหน้า (หน้าแรก + คู่มือ)</option>
              <option value="home">เฉพาะหน้าแรก</option>
              <option value="info">เฉพาะหน้าคู่มือ &amp; ข้อมูล</option>
            </select>
          </div>
        </div>

        {/* Banner Image Upload or External Image URL */}
        <div className="validated-field">
          <label htmlFor="ad-image-url" className="admin-field-label">
            รูปแบนเนอร์ / รูปสินค้า (อัปโหลดไฟล์ หรือวางลิงก์รูปภาพ — เว้นว่างได้)
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              className="btn btn-cyan btn-sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={15} aria-hidden="true" />
              <span>{uploading ? 'กำลังย่อรูป...' : 'อัปโหลดรูปแบนเนอร์'}</span>
            </button>
            <input
              id="ad-image-url"
              type="text"
              className="text-input"
              style={{ flex: '1 1 220px' }}
              placeholder="หรือวางลิงก์รูป https://..."
              value={imageUrl.startsWith('data:image/') ? '' : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            {imageUrl ? (
              <button
                type="button"
                className="btn btn-rose btn-sm"
                onClick={() => setImageUrl('')}
              >
                <X size={14} aria-hidden="true" /> ลบรูป
              </button>
            ) : null}
          </div>
        </div>

        {/* Live Preview */}
        {(title.trim() || imageUrl) ? (
          <div style={{ display: 'grid', gap: '0.35rem' }}>
            <span className="admin-field-label">พรีวิวที่จะแสดงบนหน้าเว็บ</span>
            <div className="sponsor-banner-card is-preview">
              {imageUrl ? (
                <div className="sponsor-banner-media">
                  <img src={imageUrl} alt="" className="sponsor-banner-img" />
                </div>
              ) : null}
              <div className="sponsor-banner-body">
                <div className="sponsor-banner-top">
                  <span className="sponsor-badge">{badgeText.trim() || 'สปอนเซอร์'}</span>
                  <span className="sponsor-vip-hint">
                    <Crown size={12} aria-hidden="true" /> VIP ไม่มีโฆษณา
                  </span>
                </div>
                <strong className="sponsor-banner-title">
                  {title.trim() || 'หัวข้อโฆษณาของคุณ'}
                </strong>
                {subtitle.trim() ? (
                  <p className="sponsor-banner-sub">{subtitle.trim()}</p>
                ) : null}
                <span className="sponsor-banner-cta">
                  <span>{ctaText.trim() || 'ดูโปรโมชัน'}</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </span>
              </div>
            </div>
          </div>
        ) : null}

        <label className="admin-checkbox-row">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          <span>เปิดแสดงผลทันทีหลังบันทึก</span>
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy || uploading}>
          {editingId ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          <span>{busy ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไขแบนเนอร์' : 'เพิ่มป้ายแบนเนอร์ทันที'}</span>
        </button>
      </form>

      {/* Banner List */}
      <div className="surface-card" style={{ display: 'grid', gap: '0.75rem' }}>
        <div className="hub-section-row">
          <h2 className="hub-section-title">ป้ายโฆษณาทั้งหมด</h2>
          <span className="hub-section-count">{adBanners.length} รายการ</span>
        </div>

        {adBanners.length > 0 ? (
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {adBanners.map((banner) => (
              <div key={banner.id} className="admin-ad-item">
                {banner.imageUrl ? (
                  <img src={banner.imageUrl} alt="" className="admin-ad-thumb" />
                ) : (
                  <div className="admin-ad-thumb is-placeholder" aria-hidden="true">
                    <Megaphone size={22} />
                  </div>
                )}

                <div style={{ display: 'grid', gap: '0.28rem', minInlineSize: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <span className={`rule-chip ${banner.active ? 'rule-chip-cyan' : 'rule-chip-danger'}`}>
                      {banner.active ? 'กำลังแสดง' : 'พักไว้'}
                    </span>
                    <span className="rule-chip">{PLACEMENT_LABELS[banner.placement]}</span>
                    <span className="rule-chip rule-chip-amber">
                      <MousePointerClick size={12} aria-hidden="true" />
                      <span>{banner.clicks.toLocaleString('th-TH')} คลิก</span>
                    </span>
                  </div>

                  <strong style={{ fontSize: '0.96rem', overflowWrap: 'anywhere' }}>
                    {banner.title}
                  </strong>

                  {banner.subtitle ? (
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {banner.subtitle}
                    </span>
                  ) : null}

                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    <a
                      href={banner.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-link-btn"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {banner.targetUrl}
                    </a>
                    <span>· คลิกล่าสุด: {formatShortDate(banner.lastClickedAt)}</span>
                  </div>
                </div>

                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label={banner.active ? 'พักแบนเนอร์' : 'เปิดแบนเนอร์'}
                    title={banner.active ? 'พักแบนเนอร์' : 'เปิดแบนเนอร์'}
                    onClick={() => void handleToggleActive(banner)}
                  >
                    {banner.active ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label="แก้ไขแบนเนอร์"
                    title="แก้ไข"
                    onClick={() => startEdit(banner)}
                  >
                    <Pencil size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label="รีเซ็ตยอดคลิก"
                    title="รีเซ็ตยอดคลิกเป็น 0"
                    onClick={() => void handleResetClicks(banner)}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-rose btn-sm"
                    aria-label="ลบแบนเนอร์"
                    title="ลบ"
                    onClick={() => void handleDelete(banner)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            ยังไม่มีป้ายแบนเนอร์ — ลองเพิ่มลิงก์ Shopee / Lazada Affiliate หรือสปอนเซอร์ด้านบนได้เลยครับ
          </p>
        )}
      </div>
    </section>
  );
};
