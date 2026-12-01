import React, { useEffect, useState } from 'react';
import { adminApi, shipmentApi } from '../../api/endpoints';
import { formatDateTime } from '../../utils/format';

export default function UserNotificationsPage() {
  const [notices, setNotices] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([adminApi.notificationsMine(), shipmentApi.feedbackMine().catch(() => [])])
      .then(([n, f]) => {
        setNotices(n);
        setFeedbacks(f);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Thông báo &amp; Phản hồi</h1>
          <p>Cập nhật kết quả xử lý yêu cầu hỗ trợ, quyên góp và lịch sử đánh giá giao nhận</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Thông báo hệ thống ({notices.length})</div>
          </div>
          <div className="card-body">
            {notices.length === 0 ? (
              <p style={{ color: 'var(--text-light)' }}>Chưa có thông báo mới.</p>
            ) : (
              notices.map((n) => (
                <div key={n.id} style={{ padding: '12px 0', borderBottom: '1px solid #eee' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ color: 'var(--navy-mid)' }}>{n.title}</strong>
                    <span className="badge badge-info">{n.type}</span>
                  </div>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-mid)', marginTop: 4 }}>{n.message}</p>
                  <small style={{ color: 'var(--text-light)' }}>{formatDateTime(n.createdAt)}</small>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Đánh giá đã gửi ({feedbacks.length})</div>
          </div>
          <div className="card-body">
            {feedbacks.length === 0 ? (
              <p style={{ color: 'var(--text-light)' }}>Chưa có phản hồi giao nhận nào.</p>
            ) : (
              feedbacks.map((f) => (
                <div key={f.id} style={{ padding: '12px 0', borderBottom: '1px solid #eee' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{f.shipment?.shipmentCode || `Chuyến #${f.shipment?.id}`}</strong>
                    <span className="badge badge-warning">{f.rating ? `${f.rating}/5 ★` : 'Đã xác nhận'}</span>
                  </div>
                  <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
                    Người nhận: {f.receivedBy} · Tình trạng: {f.deliveryCondition || '—'}
                  </div>
                  {f.note && <div style={{ fontSize: '0.82rem', color: 'var(--text-light)' }}>{f.note}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
