import React, { useEffect, useState } from 'react';
import { adminApi } from '../../api/endpoints';
import { formatDateTime } from '../../utils/format';

export default function UserNotificationsPage() {
  const [notices, setNotices] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .notificationsMine()
      .then((n) => setNotices(n))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Thông báo &amp; Kết quả xử lý</h1>
          <p>Cập nhật kết quả xử lý yêu cầu hỗ trợ, quyên góp và hạn nhận vật tư tại điểm tập kết</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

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
    </div>
  );
}
