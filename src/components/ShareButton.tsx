import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Share2 } from 'lucide-react';
import { soundEngine } from '../utils/sound';

interface ShareButtonProps {
  title?: string;
  text?: string;
  url?: string;
  compact?: boolean;
}

function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

export const ShareButton: React.FC<ShareButtonProps> = ({
  title = 'WONG TAEK วงแตก — รวม 7 เกมปาร์ตี้เล่นบนมือถือ',
  text = 'มาเล่นเกมวงแตกด้วยกัน! มีไพ่วงแตก สายลับในวง กล้าหรือท้า ระเบิดเวลา ใส่เลขห้อง 4 หลักเล่นบนมือถือทุกคนได้เลย',
  url,
  compact = true,
}) => {
  const [shared, setShared] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const timerRef = useRef<number | null>(null);

  const handleShare = async () => {
    const shareUrl = url ?? window.location.origin;
    soundEngine.playTap();

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        ok = true;
      } else {
        ok = legacyCopy(shareUrl);
      }
    } catch {
      ok = legacyCopy(shareUrl);
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setShared(ok);
    setStatusMsg(ok ? 'คัดลอกลิงก์แล้ว' : 'แชร์ไม่สำเร็จ');
    timerRef.current = window.setTimeout(() => {
      setShared(false);
      setStatusMsg('');
    }, 2200);
  };

  return (
    <span className="copy-wrap">
      <button
        type="button"
        className={compact ? 'nav-pill icon-only' : 'btn btn-secondary btn-sm'}
        onClick={() => void handleShare()}
        aria-label="แชร์เว็บเกมนี้ให้เพื่อน"
        title="แชร์เว็บให้เพื่อน"
      >
        {shared ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
        {!compact ? <span>{shared ? 'คัดลอกลิงก์แล้ว' : 'แชร์ให้เพื่อน'}</span> : null}
      </button>
      {compact && typeof document !== 'undefined'
        ? createPortal(
            <span className={`share-toast ${statusMsg ? 'is-visible' : ''}`} role="status">
              {statusMsg}
            </span>,
            document.body
          )
        : null}
    </span>
  );
};
