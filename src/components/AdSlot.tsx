import React, { useEffect, useMemo, useRef } from 'react';
import { Crown, ExternalLink } from 'lucide-react';
import { useVip } from '../context/VipContext';
import { trackBannerClick } from '../utils/adTracking';
import { soundEngine } from '../utils/sound';

interface AdSlotProps {
  placement?: 'home' | 'game' | 'info';
  slot?: string;
  roomIsVip?: boolean;
  compact?: boolean;
}

const ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT as string | undefined) ?? '';

/**
 * VIP-aware Sponsor / Affiliate banner slot with Google AdSense fallback.
 * Automatically renders nothing for VIP users (or VIP rooms when configured).
 */
export const AdSlot: React.FC<AdSlotProps> = ({
  placement = 'home',
  slot = '',
  roomIsVip = false,
  compact = false,
}) => {
  const { isVip, siteConfig, adBanners, openVipModal } = useVip();
  const pushedRef = useRef(false);

  const suppressedByVip = isVip || Boolean(roomIsVip && siteConfig.adHideForRoomVip);

  const matchingBanners = useMemo(
    () => adBanners.filter((b) => b.placement === 'all' || b.placement === placement),
    [adBanners, placement]
  );

  const shouldShowAdSense =
    !suppressedByVip && matchingBanners.length === 0 && Boolean(ADSENSE_CLIENT) && Boolean(slot);

  useEffect(() => {
    if (!shouldShowAdSense || pushedRef.current) return;
    pushedRef.current = true;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // Ignore adblocker or script load timing errors
    }
  }, [shouldShowAdSense]);

  if (suppressedByVip) {
    return null;
  }

  if (matchingBanners.length > 0) {
    const visibleBanners = compact ? matchingBanners.slice(0, 1) : matchingBanners;
    return (
      <aside
        className={`sponsor-slot-wrap ${compact ? 'is-compact' : ''}`}
        aria-label="ผู้สนับสนุนและโปรโมชันแนะนำ"
      >
        <div className="sponsor-slot-header">
          <span className="sponsor-slot-eyebrow">
            {compact ? 'ระหว่างรอเพื่อนเข้าห้อง · โปรโมชันแนะนำ' : 'โปรโมชัน & ผู้สนับสนุน'}
          </span>
          <button
            type="button"
            className="sponsor-hide-vip-btn"
            onClick={() => {
              soundEngine.playTap();
              openVipModal(
                roomIsVip === false && compact
                  ? 'ให้หัวห้องปลดล็อก VIP เพื่อปิดโฆษณาให้ทุกคนในห้อง และเพิ่มสมาชิกได้ถึง 16 คน!'
                  : 'อัปเกรด VIP เพื่อปิดป้ายโฆษณาทั้งหมดและปลดล็อกทุกเกมแบบจัดเต็ม!'
              );
            }}
          >
            <Crown size={12} aria-hidden="true" />
            <span>ปิดโฆษณาด้วย VIP</span>
          </button>
        </div>

        <div
          className={`sponsor-banner-grid ${visibleBanners.length === 1 ? 'is-single' : ''}`}
        >
          {visibleBanners.map((banner) => (
            <a
              key={banner.id}
              href={banner.targetUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className={`sponsor-banner-card ${banner.imageUrl ? 'has-media' : 'is-text-only'}`}
              onClick={() => trackBannerClick(banner.id)}
            >
              {banner.imageUrl ? (
                <div className="sponsor-banner-media">
                  <img
                    src={banner.imageUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="sponsor-banner-img"
                  />
                </div>
              ) : null}

              <div className="sponsor-banner-body">
                <div className="sponsor-banner-top">
                  <span className="sponsor-badge">{banner.badgeText || 'สปอนเซอร์'}</span>
                </div>
                <strong className="sponsor-banner-title">{banner.title}</strong>
                {banner.subtitle ? (
                  <p className="sponsor-banner-sub">{banner.subtitle}</p>
                ) : null}
                <span className="sponsor-banner-cta">
                  <span>{banner.ctaText || 'ดูโปรโมชัน'}</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </aside>
    );
  }

  if (!shouldShowAdSense) {
    return null;
  }

  return (
    <aside className="ad-slot-box" aria-label="โฆษณา">
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
};
