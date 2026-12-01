import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, donationApi, requestApi, serviceApi, shipmentApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/StatusBadge';
import CountUpNumber from '../../components/CountUpNumber';
import { formatDate } from '../../utils/format';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState({
    requests: [],
    donations: [],
    shipments: [],
    notices: [],
    registrations: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      requestApi.mine(),
      donationApi.mine(),
      shipmentApi.mine(),
      adminApi.notificationsMine(),
      serviceApi.myRegistrations(),
    ])
      .then(([requests, donations, shipments, notices, registrations]) => {
        setData({ requests, donations, shipments, notices, registrations });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const activeReqCount = data.requests.filter(
    (r) => !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(String(r.status).toUpperCase())
  ).length;
  const activeDonCount = data.donations.filter(
    (d) => !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(String(d.status).toUpperCase())
  ).length;

  return (
    <div>
      <div className="dashboard-hero-banner role-user">
        <div>
          <div className="hero-badge reveal-text reveal-delay-1" style={{ marginBottom: 8, borderColor: 'rgba(110, 231, 183, 0.5)', color: '#9AE6B4', background: 'rgba(47, 133, 90, 0.28)' }}>
            Phân hệ USER · Cổng An Sinh Cá Nhân
          </div>
          <h1 className="reveal-text reveal-delay-2">Xin chào, {user?.fullName || 'Thành viên'}</h1>
          <p className="reveal-text reveal-delay-3">Tổng quan cá nhân — Yêu cầu hỗ trợ, trao tặng vật tư, vận chuyển &amp; thông báo</p>
        </div>
        <div className="reveal-text reveal-delay-4" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/app/requests" className="btn btn-primary btn-sm">+ Tạo yêu cầu hỗ trợ</Link>
          <Link to="/app/donations" className="btn btn-gold btn-sm">+ Trao tặng vật tư</Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card green reveal-text reveal-delay-1">
          <div className="stat-val"><CountUpNumber value={data.requests.length} /></div>
          <div className="stat-label">Yêu cầu hỗ trợ của tôi</div>
          <div className="stat-sub"><CountUpNumber value={activeReqCount} /> yêu cầu đang xử lý</div>
        </div>
        <div className="stat-card reveal-text reveal-delay-2">
          <div className="stat-val"><CountUpNumber value={data.donations.length} /></div>
          <div className="stat-label">Phiếu trao tặng vật tư</div>
          <div className="stat-sub"><CountUpNumber value={activeDonCount} /> phiếu chờ/đang điều phối</div>
        </div>
        <div className="stat-card blue reveal-text reveal-delay-3">
          <div className="stat-val"><CountUpNumber value={data.shipments.length} /></div>
          <div className="stat-label">Chuyến giao liên quan</div>
          <div className="stat-sub">
            <CountUpNumber value={data.shipments.filter((s) => s.status === 'DELIVERED').length} /> chuyến đã giao
          </div>
        </div>
        <div className="stat-card red reveal-text reveal-delay-4">
          <div className="stat-val"><CountUpNumber value={data.notices.length} /></div>
          <div className="stat-label">Thông báo mới</div>
          <div className="stat-sub"><CountUpNumber value={data.registrations.length} /> đăng ký dịch vụ XH</div>
        </div>
      </div>

      {loading ? (
        <div className="card"><div className="card-body">Đang tải dữ liệu cá nhân...</div></div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <div className="card-title">Yêu cầu hỗ trợ gần đây</div>
              <Link to="/app/requests" className="btn btn-ghost btn-sm">Xem tất cả →</Link>
            </div>
            <div className="card-body">
              {data.requests.length === 0 ? (
                <p style={{ color: 'var(--text-light)' }}>Bạn chưa có yêu cầu hỗ trợ nào.</p>
              ) : (
                data.requests.slice(0, 5).map((r) => (
                  <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #eee', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{r.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
                        {r.requestCode} · {formatDate(r.createdAt)}
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Thông báo &amp; Kết quả</div>
              <Link to="/app/notifications" className="btn btn-ghost btn-sm">Chi tiết →</Link>
            </div>
            <div className="card-body">
              {data.notices.length === 0 ? (
                <p style={{ color: 'var(--text-light)' }}>Chưa có thông báo mới.</p>
              ) : (
                data.notices.slice(0, 5).map((n) => (
                  <div key={n.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee' }}>
                    <div style={{ fontWeight: 700, color: 'var(--navy-mid)' }}>{n.title}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-mid)' }}>{n.message}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>{formatDate(n.createdAt)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
