import React, { useEffect, useRef } from 'react';
import { useVip } from '../context/VipContext';

interface AdSlotProps {
  slot?: string;
}

const ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT as string | undefined) ?? '';

/**
 * Clean, non-intrusive Google AdSense slot.
 * Renders nothing for VIP users or when VITE_ADSENSE_CLIENT is not configured yet.
 */
export const AdSlot: React.FC<AdSlotProps> = ({ slot = '' }) => {
  const { isVip } = useVip();
  const pushedRef = useRef(false);

  useEffect(() => {
    if (isVip || !ADSENSE_CLIENT || !slot || pushedRef.current) return;
    pushedRef.current = true;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // Ignore adblocker or script load timing errors
    }
  }, [isVip, slot]);

  if (isVip || !ADSENSE_CLIENT || !slot) {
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
