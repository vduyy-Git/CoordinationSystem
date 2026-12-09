import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Gift, Plus, Send, Truck } from 'lucide-react';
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
      <div className="dashboard-hero-banner">
        <svg className="dashboard-hero-pattern" width="100%" height="100%" aria-hidden="true">
          <defs>
            <pattern id="user-cmd-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#FFFFFF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#user-cmd-grid)" />
        </svg>
        <div>
          <h1 className="reveal-text reveal-delay-1">Xin chào, {user?.fullName || 'Thành viên'}</h1>
          <p className="reveal-text reveal-delay-2">Tổng quan cá nhân — Yêu cầu hỗ trợ, trao tặng vật tư, vận chuyển &amp; thông báo</p>
        </div>
        <div className="reveal-text reveal-delay-3" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/app/requests" className="btn btn-on-dark btn-sm">
            <Plus size={15} strokeWidth={2} />
            <span>Tạo yêu cầu hỗ trợ</span>
          </Link>
          <Link to="/app/donations" className="btn btn-accent btn-sm">
            <Plus size={15} strokeWidth={2} />
            <span>Trao tặng vật tư</span>
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card green reveal-text reveal-delay-1">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div className="stat-label" style={{ marginTop: 0 }}>Yêu cầu hỗ trợ của tôi</div>
            <span className="hero-bento-icon"><Send size={16} strokeWidth={1.75} /></span>
          </div>
          <div className="stat-val"><CountUpNumber value={data.requests.length} /></div>
          <div className="stat-sub"><CountUpNumber value={activeReqCount} /> yêu cầu đang xử lý</div>
        </div>
        <div className="stat-card reveal-text reveal-delay-2">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div className="stat-label" style={{ marginTop: 0 }}>Phiếu trao tặng vật tư</div>
            <span className="hero-bento-icon warm"><Gift size={16} strokeWidth={1.75} /></span>
          </div>
          <div className="stat-val"><CountUpNumber value={data.donations.length} /></div>
          <div className="stat-sub"><CountUpNumber value={activeDonCount} /> phiếu chờ/đang điều phối</div>
        </div>
        <div className="stat-card blue reveal-text reveal-delay-3">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div className="stat-label" style={{ marginTop: 0 }}>Đơn chờ nhận (24h)</div>
            <span className="hero-bento-icon info"><Truck size={16} strokeWidth={1.75} /></span>
          </div>
          <div className="stat-val">
            <CountUpNumber value={data.requests.filter((r) => r.status === 'FULFILLING').length} />
          </div>
          <div className="stat-sub">
            <CountUpNumber value={data.requests.filter((r) => r.status === 'COMPLETED').length} /> đơn đã nhận tại kho
          </div>
        </div>
        <div className="stat-card red reveal-text reveal-delay-4">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div className="stat-label" style={{ marginTop: 0 }}>Thông báo mới</div>
            <span className="hero-bento-icon danger"><Bell size={16} strokeWidth={1.75} /></span>
          </div>
          <div className="stat-val"><CountUpNumber value={data.notices.length} /></div>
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
