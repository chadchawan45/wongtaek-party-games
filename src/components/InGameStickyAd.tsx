import React, { useEffect, useState } from 'react';
import { Crown, ExternalLink, Megaphone } from 'lucide-react';
import type { PublicAdBanner } from '../types/admin';
import { trackBannerClick } from '../utils/adTracking';
import { soundEngine } from '../utils/sound';

interface InGameStickyAdProps {
  banners: PublicAdBanner[];
  onUpgradeVip: () => void;
}

/**
 * Format 1: Slim, non-intrusive bottom sticky mini-banner displayed during active gameplay.
 * Auto-rotates through active game banners every 30s and hides completely for VIP users/rooms.
 */
export const InGameStickyAd: React.FC<InGameStickyAdProps> = ({ banners, onUpgradeVip }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) return null;
  const activeBanner = banners[index % banners.length];
  if (!activeBanner) return null;

  return (
    <aside className="sticky-game-ad" aria-label="โฆษณาระหว่างเล่น">
      <div className="sticky-game-ad-inner">
        <a
          href={activeBanner.targetUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="sticky-game-ad-link"
          onClick={() => trackBannerClick(activeBanner.id)}
        >
          {activeBanner.imageUrl ? (
            <img
              src={activeBanner.imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="sticky-game-ad-thumb"
            />
          ) : (
            <span className="sticky-game-ad-thumb is-fallback" aria-hidden="true">
              <Megaphone size={16} />
            </span>
          )}

          <span className="sticky-game-ad-text">
            <span className="sticky-game-ad-badge">{activeBanner.badgeText || 'สปอนเซอร์'}</span>
            <strong className="sticky-game-ad-title">{activeBanner.title}</strong>
          </span>

          <span className="sticky-game-ad-cta">
            <span>{activeBanner.ctaText || 'ดูเลย'}</span>
            <ExternalLink size={12} aria-hidden="true" />
          </span>
        </a>

        <button
          type="button"
          className="sticky-game-ad-vip"
          aria-label="อัปเกรด VIP เพื่อปิดโฆษณา"
          title="อัปเกรด VIP เพื่อปิดโฆษณา"
          onClick={() => {
            soundEngine.playTap();
            onUpgradeVip();
          }}
        >
          <Crown size={13} aria-hidden="true" />
          <span>VIP</span>
        </button>
      </div>
    </aside>
  );
};
