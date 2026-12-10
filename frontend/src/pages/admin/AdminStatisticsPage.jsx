import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardCheck,
  Download,
  HandHeart,
  History,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { adminApi, serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDateTime, formatQty } from '../../utils/format';

const EQUIPMENT_TYPES = new Set(['EQUIPMENT', 'MOBILITY', 'TEMPORARY_SHELTER']);

const EMPTY_SVC_FORM = {
  name: '',
  serviceType: 'SOCIAL_SERVICE',
  availableQuantity: 10,
  serviceArea: 'Quận Ngũ Hành Sơn',
  contactPhone: '',
  description: '',
  status: 'ACTIVE',
};

const STATUS_LABELS = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  PARTIALLY_APPROVED: 'Duyệt một phần',
  FULFILLING: 'Đang chờ nhận tại kho',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Hoàn thành',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Quá hạn',
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đã khóa',
  INBOUND: 'Nhập kho',
  OUTBOUND: 'Xuất kho',
  RESERVE: 'Giữ chỗ',
  RELEASE: 'Hoàn trả giữ chỗ',
};

const PRIORITY_LABELS = {
  URGENT: 'Khẩn cấp',
  HIGH: 'Cao',
  NORMAL: 'Bình thường',
  LOW: 'Thấp',
};

const ROLE_LABELS = {
  ADMIN: 'Quản trị viên (ADMIN)',
  COORDINATOR: 'Điều phối viên (COORDINATOR)',
  USER: 'Người dân / Mạnh thường quân (USER)',
};

