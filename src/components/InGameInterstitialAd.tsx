import React, { useEffect, useId, useRef, useState } from 'react';
import { Crown, ExternalLink, FastForward, Megaphone } from 'lucide-react';
import type { PublicAdBanner } from '../types/admin';
import { trackBannerClick } from '../utils/adTracking';
import { soundEngine } from '../utils/sound';

interface InGameInterstitialAdProps {
  open: boolean;
  banner: PublicAdBanner | null;
  skipSeconds: number;
  previewMode?: boolean;
  onClose: () => void;
  onUpgradeVip?: () => void;
}

/**
 * Format 2: Brief skippable interstitial break card shown between games / rounds.
 * Uses native <dialog> with closedby="none" + cancel guard during countdown,
 * then unlocks Skip / Esc / light-dismiss once the countdown finishes.
 */
export const InGameInterstitialAd: React.FC<InGameInterstitialAdProps> = ({
  open,
  banner,
  skipSeconds,
  previewMode = false,
  onClose,
  onUpgradeVip,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const statusId = useId();
  const onCloseRef = useRef(onClose);
  const safeSkipSeconds = Math.max(1, Math.min(10, Math.round(skipSeconds || 4)));

  const [countdown, setCountdown] = useState(safeSkipSeconds);
  const canSkip = countdown <= 0;
  const canSkipRef = useRef(canSkip);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    canSkipRef.current = canSkip;
  }, [canSkip]);

  // Open / close native modal dialog and drive countdown
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && banner) {
      if (!dialog.open) {
        dialog.showModal();
      }
      const startTimer = window.setTimeout(() => {
        setCountdown(safeSkipSeconds);
      }, 0);
      const tick = window.setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => {
        window.clearTimeout(startTimer);
        window.clearInterval(tick);
      };
    }

    if (dialog.open) {
      dialog.close();
    }
    return undefined;
  }, [open, banner, safeSkipSeconds]);

  // Guard Esc / cancel during countdown and reset returnValue on close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      if (!canSkipRef.current) {
        e.preventDefault();
      }
    };

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    // Fallback light-dismiss for Safari when closedby="any" is active after countdown
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (canSkipRef.current && pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      return () => {
        dialog.removeEventListener('cancel', handleCancel);
        dialog.removeEventListener('close', handleClose);
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
    };
  }, []);

  const closedByProps = { closedby: canSkip ? 'any' : 'none' } as Record<string, string>;

  const handleCloseClick = () => {
    if (!canSkip) return;
    soundEngine.playTap();
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="party-dialog interstitial-ad-dialog"
      aria-labelledby={titleId}
      aria-describedby={statusId}
      {...closedByProps}
    >
      {banner ? (
        <div className="interstitial-ad-shell">
          <div className="interstitial-ad-topbar">
            <span className="sponsor-badge">
              {previewMode ? `พรีวิว · ${banner.badgeText || 'สปอนเซอร์'}` : banner.badgeText || 'สปอนเซอร์'}
            </span>
            <span id={statusId} className="interstitial-ad-countdown" aria-live="polite">
              {canSkip ? 'พร้อมเล่นต่อแล้ว' : `ข้ามได้ใน ${countdown} วิ`}
            </span>
          </div>

          <a
            href={banner.targetUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="interstitial-ad-card"
            onClick={() => {
              if (!previewMode) {
                trackBannerClick(banner.id);
              }
              setCountdown(0);
            }}
          >
            {banner.imageUrl ? (
              <div className="interstitial-ad-media">
                <img
                  src={banner.imageUrl}
                  alt=""
                  decoding="async"
                  className="interstitial-ad-img"
                />
              </div>
            ) : (
              <div className="interstitial-ad-media is-placeholder" aria-hidden="true">
                <Megaphone size={40} />
              </div>
            )}

            <div className="interstitial-ad-copy">
              <h1 id={titleId} className="interstitial-ad-title">
                {banner.title}
              </h1>
              {banner.subtitle ? (
                <p className="interstitial-ad-sub">{banner.subtitle}</p>
              ) : null}
              <span className="btn btn-cyan btn-block" style={{ pointerEvents: 'none' }}>
                <span>{banner.ctaText || 'ดูโปรโมชัน'}</span>
                <ExternalLink size={16} aria-hidden="true" />
              </span>
            </div>
          </a>

          <div className="interstitial-ad-actions">
            <button
              type="button"
              className={`btn btn-block ${canSkip ? 'btn-primary' : 'btn-secondary'}`}
              disabled={!canSkip}
              onClick={handleCloseClick}
            >
              <FastForward size={16} aria-hidden="true" />
              <span>{canSkip ? 'ข้ามเพื่อเล่นต่อ' : `รอสักครู่ (${countdown} วิ)...`}</span>
            </button>

            {onUpgradeVip ? (
              <button
                type="button"
                className="interstitial-ad-vip-btn"
                onClick={() => {
                  soundEngine.playTap();
                  dialogRef.current?.close();
                  onUpgradeVip();
                }}
              >
                <Crown size={14} aria-hidden="true" />
                <span>อัปเกรด VIP ไม่มีโฆษณาคั่น (เริ่มต้น 20฿)</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
};
