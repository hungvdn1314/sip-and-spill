import { useEffect, useState } from 'react';
import { Check, Copy, QrCode, Share2, X } from 'lucide-react';
import { generateQrDataUrl } from '../lib/qr';

interface ShareDrawerProps {
  open: boolean;
  roomCode: string;
  onClose: () => void;
}

async function copyTextSafe(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareDrawer({ open, roomCode, onClose }: ShareDrawerProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${roomCode}`
      : `/room/${roomCode}`;

  useEffect(() => {
    if (!open) return;
    let active = true;
    generateQrDataUrl(shareUrl)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  useEffect(() => {
    if (!open) {
      setCopiedLink(false);
      setCopiedCode(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setCopiedCode(false);
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyTextSafe(roomCode);
    if (ok) {
      setCopiedCode(true);
      setCopiedLink(false);
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-drawer-title"
        data-testid="share-drawer"
      >
        <div className="sheet-header">
          <h2 id="share-drawer-title" className="sheet-title">
            <QrCode size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>Mời Bạn Vào Bàn</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng bảng chia sẻ"
            data-testid="close-share-drawer-btn"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="card-elevated stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="field-label">Mã bàn tiệc</span>
          <div className="room-code-hero" data-testid="share-room-code">
            {roomCode}
          </div>
          <p className="text-secondary" style={{ fontSize: 13 }}>
            Bạn bè chỉ cần quét QR hoặc mở link bên dưới để vào bàn ngay.
          </p>
        </div>

        {qrDataUrl && (
          <div className="qr-frame">
            <img
              src={qrDataUrl}
              alt={`Mã QR vào bàn ${roomCode}`}
              className="qr-image"
              data-testid="share-qr-image"
            />
          </div>
        )}

        <div className="card-elevated" style={{ padding: '10px 12px', wordBreak: 'break-all' }}>
          <span className="font-mono text-secondary" style={{ fontSize: 12 }}>
            {shareUrl}
          </span>
        </div>

        <div className="stack-sm">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={handleCopyLink}
            data-testid="copy-link-btn"
          >
            {copiedLink ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
            <span>{copiedLink ? 'Đã Sao Chép Link!' : 'Sao Chép Link Mời Bạn'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={handleCopyCode}
            data-testid="copy-code-btn"
          >
            {copiedCode ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            <span>{copiedCode ? `Đã Sao Chép Mã ${roomCode}` : `Sao Chép Mã ${roomCode}`}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
