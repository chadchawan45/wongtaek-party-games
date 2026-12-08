import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { soundEngine } from '../utils/sound';

interface CopyButtonProps {
  targetId: string;
  label: string;
  ariaLabel?: string;
  className?: string;
}

let lastAnnouncement = '';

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

export const CopyButton: React.FC<CopyButtonProps> = ({
  targetId,
  label,
  ariaLabel,
  className = 'btn btn-secondary btn-sm',
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    const button = btnRef.current;
    if (!button) return;

    const performCopy = async () => {
      const target = document.getElementById(targetId);
      if (!target) return;
      const text =
        target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
          ? target.value
          : target.innerText.trim();
      if (!text) return;

      let ok = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
          ok = true;
        } else {
          ok = legacyCopy(text);
        }
      } catch {
        ok = legacyCopy(text);
      }

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }

      if (ok) {
        soundEngine.playTap();
      }
      setCopyState(ok ? 'copied' : 'failed');

      let msg = ok ? 'คัดลอกแล้ว!' : 'คัดลอกไม่สำเร็จ';
      if (msg === lastAnnouncement) msg += '\u00A0';
      lastAnnouncement = msg;
      setStatusMessage('');
      requestAnimationFrame(() => setStatusMessage(msg));

      timerRef.current = window.setTimeout(() => {
        setCopyState('idle');
        setStatusMessage('');
      }, 2200);
    };

    // Register native Invoker Command path OR click fallback (never both)
    if ('CommandEvent' in window) {
      const handleCommand = (event: Event) => {
        const cmdEvent = event as Event & { command?: string; source?: EventTarget | null };
        if (cmdEvent.command === '--copy' && cmdEvent.source === button) {
          void performCopy();
        }
      };
      document.addEventListener('command', handleCommand, true);
      return () => {
        document.removeEventListener('command', handleCommand, true);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
    }

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      void performCopy();
    };
    button.addEventListener('click', handleClick);
    return () => {
      button.removeEventListener('click', handleClick);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [targetId]);

  const commandAttrs = {
    command: '--copy',
    commandfor: targetId,
  } as Record<string, string>;

  return (
    <span className="copy-wrap">
      <button
        ref={btnRef}
        type="button"
        className={className}
        aria-label={ariaLabel}
        data-copied={copyState === 'copied' ? '' : undefined}
        data-failed={copyState === 'failed' ? '' : undefined}
        {...commandAttrs}
      >
        {copyState === 'copied' ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <Copy size={16} aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      <span
        className={`copy-status-tip ${copyState !== 'idle' ? 'is-visible' : ''}`}
        role="status"
      >
        {statusMessage}
      </span>
    </span>
  );
};