function BreakdownList({ title, data = {}, labelMap = {}, color = '#0F766E' }) {
  const entries = Object.entries(data || {});
  const total = entries.reduce((sum, [, count]) => sum + Number(count || 0), 0);

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">{title}</div>
        <span className="badge badge-neutral">Tổng: {total}</span>
      </div>
      <div className="card-body">
        {entries.length === 0 ? (
          <div style={{ color: 'var(--text-light)', fontSize: '0.88rem' }}>Chưa có dữ liệu.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {entries.map(([key, count]) => {
              const num = Number(count || 0);
              const pct = total > 0 ? Math.round((num / total) * 100) : 0;
              return (
                <div key={key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{labelMap[key] || key}</span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      <strong>{num}</strong> ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: color,
                        borderRadius: 999,
                        transition: 'width 0.4s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminStatisticsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState('');
  const [svcFilter, setSvcFilter] = useState('ALL');
  const [svcForm, setSvcForm] = useState(EMPTY_SVC_FORM);
  const [svcEditingId, setSvcEditingId] = useState(null);
  const [svcModalOpen, setSvcModalOpen] = useState(false);
  const [svcModalError, setSvcModalError] = useState('');
  const [svcBusy, setSvcBusy] = useState(false);
  const [activityRoleFilter, setActivityRoleFilter] = useState('ALL');
  const [activitySearch, setActivitySearch] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.adminStatistics();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleExport = async (dataset) => {
    setExporting(dataset);
    setError('');
    try {
      await adminApi.exportCsv(dataset);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting('');
    }
  };

  const openCreateSvc = () => {
    setSvcEditingId(null);
    setSvcForm(EMPTY_SVC_FORM);
    setSvcModalError('');
    setSvcModalOpen(true);
  };

  const startEditSvc = (svc) => {
    setSvcEditingId(svc.id);
    setSvcForm({
      name: svc.name || '',
      serviceType: svc.serviceType || 'SOCIAL_SERVICE',
      availableQuantity: svc.availableQuantity ?? 10,
      serviceArea: svc.serviceArea || '',
      contactPhone: svc.contactPhone || '',
      description: svc.description || '',
      status: svc.status || 'ACTIVE',
    });
    setSvcModalError('');
    setSvcModalOpen(true);
  };

  const handleSvcSubmit = async (e) => {
    e.preventDefault();
    setSvcModalError('');
    setError('');
    setMessage('');
    setSvcBusy(true);
    try {
      const payload = {
        name: svcForm.name.trim(),
        serviceType: svcForm.serviceType.trim() || 'SOCIAL_SERVICE',
        availableQuantity: Math.max(0, Number(svcForm.availableQuantity ?? 0)),
        serviceArea: svcForm.serviceArea.trim() || null,
        contactPhone: svcForm.contactPhone.trim() || null,
        description: svcForm.description.trim() || null,
        status: svcForm.status,
      };
      if (svcEditingId) {
        await serviceApi.update(svcEditingId, payload);
        setMessage('Đã cập nhật dịch vụ / thiết bị.');
      } else {
        await serviceApi.create(payload);
        setMessage('Đã tạo dịch vụ / thiết bị mới.');
      }
      setSvcModalOpen(false);
      setSvcEditingId(null);
      setSvcForm(EMPTY_SVC_FORM);
      await loadStats();
    } catch (err) {
      setSvcModalError(err.message);
    } finally {
      setSvcBusy(false);
    }
  };

  const handleSvcDelete = async (id) => {
    if (!window.confirm('Xóa dịch vụ / thiết bị này?')) return;
    setError('');
    setMessage('');
    try {
      await serviceApi.delete(id);
      setMessage('Đã xóa dịch vụ / thiết bị.');
      await loadStats();
    } catch (err) {
      setError(err.message);
    }
  };

  const users = stats?.users || {};
  const reqs = stats?.assistanceRequests || {};
  const dons = stats?.donations || {};
  const fulfill = stats?.fulfillment || {};
  const inv = stats?.inventory || {};
  const svcs = stats?.services || {};
  const stockItems = Array.isArray(inv.stockItems) ? inv.stockItems : [];
  const serviceCatalog = Array.isArray(svcs.catalog) ? svcs.catalog : [];
  const activityHistory = Array.isArray(stats?.activityHistory) ? stats.activityHistory : [];
  const filteredActivities = activityHistory.filter((act) => {
    if (activityRoleFilter !== 'ALL' && act.actorRole !== activityRoleFilter) return false;
    if (!activitySearch.trim()) return true;
    const q = activitySearch.trim().toLowerCase();
    return `${act.actorName || ''} ${act.actorEmail || ''} ${act.actionLabel || ''} ${act.targetCode || ''} ${act.title || ''} ${act.details || ''}`
      .toLowerCase()
      .includes(q);
  });
  const filteredServices = serviceCatalog.filter((s) => {
    if (svcFilter === 'EQUIPMENT') return EQUIPMENT_TYPES.has(s.serviceType);
    if (svcFilter === 'SERVICE') return !EQUIPMENT_TYPES.has(s.serviceType);
    return true;
  });
  const maxStock = Math.max(1, ...stockItems.map((s) => Number(s.available || 0)));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Thống kê bao quát toàn hệ thống</h1>
          <p>Theo dõi tổng thể tài khoản, yêu cầu hỗ trợ, quyên góp, kho vận, bàn giao và dịch vụ xã hội</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadStats} disabled={loading}>
          <RefreshCw size={16} />
          <span>{loading ? 'Đang tải...' : 'Làm mới số liệu'}</span>
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {(() => {
        const overviewBars = [
          {
            key: 'users',
            label: 'Tổng tài khoản',
            value: Number(users.total ?? 0),
            display: String(users.total ?? 0),
            sub: `Hoạt động: ${users.active ?? 0} · Khóa: ${users.locked ?? 0}`,
            color: '#0F766E',
          },
          {
            key: 'requests',
            label: 'Yêu cầu hỗ trợ',
            value: Number(reqs.total ?? 0),
            display: String(reqs.total ?? 0),
            sub: `Đề nghị: ${formatQty(reqs.totalRequestedQuantity || 0)} · Duyệt: ${formatQty(reqs.totalApprovedQuantity || 0)}`,
            color: '#0369A1',
          },
          {
            key: 'donations',
            label: 'Phiếu quyên góp',
            value: Number(dons.total ?? 0),
            display: String(dons.total ?? 0),
            sub: `Đề nghị: ${formatQty(dons.totalOfferedQuantity || 0)} · Nhận: ${formatQty(dons.totalReceivedQuantity || 0)}`,
            color: '#B45309',
          },
          {
            key: 'allocations',
            label: 'Phân bổ & Bàn giao',
            value: Number(fulfill.allocationsTotal ?? 0),
            display: String(fulfill.allocationsTotal ?? 0),
            sub: `Vận chuyển: ${fulfill.shipmentsTotal ?? 0} · Xác nhận: ${fulfill.deliveryConfirmationsTotal ?? 0}`,
            color: '#15803D',
          },
          {
            key: 'stock',
            label: 'Tồn kho khả dụng',
            value: Number(inv.totalStockAvailable ?? 0),
            display: formatQty(inv.totalStockAvailable || 0),
            sub: `Mặt hàng: ${inv.totalItems ?? 0} · Sắp hết: ${inv.lowStockItemsCount ?? 0}`,
            color: '#0D9488',
          },
          {
            key: 'services',
            label: 'Dịch vụ & Thiết bị',
            value: Number(svcs.total ?? 0),
            display: String(svcs.total ?? 0),
            sub: `Đang mở: ${svcs.active ?? 0} · Đăng ký: ${svcs.registrationsTotal ?? 0}`,
            color: '#0E7490',
          },
        ];
        const maxBar = Math.max(1, ...overviewBars.map((b) => b.value));
        return (
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <div className="card-title">
                <BarChart3 size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
                Biểu đồ cột tổng quan toàn hệ thống
              </div>
              <span className="badge badge-neutral">6 chỉ số chính</span>
            </div>
            <div className="card-body">
              <div className="vbar-grid">
                {overviewBars.map((bar) => {
                  const pct = bar.value <= 0 ? 4 : Math.max(10, Math.round((bar.value / maxBar) * 100));
                  return (
                    <div key={bar.key} className="vbar-col">
                      <div className="vbar-value" style={{ color: bar.color }}>{bar.display}</div>
                      <div className="vbar-track">
                        <div className="vbar-fill" style={{ height: `${pct}%`, background: bar.color }} />
                      </div>
                      <div className="vbar-label">{bar.label}</div>
                      <div className="vbar-sub">{bar.sub}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div className="card-title">
            <Activity size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Hạ tầng &amp; Xuất báo cáo nhanh (CSV)
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Danh mục: <strong>{inv.totalCategories ?? 0}</strong> · Điểm tập kết: <strong>{inv.totalCollectionPoints ?? 0}</strong> · Đối tác vận chuyển: <strong>{inv.totalShippingPartners ?? 0}</strong> · Biến động kho: <strong>{inv.movementsTotal ?? 0}</strong>
          </div>
        </div>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {[
            { key: 'requests', label: 'Xuất Yêu cầu hỗ trợ' },
            { key: 'donations', label: 'Xuất Quyên góp' },
            { key: 'allocations', label: 'Xuất Phân bổ' },
            { key: 'shipments', label: 'Xuất Vận chuyển' },
            { key: 'inventory', label: 'Xuất Tồn kho' },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              className="btn btn-outline btn-sm"
              disabled={exporting === btn.key}
              onClick={() => handleExport(btn.key)}
            >
              <Download size={14} />
              <span>{exporting === btn.key ? 'Đang xuất...' : btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 18 }}>
        <BreakdownList title="Tài khoản theo vai trò" data={users.byRole} labelMap={ROLE_LABELS} color="#0F766E" />
        <BreakdownList title="Yêu cầu hỗ trợ theo trạng thái" data={reqs.byStatus} labelMap={STATUS_LABELS} color="#0369A1" />
        <BreakdownList title="Yêu cầu hỗ trợ theo mức độ ưu tiên" data={reqs.byPriority} labelMap={PRIORITY_LABELS} color="#D97706" />
        <BreakdownList title="Phiếu quyên góp theo trạng thái" data={dons.byStatus} labelMap={STATUS_LABELS} color="#B45309" />
        <BreakdownList title="Phân bổ vật tư theo trạng thái" data={fulfill.allocationsByStatus} labelMap={STATUS_LABELS} color="#15803D" />
        <BreakdownList title="Biến động nhập / xuất kho" data={inv.movementsByType} labelMap={STATUS_LABELS} color="#0E7490" />
        <BreakdownList title="Dịch vụ & Thiết bị theo loại" data={svcs.byType} color="#0F766E" />
        <BreakdownList title="Hồ sơ đăng ký dịch vụ theo trạng thái" data={svcs.registrationsByStatus} labelMap={STATUS_LABELS} color="#0284C7" />
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <BarChart3 size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Chi tiết tồn kho toàn hệ thống ({stockItems.length} mặt hàng)
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vật tư</th>
                <th>Đơn vị</th>
                <th>Tổng nhập</th>
                <th>Đã giữ / phân bổ</th>
                <th>Khả dụng</th>
                <th style={{ width: 220 }}>Mức tồn kho</th>
              </tr>
            </thead>
            <tbody>
              {stockItems.length === 0 ? (
                <tr><td colSpan={6}>Chưa có dữ liệu tồn kho.</td></tr>
              ) : (
                stockItems.map((row) => {
                  const avail = Number(row.available || 0);
                  const pct = Math.max(4, Math.min(100, Math.round((avail / maxStock) * 100)));
                  const low = avail < 10;
                  return (
                    <tr key={row.itemId}>
                      <td><strong>{row.itemName}</strong></td>
                      <td>{row.unitSymbol || 'đv'}</td>
                      <td>{formatQty(row.inbound || 0)}</td>
                      <td>{formatQty(row.reserved || 0)}</td>
                      <td>
                        <strong style={{ color: low ? '#DC2626' : '#0F766E' }}>{formatQty(avail)}</strong>
                      </td>
                      <td>
                        <div style={{ height: 8, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${avail <= 0 ? 0 : pct}%`,
                              height: '100%',
                              background: low ? '#DC2626' : '#0F766E',
                              borderRadius: 999,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div className="card-title">
            <History size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Lịch sử hoạt động chi tiết của Người dùng &amp; Điều phối viên ({filteredActivities.length})
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="filter-pills" style={{ margin: 0 }}>
              <button
                type="button"
                className={`filter-pill ${activityRoleFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setActivityRoleFilter('ALL')}
              >
                Tất cả ({activityHistory.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${activityRoleFilter === 'USER' ? 'active' : ''}`}
                onClick={() => setActivityRoleFilter('USER')}
              >
                Người dùng ({activityHistory.filter((a) => a.actorRole === 'USER').length})
              </button>
              <button
                type="button"
                className={`filter-pill ${activityRoleFilter === 'COORDINATOR' ? 'active' : ''}`}
                onClick={() => setActivityRoleFilter('COORDINATOR')}
              >
                Điều phối viên ({activityHistory.filter((a) => a.actorRole === 'COORDINATOR').length})
              </button>
            </div>
            <input
              className="form-control"
              style={{ width: 240 }}
              placeholder="Tìm tên, email, mã, nội dung..."
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Người thực hiện</th>
                <th>Vai trò</th>
                <th>Hành động</th>
                <th>Mã / Đối tượng</th>
                <th>Chi tiết</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.length === 0 ? (
                <tr><td colSpan={7}>Chưa có lịch sử hoạt động phù hợp.</td></tr>
              ) : (
                filteredActivities.slice(0, 100).map((act) => (
                  <tr key={act.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{formatDateTime(act.timestamp)}</td>
                    <td>
                      <strong>{act.actorName || '—'}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{act.actorEmail || '—'}</div>
                    </td>
                    <td>
                      <span className={`badge ${act.actorRole === 'COORDINATOR' ? 'badge-warning' : 'badge-info'}`}>
                        {act.actorRole === 'COORDINATOR' ? 'Điều phối viên' : 'Người dùng'}
                      </span>
                    </td>
                    <td><strong>{act.actionLabel}</strong></td>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{act.targetCode}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{act.title}</div>
                    </td>
                    <td style={{ fontSize: '0.82rem', maxWidth: 280 }}>{act.details || '—'}</td>
                    <td><StatusBadge status={act.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div className="card-title">
            <Building2 size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Thống kê &amp; Quản trị danh sách Thiết bị và Dịch vụ ({filteredServices.length})
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="filter-pills" style={{ margin: 0 }}>
              <button
                type="button"
                className={`filter-pill ${svcFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setSvcFilter('ALL')}
              >
                Tất cả ({serviceCatalog.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${svcFilter === 'EQUIPMENT' ? 'active' : ''}`}
                onClick={() => setSvcFilter('EQUIPMENT')}
              >
                Thiết bị ({serviceCatalog.filter((s) => EQUIPMENT_TYPES.has(s.serviceType)).length})
              </button>
              <button
                type="button"
                className={`filter-pill ${svcFilter === 'SERVICE' ? 'active' : ''}`}
                onClick={() => setSvcFilter('SERVICE')}
              >
                Dịch vụ ({serviceCatalog.filter((s) => !EQUIPMENT_TYPES.has(s.serviceType)).length})
              </button>
            </div>
            <button type="button" className="btn btn-gold btn-sm" onClick={openCreateSvc}>
              <Plus size={15} strokeWidth={2.2} />
              <span>Thêm thiết bị / dịch vụ</span>
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên thiết bị / dịch vụ</th>
                <th>Phân nhóm</th>
                <th>Loại</th>
                <th>Số lượng còn</th>
                <th>Khu vực</th>
                <th>SĐT liên hệ</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.length === 0 ? (
                <tr><td colSpan={8}>Chưa có thiết bị hoặc dịch vụ nào.</td></tr>
              ) : (
                filteredServices.map((s) => {
                  const isEquipment = EQUIPMENT_TYPES.has(s.serviceType);
                  const qty = Number(s.availableQuantity ?? 0);
                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        {s.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{s.description}</div>}
                      </td>
                      <td>
                        <span className={`badge ${isEquipment ? 'badge-warning' : 'badge-info'}`}>
                          {isEquipment ? 'Thiết bị' : 'Dịch vụ'}
                        </span>
                      </td>
                      <td><span className="badge badge-neutral">{s.serviceType}</span></td>
                      <td><strong style={{ color: qty > 0 ? '#0F766E' : '#DC2626' }}>{qty}</strong></td>
                      <td>{s.serviceArea || '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{s.contactPhone || '—'}</td>
                      <td><StatusBadge status={s.status} /></td>
                      <td style={{ textAlign: 'center' }}>
                        <RowActionMenu
                          actions={[
                            { label: 'Chỉnh sửa', icon: Pencil, variant: 'primary', onClick: () => startEditSvc(s) },
                            { label: 'Xóa', icon: Trash2, variant: 'danger', dividerBefore: true, onClick: () => handleSvcDelete(s.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div className="card-title">
            <History size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Lịch sử hoạt động chi tiết của Người dùng &amp; Điều phối viên ({filteredActivities.length})
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="filter-pills" style={{ margin: 0 }}>
              <button
                type="button"
                className={`filter-pill ${activityRoleFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setActivityRoleFilter('ALL')}
              >
                Tất cả ({activityHistory.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${activityRoleFilter === 'USER' ? 'active' : ''}`}
                onClick={() => setActivityRoleFilter('USER')}
              >
                Người dùng ({activityHistory.filter((a) => a.actorRole === 'USER').length})
              </button>
              <button
                type="button"
                className={`filter-pill ${activityRoleFilter === 'COORDINATOR' ? 'active' : ''}`}
                onClick={() => setActivityRoleFilter('COORDINATOR')}
              >
                Điều phối viên ({activityHistory.filter((a) => a.actorRole === 'COORDINATOR').length})
              </button>
            </div>
            <input
              className="form-control"
              style={{ width: 240 }}
              placeholder="Tìm tên, email, mã, nội dung..."
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Người thực hiện</th>
                <th>Vai trò</th>
                <th>Hành động</th>
                <th>Mã / Đối tượng</th>
                <th>Chi tiết</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.length === 0 ? (
                <tr><td colSpan={7}>Chưa có lịch sử hoạt động phù hợp.</td></tr>
              ) : (
                filteredActivities.slice(0, 100).map((act) => (
                  <tr key={act.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{formatDateTime(act.timestamp)}</td>
                    <td>
                      <strong>{act.actorName || '—'}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{act.actorEmail || '—'}</div>
                    </td>
                    <td>
                      <span className={`badge ${act.actorRole === 'COORDINATOR' ? 'badge-warning' : 'badge-info'}`}>
                        {act.actorRole === 'COORDINATOR' ? 'Điều phối viên' : 'Người dùng'}
                      </span>
                    </td>
                    <td><strong>{act.actionLabel}</strong></td>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700 }}>{act.targetCode}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{act.title}</div>
                    </td>
                    <td style={{ fontSize: '0.82rem', maxWidth: 280 }}>{act.details || '—'}</td>
                    <td><StatusBadge status={act.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {svcModalOpen && (
        <div className="modal-backdrop" onClick={() => setSvcModalOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{svcEditingId ? 'Chỉnh sửa thiết bị / dịch vụ' : 'Thêm thiết bị / dịch vụ mới'}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSvcModalOpen(false)} aria-label="Đóng">
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              {svcModalError && <div className="alert alert-error">{svcModalError}</div>}
              <form onSubmit={handleSvcSubmit}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tên thiết bị / dịch vụ *</label>
                    <input className="form-control" value={svcForm.name} onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Mã loại *</label>
                    <select className="form-control" value={svcForm.serviceType} onChange={(e) => setSvcForm({ ...svcForm, serviceType: e.target.value })}>
                      <option value="EQUIPMENT">EQUIPMENT (Thiết bị)</option>
                      <option value="MOBILITY">MOBILITY (Thiết bị di chuyển)</option>
                      <option value="TEMPORARY_SHELTER">TEMPORARY_SHELTER (Chỗ ở tạm)</option>
                      <option value="SOCIAL_SERVICE">SOCIAL_SERVICE (Dịch vụ xã hội)</option>
                      <option value="HEALTHCARE">HEALTHCARE (Y tế lưu động)</option>
                      <option value="CLEAN_WATER">CLEAN_WATER (Nước sạch)</option>
                      <option value="EDUCATION">EDUCATION (Giáo dục)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số lượng khả dụng *</label>
                    <input type="number" min="0" step="1" className="form-control" value={svcForm.availableQuantity} onChange={(e) => setSvcForm({ ...svcForm, availableQuantity: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Trạng thái</label>
                    <select className="form-control" value={svcForm.status} onChange={(e) => setSvcForm({ ...svcForm, status: e.target.value })}>
                      <option value="ACTIVE">Hoạt động</option>
                      <option value="INACTIVE">Ngừng hoạt động</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Khu vực áp dụng</label>
                    <input className="form-control" value={svcForm.serviceArea} onChange={(e) => setSvcForm({ ...svcForm, serviceArea: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Điện thoại liên hệ</label>
                    <input className="form-control" value={svcForm.contactPhone} onChange={(e) => setSvcForm({ ...svcForm, contactPhone: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Mô tả chi tiết</label>
                  <textarea className="form-control" rows={3} value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setSvcModalOpen(false)}>Hủy</button>
                  <button type="submit" className="btn btn-gold" disabled={svcBusy}>
                    {svcBusy ? 'Đang lưu...' : svcEditingId ? 'Cập nhật' : 'Tạo mới'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
