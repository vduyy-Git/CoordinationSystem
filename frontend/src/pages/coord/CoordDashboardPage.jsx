import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  adminApi,
  allocationApi,
  catalogApi,
  donationApi,
  masterDataApi,
  requestApi,
  shipmentApi,
} from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import CountUpNumber from '../../components/CountUpNumber';
import { formatDate } from '../../utils/format';

export default function CoordDashboardPage() {
  const [state, setState] = useState({
    summary: null,
    requests: [],
    donations: [],
    allocations: [],
    shipments: [],
    inventory: [],
    points: [],
  });
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      adminApi.dashboardSummary(),
      requestApi.all(),
      donationApi.all(),
      allocationApi.all(),
      shipmentApi.all(),
      catalogApi.inventorySummary(),
      masterDataApi.collectionPoints(),
    ])
      .then(([summary, requests, donations, allocations, shipments, inventory, points]) => {
        setState({ summary, requests, donations, allocations, shipments, inventory, points });
      })
      .catch((err) => setError(err.message));
  }, []);

  const pendingReqs = state.requests.filter((r) => r.status === 'PENDING').length;
  const pendingDons = state.donations.filter((d) => d.status === 'PENDING').length;
  const urgentReqs = state.requests.filter((r) => r.priority === 'URGENT').length;

  const priorities = ['URGENT', 'HIGH', 'NORMAL', 'LOW'];
  const priorityCounts = Object.fromEntries(
    priorities.map((p) => [p, state.requests.filter((r) => String(r.priority).toUpperCase() === p).length])
  );
  const maxPriority = Math.max(1, ...Object.values(priorityCounts));

  const latestRequests = [...state.requests]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 6);

  return (
    <div>
      <div className="dashboard-hero-banner role-coord">
        <div>
          <div className="hero-badge reveal-text reveal-delay-1" style={{ marginBottom: 8, borderColor: 'rgba(144, 205, 244, 0.5)', color: '#90CDF4', background: 'rgba(37, 99, 166, 0.35)' }}>
            Phân hệ COORDINATOR · Trung Tâm Điều Phối
          </div>
          <h1 className="reveal-text reveal-delay-2">Dashboard Điều Phối Hệ Thống</h1>
          <p className="reveal-text reveal-delay-3">Theo dõi tổng thể yêu cầu, quyên góp, phân bổ, vận chuyển và tồn kho thời gian thực</p>
        </div>
        <div className="reveal-text reveal-delay-4" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/coord/requests" className="btn btn-primary btn-sm">Duyệt yêu cầu (<CountUpNumber value={pendingReqs} />)</Link>
          <Link to="/coord/donations" className="btn btn-gold btn-sm">Duyệt quyên góp (<CountUpNumber value={pendingDons} />)</Link>
          <Link to="/coord/reports" className="btn btn-outline btn-sm">Xuất báo cáo</Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card red reveal-text reveal-delay-1">
          <div className="stat-val"><CountUpNumber value={pendingReqs} /></div>
          <div className="stat-label">Yêu cầu chờ duyệt</div>
          <div className="stat-sub"><CountUpNumber value={urgentReqs} /> yêu cầu mức khẩn cấp</div>
        </div>
        <div className="stat-card reveal-text reveal-delay-2">
          <div className="stat-val"><CountUpNumber value={pendingDons} /></div>
          <div className="stat-label">Quyên góp chờ duyệt</div>
          <div className="stat-sub">Tổng <CountUpNumber value={state.donations.length} /> phiếu quyên góp</div>
        </div>
        <div className="stat-card blue reveal-text reveal-delay-3">
          <div className="stat-val"><CountUpNumber value={state.allocations.length} /></div>
          <div className="stat-label">Đợt phân bổ vật tư</div>
          <div className="stat-sub"><CountUpNumber value={state.shipments.length} /> chuyến vận chuyển</div>
        </div>
        <div className="stat-card green reveal-text reveal-delay-4">
          <div className="stat-val"><CountUpNumber value={state.summary?.beneficiaries || 0} /></div>
          <div className="stat-label">Hộ thụ hưởng ghi nhận</div>
          <div className="stat-sub"><CountUpNumber value={state.inventory.length} /> mặt hàng có tồn kho</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Phân bố yêu cầu theo mức độ ưu tiên</div>
            <Link to="/coord/requests" className="btn btn-ghost btn-sm">Xử lý →</Link>
          </div>
          <div className="card-body">
            {[
              ['URGENT', 'Khẩn cấp', '#B02A3A'],
              ['HIGH', 'Cao', '#D97706'],
              ['NORMAL', 'Bình thường', '#2563A6'],
              ['LOW', 'Thấp', '#64748B'],
            ].map(([key, label, color]) => {
              const count = priorityCounts[key] || 0;
              const pct = Math.round((count / maxPriority) * 100);
              return (
                <div key={key} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: 4 }}>
                    <span>{label}</span>
                    <strong>{count}</strong>
                  </div>
                  <div style={{ height: 9, background: '#edf2f7', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Yêu cầu mới nhất</div>
          </div>
          <div className="card-body">
            {latestRequests.length === 0 ? (
              <p style={{ color: 'var(--text-light)' }}>Chưa có yêu cầu hỗ trợ.</p>
            ) : (
              latestRequests.map((r) => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #eee', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {r.requestCode} — {r.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>
                      {r.recipient?.fullName} · {formatDate(r.createdAt)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <PriorityBadge priority={r.priority} />
                    <StatusBadge status={r.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Điểm tập kết đang hoạt động ({state.points.length})</div>
          <Link to="/coord/master-data" className="btn btn-ghost btn-sm">Quản lý điểm →</Link>
        </div>
        <div className="card-body">
          <div className="grid-3">
            {state.points.map((p) => (
              <div key={p.id} style={{ padding: 14, border: '1px solid var(--beige-mid)', borderRadius: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>📍 {p.name}</strong>
                  <StatusBadge status={p.status} />
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginTop: 4 }}>{p.address}</div>
                <div style={{ fontSize: '0.8rem', marginTop: 6 }}>
                  {p.contactPerson || '—'} · 📞 {p.phone || '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
