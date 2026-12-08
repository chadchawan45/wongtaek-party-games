import React, { useEffect, useId, useState } from 'react';
import QRCode from 'qrcode';
import { Wifi } from 'lucide-react';
import { NativeDialog } from './NativeDialog';
import { CopyButton } from './CopyButton';

interface RoomInviteDialogProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
}

export const RoomInviteDialog: React.FC<RoomInviteDialogProps> = ({
  open,
  onClose,
  roomCode,
}) => {
  const codeTargetId = useId();
  const linkTargetId = useId();
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [selectedBaseUrl, setSelectedBaseUrl] = useState<string>(() => window.location.origin);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : { lanUrls: [] }))
      .then((data: { lanUrls?: string[] }) => {
        if (cancelled) return;
        const urls = Array.isArray(data.lanUrls) ? data.lanUrls : [];
        setLanUrls(urls);
        // Prefer LAN IP automatically if currently viewing from localhost so phones can actually connect!
        const isLocalhost =
          window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        if (isLocalhost && urls.length > 0) {
          setSelectedBaseUrl(urls[0]);
        } else {
          setSelectedBaseUrl(window.location.origin);
        }
      })
      .catch(() => {
        if (!cancelled) setSelectedBaseUrl(window.location.origin);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const inviteUrl = `${selectedBaseUrl}/?room=${roomCode}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#140d26', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [open, inviteUrl]);

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="📱 ชวนเพื่อนเข้าห้องบนมือถือทุกคน"
      footer={
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          พร้อมเล่นแล้ว!
        </button>
      }
    >
      <div style={{ display: 'grid', gap: '1.1rem', textAlign: 'center' }}>
        <div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            บอกเลขห้อง 4 หลักนี้ให้เพื่อนใส่ได้เลย:
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.75rem',
              marginBlockStart: '0.4rem',
              padding: '0.6rem 1.25rem',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--accent-amber-soft)',
              border: '2px solid var(--accent-amber)',
            }}
          >
            <span
              id={codeTargetId}
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '2.35rem',
                fontWeight: 800,
                letterSpacing: '0.22em',
                color: '#ffd166',
                lineHeight: 1,
              }}
            >
              {roomCode}
            </span>
            <CopyButton
              targetId={codeTargetId}
              label="คัดลอกเลข"
              ariaLabel="คัดลอกเลขห้อง 4 หลัก"
            />
          </div>
        </div>

        {qrDataUrl ? (
          <div style={{ display: 'grid', placeItems: 'center', gap: '0.5rem' }}>
            <div
              style={{
                padding: '0.7rem',
                borderRadius: 'var(--radius-md)',
                background: '#ffffff',
                inlineSize: 'fit-content',
              }}
            >
              <img
                src={qrDataUrl}
                alt={`QR Code สำหรับเข้าห้อง ${roomCode}`}
                width={200}
                height={200}
              />
            </div>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              📷 ให้เพื่อนสแกน QR Code เพื่อกรอกเลขห้องอัตโนมัติทันที!
            </span>
          </div>
        ) : null}

        <div
          style={{
            padding: '0.85rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            textAlign: 'start',
            display: 'grid',
            gap: '0.55rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              color: 'var(--accent-cyan)',
              fontWeight: 600,
            }}
          >
            <Wifi size={15} aria-hidden="true" />
            <span>ลิงก์เข้าห้อง (ใช้ Wi-Fi / Hotspot วงเดียวกัน หรือผ่านเว็บที่อัปโหลดแล้ว):</span>
          </div>

          <div className="field-row" style={{ flexWrap: 'wrap' }}>
            <code
              id={linkTargetId}
              style={{
                flex: '1 1 200px',
                padding: '0.5rem 0.7rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.84rem',
                wordBreak: 'break-all',
              }}
            >
              {inviteUrl}
            </code>
            <CopyButton
              targetId={linkTargetId}
              label="คัดลอกลิงก์"
              ariaLabel="คัดลอกลิงก์ชวนเข้าห้อง"
            />
          </div>

          {lanUrls.length > 1 ? (
            <div className="pill-group">
              {lanUrls.map((url) => (
                <button
                  key={url}
                  type="button"
                  className={`filter-pill ${selectedBaseUrl === url ? 'is-active' : ''}`}
                  style={{ fontSize: '0.76rem', minBlockSize: '1.85rem' }}
                  onClick={() => setSelectedBaseUrl(url)}
                >
                  {url.replace('http://', '')}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </NativeDialog>
  );
};
