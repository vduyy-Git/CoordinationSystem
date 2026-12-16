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

const SUPPLY_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'PARTIALLY_APPROVED',
  'FULFILLING',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
];

const SERVICE_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'PARTIALLY_APPROVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
];

function BreakdownList({ title, data = {}, keys = null, labelMap = {}, color = '#0F766E' }) {
  const source = data || {};
  const orderedKeys = Array.isArray(keys)
    ? [...keys, ...Object.keys(source).filter((k) => !keys.includes(k))]
    : Object.keys(source);
  const entries = orderedKeys.map((k) => [k, Number(source[k] || 0)]);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);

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
  const [exportFormat, setExportFormat] = useState('pdf'); // 'csv' | 'doc' | 'pdf'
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

  const openPdfPrintWindow = (tableData) => {
    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) {
      throw new Error('Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup để xuất PDF.');
    }
    const escHtml = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const headers = Array.isArray(tableData?.headers) ? tableData.headers : [];
    const rows = Array.isArray(tableData?.rows) ? tableData.rows : [];
    const now = new Date();
    const nowText = now.toLocaleString('vi-VN');
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const dateLine = `Đà Nẵng, ngày ${dd} tháng ${mm} năm ${yyyy}`;
    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(tableData?.title || 'Báo cáo hệ thống')}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: "Times New Roman", Arial, sans-serif; color: #1e293b; margin: 0; padding: 12px; }
    .rpt-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 10px; border-bottom: 2px solid #0f766e; margin-bottom: 14px; }
    .org-name { font-size: 13px; font-weight: 700; color: #0f5132; text-transform: uppercase; }
    .org-sub { font-size: 12px; color: #475569; margin-top: 2px; }
    .nation-box { text-align: center; }
    .nation { font-size: 13px; font-weight: 700; text-transform: uppercase; }
    .motto { font-size: 12px; font-weight: 700; text-decoration: underline; margin-top: 2px; }
    h1 { font-size: 18px; color: #0B2545; text-align: center; text-transform: uppercase; margin: 0 0 6px; }
    .meta { font-size: 12px; color: #475569; text-align: center; font-style: italic; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; font-size: 12px; }
    th { background: #0B2545; color: #fff; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    .rpt-footer { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-top: 22px; padding-top: 12px; border-top: 1px solid #cbd5e1; font-size: 12px; page-break-inside: avoid; }
    .footer-meta { color: #475569; line-height: 1.5; }
    .sign-box { text-align: center; min-width: 220px; }
    .sign-title { font-weight: 700; margin-top: 4px; text-transform: uppercase; }
    .sign-note { color: #64748b; font-size: 11px; margin-top: 38px; }
  </style>
</head>
<body>
  <h1>${escHtml(tableData?.title || 'Báo cáo hệ thống')}</h1>
  <div class="meta">Ngày xuất báo cáo: ${escHtml(nowText)}</div>
  <table>
    <thead><tr>${headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>
  <footer class="rpt-footer">
    <div class="footer-meta">
      <div><strong>Nguồn dữ liệu:</strong> Hệ thống Điều phối Hỗ trợ (Coordination System)</div>
      <div>Xuất tự động lúc ${escHtml(nowText)}</div>
    </div>
    <div class="sign-box">
      <div><em>${escHtml(dateLine)}</em></div>
      <div class="sign-title">Người lập báo cáo</div>
      <div class="sign-note">(Ký và ghi rõ họ tên)</div>
    </div>
  </footer>
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 200);
    };
  </script>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleExport = async (dataset) => {
    setExporting(dataset);
    setError('');
    try {
      if (exportFormat === 'doc') {
        await adminApi.exportDoc(dataset);
      } else if (exportFormat === 'pdf') {
        const tableData = await adminApi.exportJson(dataset);
        openPdfPrintWindow(tableData);
      } else {
        await adminApi.exportCsv(dataset);
      }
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
  const topAccounts = Array.isArray(stats?.topAccounts) ? stats.topAccounts : [];
  const fulfillmentRates = stats?.fulfillmentRates || {};
  const topProducts = Array.isArray(stats?.topProducts) ? stats.topProducts : [];
  const maxProductReq = Math.max(1, ...topProducts.map((p) => Number(p.requestCount || 0)));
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

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div className="card-title">
            <Download size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Xuất dữ liệu báo cáo ({exportFormat.toUpperCase()})
          </div>
          <div className="filter-pills" style={{ margin: 0 }}>
            <button
              type="button"
              className={`filter-pill ${exportFormat === 'pdf' ? 'active' : ''}`}
              onClick={() => setExportFormat('pdf')}
            >
              PDF (.pdf)
            </button>
            <button
              type="button"
              className={`filter-pill ${exportFormat === 'doc' ? 'active' : ''}`}
              onClick={() => setExportFormat('doc')}
            >
              Word (.doc)
            </button>
            <button
              type="button"
              className={`filter-pill ${exportFormat === 'csv' ? 'active' : ''}`}
              onClick={() => setExportFormat('csv')}
            >
              Excel / CSV (.csv)
            </button>
          </div>
        </div>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {[
            { key: 'account-activity', label: 'Tài khoản yêu cầu / trao tặng (tất cả)' },
            { key: 'fulfillment-rate', label: 'Tỉ lệ đáp ứng nhu cầu' },
            { key: 'product-demand', label: 'Sản phẩm & dịch vụ theo lượt yêu cầu (tất cả)' },
            { key: 'requests-by-status', label: 'Yêu cầu theo trạng thái (Vật tư & Dịch vụ)' },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              className="btn btn-gold btn-sm"
              disabled={exporting === btn.key}
              onClick={() => handleExport(btn.key)}
            >
              <Download size={14} />
              <span>{exporting === btn.key ? 'Đang xuất...' : btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div className="card-title">
            <Activity size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Tỉ lệ đáp ứng nhu cầu
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Tổng hợp: <strong>{fulfillmentRates.overallRate ?? 0}%</strong> ({fulfillmentRates.overallFulfilledRequests ?? 0}/{fulfillmentRates.overallTotalRequests ?? 0} lượt)
          </span>
        </div>
        <div className="card-body">
          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            {[
              {
                label: 'Tổng hợp toàn hệ thống',
                rate: Number(fulfillmentRates.overallRate ?? 0),
                sub: `${fulfillmentRates.overallFulfilledRequests ?? 0}/${fulfillmentRates.overallTotalRequests ?? 0} lượt được đáp ứng`,
                color: '#0F766E',
              },
              {
                label: 'Yêu cầu vật tư (theo lượt)',
                rate: Number(fulfillmentRates.supplyRequestRate ?? 0),
                sub: `${fulfillmentRates.supplyFulfilledRequests ?? 0}/${fulfillmentRates.supplyTotalRequests ?? 0} đơn đã duyệt / hoàn thành`,
                color: '#0369A1',
              },
              {
                label: 'Yêu cầu vật tư (theo số lượng)',
                rate: Number(fulfillmentRates.supplyQtyRate ?? 0),
                sub: `${formatQty(fulfillmentRates.supplyApprovedQty ?? 0)}/${formatQty(fulfillmentRates.supplyRequestedQty ?? 0)} đơn vị được duyệt`,
                color: '#15803D',
              },
              {
                label: 'Dịch vụ xã hội & thiết bị',
                rate: Number(fulfillmentRates.serviceRequestRate ?? 0),
                sub: `${fulfillmentRates.serviceFulfilledRequests ?? 0}/${fulfillmentRates.serviceTotalRequests ?? 0} lượt đã duyệt / hoàn thành`,
                color: '#B45309',
              },
            ].map((item) => (
              <div key={item.label} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: '#FAFAF8' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-mid)' }}>{item.label}</span>
                  <strong style={{ fontSize: '1.1rem', color: item.color }}>{item.rate}%</strong>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden', marginBottom: 6 }}>
                  <div style={{ width: `${Math.min(100, Math.max(0, item.rate))}%`, height: '100%', background: item.color, borderRadius: 999 }} />
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">Top 10 tài khoản có lượt yêu cầu hỗ trợ / trao tặng cao nhất</div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Tài khoản</th>
                  <th>Yêu cầu</th>
                  <th>Trao tặng</th>
                  <th>Tổng lượt</th>
                </tr>
              </thead>
              <tbody>
                {topAccounts.length === 0 ? (
                  <tr><td colSpan={5}>Chưa có dữ liệu tài khoản.</td></tr>
                ) : (
                  topAccounts.map((acc, idx) => (
                    <tr key={acc.userId || idx}>
                      <td><strong>{idx + 1}</strong></td>
                      <td>
                        <strong>{acc.fullName}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{acc.email}</div>
                      </td>
                      <td>{acc.requestCount}</td>
                      <td>{acc.donationCount}</td>
                      <td><strong style={{ color: '#0F766E' }}>{acc.totalCount}</strong></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">Top 10 sản phẩm có lượt yêu cầu cao nhất</div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Vật tư &amp; Dịch vụ/Thiết bị</span>
          </div>
          <div className="card-body">
            {topProducts.length === 0 ? (
              <p style={{ color: 'var(--text-light)', margin: 0 }}>Chưa có dữ liệu lượt yêu cầu sản phẩm.</p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {topProducts.map((p, idx) => {
                  const cnt = Number(p.requestCount || 0);
                  const pct = Math.max(6, Math.round((cnt / maxProductReq) * 100));
                  const isSupply = p.categoryType === 'Vật tư';
                  const barColor = isSupply ? '#0369A1' : '#B45309';
                  return (
                    <div key={p.id || idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', marginBottom: 4, gap: 8 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          <strong>{idx + 1}. {p.name}</strong>
                          <span className={`badge ${isSupply ? 'badge-info' : 'badge-warning'}`} style={{ fontSize: '0.7rem' }}>
                            {isSupply ? 'Vật tư' : 'DV & Thiết bị'}
                          </span>
                        </span>
                        <strong style={{ color: barColor, whiteSpace: 'nowrap' }}>{cnt} lượt</strong>
                      </div>
                      <div style={{ height: 7, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: barColor, borderRadius: 999 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <BreakdownList
          title="Yêu cầu vật tư theo trạng thái"
          data={reqs.byStatus}
          keys={SUPPLY_REQUEST_STATUSES}
          labelMap={STATUS_LABELS}
          color="#0369A1"
        />
        <BreakdownList
          title="Yêu cầu dịch vụ xã hội & thiết bị theo trạng thái"
          data={svcs.registrationsByStatus}
          keys={SERVICE_REQUEST_STATUSES}
          labelMap={STATUS_LABELS}
          color="#0284C7"
        />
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
