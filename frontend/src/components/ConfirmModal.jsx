import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export default function ConfirmModal({
  open,
  title = 'Xác nhận thao tác',
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const isDanger = variant === 'danger';
  const isSuccess = variant === 'success';
  const confirmBtnClass = isDanger
    ? 'btn btn-danger'
    : isSuccess
      ? 'btn btn-success'
      : variant === 'gold'
        ? 'btn btn-gold'
        : 'btn btn-primary';

  return (
    <div className="modal-backdrop" style={{ zIndex: 1200 }} onClick={() => !busy && onCancel?.()}>
      <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isDanger ? (
              <AlertTriangle size={18} style={{ color: '#DC2626', flexShrink: 0 }} />
            ) : isSuccess ? (
              <CheckCircle2 size={18} style={{ color: '#059669', flexShrink: 0 }} />
            ) : null}
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-dark)' }}>{title}</h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onCancel}
            disabled={busy}
            aria-label="Đóng"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: '0.92rem', color: 'var(--text-mid)', lineHeight: 1.55, marginBottom: 18 }}>
            {message}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
              {cancelLabel}
            </button>
            <button type="button" className={confirmBtnClass} onClick={onConfirm} disabled={busy}>
              {busy ? 'Đang xử lý...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
