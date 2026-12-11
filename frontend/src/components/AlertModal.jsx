import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export default function AlertModal({
  open,
  title = 'Thông báo',
  message,
  okLabel = 'OK',
  variant = 'error',
  onClose,
}) {
  if (!open) return null;

  const isError = variant === 'error';
  const isSuccess = variant === 'success';

  return (
    <div className="modal-backdrop" style={{ zIndex: 1300 }} onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isError ? (
              <AlertTriangle size={18} style={{ color: '#DC2626', flexShrink: 0 }} />
            ) : isSuccess ? (
              <CheckCircle2 size={18} style={{ color: '#059669', flexShrink: 0 }} />
            ) : (
              <Info size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            )}
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-dark)' }}>{title}</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Đóng">
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: '0.92rem', color: 'var(--text-mid)', lineHeight: 1.55, marginBottom: 18, whiteSpace: 'pre-line' }}>
            {message}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              {okLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
