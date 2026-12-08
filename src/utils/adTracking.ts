export function trackBannerClick(id: string): void {
  const payload = JSON.stringify({ id });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon('/api/public/ad-click', blob)) {
        return;
      }
    }
  } catch {
    // Fallback to fetch below
  }
  void fetch('/api/public/ad-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => {
    // Never block link navigation on analytics errors
  });
}
