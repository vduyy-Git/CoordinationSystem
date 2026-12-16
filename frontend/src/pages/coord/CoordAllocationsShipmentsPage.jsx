import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Eye, Phone } from 'lucide-react';
import { allocationApi, requestApi, serviceApi } from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDateTime, formatQty } from '../../utils/format';

export default function CoordAllocationsShipmentsPage() {
  const [tab, setTab] = useState('materials');
  const [requests, setRequests] = useState([]);
  const [reqItems, setReqItems] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [serviceRegs, setServiceRegs] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [detail, setDetail] = useState(null);
  const [serviceDetail, setServiceDetail] = useState(null);

  const loadAll = async () => {
    try {
      const [reqRows, itemRows, allocRows, regRows] = await Promise.all([
        requestApi.all(),
        requestApi.allItems(),
        allocationApi.all(),
        serviceApi.allRegistrations().catch(() => []),
      ]);
      setRequests(reqRows);
      setReqItems(itemRows);
      setAllocations(allocRows);
      setServiceRegs(Array.isArray(regRows) ? regRows : []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const itemsByReq = new Map();
  reqItems.forEach((ri) => {
    const rid = ri.request?.id;
    if (!rid) return;
    if (!itemsByReq.has(rid)) itemsByReq.set(rid, []);
    itemsByReq.get(rid).push(ri);
  });

  const allocByReq = new Map();
  allocations.forEach((a) => {
    const rid = a.request?.id;
    if (!rid) return;
    if (a.status === 'IN_PROGRESS' || !allocByReq.has(rid)) {
      allocByReq.set(rid, a);
    }
  });

  const handleConfirmPickup = async (req) => {
    if (!window.confirm(`Xác nhận người dân đã đến điểm tập kết nhận đủ vật tư cho đơn ${req.requestCode}?`)) return;
    setError('');
    setMessage('');
    try {
      await requestApi.confirmPickup(req.id);
      setMessage(`Đã xác nhận bàn giao hoàn tất cho đơn ${req.requestCode}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConfirmServicePickup = async (reg) => {
    const code = `DV-${String(reg.id).padStart(4, '0')}`;
    if (!window.confirm(`Xác nhận người dân đã đến nhận / hoàn tất hỗ trợ cho đơn ${code}?`)) return;
    setError('');
    setMessage('');
    try {
      await serviceApi.updateRegistrationStatus(reg.id, 'COMPLETED');
      setMessage(`Đã xác nhận bàn giao hoàn tất cho đơn ${code}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const parseServiceInfo = (reg) => {
    const raw = String(reg?.requestDetails || '');
    const parts = raw.split('|').map((s) => s.trim()).filter(Boolean);
    let qty = '1';
    let priority = 'NORMAL';
    let address = '';
    let approved = '';
    parts.forEach((p) => {
      if (/^Số lượng:\s*\d+/i.test(p)) qty = p.replace(/^Số lượng:\s*/i, '').trim();
      else if (/^Mức độ ưu tiên:/i.test(p)) priority = p.replace(/^Mức độ ưu tiên:\s*/i, '').trim().toUpperCase();
      else if (/^Địa chỉ:/i.test(p)) address = p.replace(/^Địa chỉ:\s*/i, '').trim();
      else if (/^\[Duyệt một phần:/i.test(p)) {
        const m = p.match(/\[Duyệt một phần:\s*([^\]]+)\]/i);
        if (m) approved = m[1].trim();
      }
    });
    return {
      qty,
      priority: ['URGENT', 'HIGH', 'NORMAL', 'LOW'].includes(priority) ? priority : 'NORMAL',
      address: address || reg?.user?.address || reg?.service?.serviceArea || '—',
      approved,
    };
  };

  const waitingPickup = requests.filter((r) => r.status === 'FULFILLING');
  const waitingServicePickup = serviceRegs.filter((r) => r.status === 'APPROVED' || r.status === 'PARTIALLY_APPROVED');
  const materialHistoryRows = requests
    .filter((r) => ['COMPLETED', 'CANCELLED'].includes(r.status))
    .map((req) => {
      const lines = (itemsByReq.get(req.id) || []).filter((l) => Number(l.approvedQuantity || l.requestedQuantity) > 0);
      const itemsText = lines.length > 0
        ? lines.map((l) => `${l.item?.name}: ${formatQty(Number(l.approvedQuantity) > 0 ? l.approvedQuantity : l.requestedQuantity)} ${l.item?.unit?.symbol || ''}`.trim()).join(', ')
        : req.title;
      return {
        key: `req-${req.id}`,
        code: allocByReq.get(req.id)?.allocationCode || req.requestCode,
        recipientName: req.recipient?.fullName || '—',
        title: itemsText,
        status: req.status,
        time: req.approvedAt || req.createdAt,
      };
    })
    .sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));

  const serviceHistoryRows = serviceRegs
    .filter((reg) => ['COMPLETED', 'REJECTED'].includes(reg.status))
    .map((reg) => ({
      key: `svc-${reg.id}`,
      code: `DV-${String(reg.id).padStart(4, '0')}`,
      recipientName: reg.user?.fullName || '—',
      title: reg.service?.name || 'Dịch vụ xã hội / Thiết bị',
      status: reg.status,
      time: reg.createdAt,
    }))
    .sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Chờ nhận &amp; Bàn giao tại điểm tập kết</h1>
          <p>Theo dõi các đơn đã duyệt trong hạn 24 giờ để người dân đến nhận trực tiếp tại điểm tập kết</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${tab === 'materials' ? 'active' : ''}`}
          onClick={() => setTab('materials')}
        >
          Chờ nhận vật tư ({waitingPickup.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'services' ? 'active' : ''}`}
          onClick={() => setTab('services')}
        >
          Chờ nhận dịch vụ xã hội &amp; thiết bị ({waitingServicePickup.length})
        </button>
      </div>

      {tab === 'materials' && (
        <>
          <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách chờ nhận vật tư ({waitingPickup.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã đơn nhận (UUID)</th>
                <th>Người nhận</th>
                <th>Vật tư đã giữ kho</th>
                <th>Ưu tiên</th>
                <th>Hạn nhận (24h)</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {waitingPickup.length === 0 ? (
                <tr><td colSpan={7}>Hiện không có đơn nào đang chờ nhận tại điểm tập kết.</td></tr>
              ) : (
                waitingPickup.map((req) => {
                  const alloc = allocByReq.get(req.id);
                  const lines = (itemsByReq.get(req.id) || []).filter((l) => Number(l.approvedQuantity) > 0);
                  const deadline = req.approvedAt
                    ? new Date(new Date(req.approvedAt).getTime() + 24 * 60 * 60 * 1000)
                    : null;
                  return (
                    <tr key={req.id}>
                      <td>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--primary)' }}>
                          {alloc?.allocationCode || req.requestCode}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>{req.requestCode}</div>
                      </td>
                      <td>
                        <strong>{req.recipient?.fullName || '—'}</strong>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-light)' }}>
                          <Phone size={12} strokeWidth={1.75} />
                          <span>{req.recipient?.phone || '—'}</span>
                        </div>
                      </td>
                      <td>
                        {lines.map((l) => (
                          <div key={l.id} style={{ fontSize: '0.82rem' }}>
                            • {l.item?.name}: <strong>{formatQty(l.approvedQuantity)}</strong> {l.item?.unit?.symbol}
                          </div>
                        ))}
                      </td>
                      <td><PriorityBadge priority={req.priority} /></td>
                      <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={13} strokeWidth={1.75} style={{ color: 'var(--accent)' }} />
                          <span>{deadline ? formatDateTime(deadline) : '24 giờ'}</span>
                        </span>
                      </td>
                      <td><StatusBadge status={req.status} /></td>
                      <td style={{ textAlign: 'center' }}>
                        <RowActionMenu
                          actions={[
                            {
                              label: 'Xác nhận đã nhận',
                              icon: CheckCircle2,
                              variant: 'success',
                              onClick: () => handleConfirmPickup(req),
                            },
                            {
                              label: 'Xem chi tiết',
                              icon: Eye,
                              variant: 'primary',
                              onClick: () => setDetail({ req, alloc, lines }),
                            },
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

      <div className="card">
        <div className="card-header">
          <div className="card-title">Lịch sử ({materialHistoryRows.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã đơn / Yêu cầu</th>
                <th>Người nhận</th>
                <th>Vật tư</th>
                <th>Trạng thái</th>
                <th>Thời gian duyệt</th>
              </tr>
            </thead>
            <tbody>
              {materialHistoryRows.length === 0 ? (
                <tr><td colSpan={5}>Chưa có lịch sử bàn giao hoặc hết hạn.</td></tr>
              ) : (
                materialHistoryRows.map((row) => (
                  <tr key={row.key}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {row.code}
                    </td>
                    <td>{row.recipientName}</td>
                    <td>{row.title}</td>
                    <td><StatusBadge status={row.status} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(row.time)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {tab === 'services' && (
        <>
          <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách chờ nhận dịch vụ xã hội &amp; thiết bị ({waitingServicePickup.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã đơn nhận</th>
                <th>Người nhận</th>
                <th>Dịch vụ / Thiết bị</th>
                <th>Ưu tiên</th>
                <th>Thời gian đăng ký</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {waitingServicePickup.length === 0 ? (
                <tr><td colSpan={7}>Hiện không có đơn dịch vụ xã hội / thiết bị nào đang chờ nhận.</td></tr>
              ) : (
                waitingServicePickup.map((reg) => {
                  const info = parseServiceInfo(reg);
                  const code = `DV-${String(reg.id).padStart(4, '0')}`;
                  return (
                    <tr key={reg.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                        {code}
                      </td>
                      <td>
                        <strong>{reg.user?.fullName || '—'}</strong>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-light)', marginTop: 2 }}>
                          <Phone size={12} strokeWidth={1.75} />
                          <span>{reg.user?.phone || reg.user?.email || '—'}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem' }}>
                          • {reg.service?.name || '—'}: <strong>{info.approved ? info.approved : info.qty}</strong>
                        </div>
                      </td>
                      <td><PriorityBadge priority={info.priority} /></td>
                      <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDateTime(reg.createdAt)}</td>
                      <td><StatusBadge status={reg.status} /></td>
                      <td style={{ textAlign: 'center' }}>
                        <RowActionMenu
                          actions={[
                            {
                              label: 'Xác nhận đã nhận',
                              icon: CheckCircle2,
                              variant: 'success',
                              onClick: () => handleConfirmServicePickup(reg),
                            },
                            {
                              label: 'Xem chi tiết',
                              icon: Eye,
                              variant: 'primary',
                              onClick: () => setServiceDetail({ reg, info, code }),
                            },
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

      <div className="card">
        <div className="card-header">
          <div className="card-title">Lịch sử ({serviceHistoryRows.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã đơn / Yêu cầu</th>
                <th>Người nhận</th>
                <th>Dịch vụ / Thiết bị</th>
                <th>Trạng thái</th>
                <th>Thời gian đăng ký</th>
              </tr>
            </thead>
            <tbody>
              {serviceHistoryRows.length === 0 ? (
                <tr><td colSpan={5}>Chưa có lịch sử bàn giao hoặc từ chối.</td></tr>
              ) : (
                serviceHistoryRows.map((row) => (
                  <tr key={row.key}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {row.code}
                    </td>
                    <td>{row.recipientName}</td>
                    <td>{row.title}</td>
                    <td><StatusBadge status={row.status} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(row.time)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {serviceDetail && (
        <div className="modal-backdrop" onClick={() => setServiceDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Chi tiết đơn chờ nhận {serviceDetail.code}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setServiceDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 14, fontSize: '0.9rem' }}>
                <strong>Người nhận:</strong> {serviceDetail.reg.user?.fullName} ({serviceDetail.reg.user?.phone || serviceDetail.reg.user?.email || '—'})<br />
                <strong>Địa chỉ:</strong> {serviceDetail.info.address}<br />
                <strong>Dịch vụ / Thiết bị:</strong> {serviceDetail.reg.service?.name || '—'}<br />
                <strong>Chi tiết:</strong> {serviceDetail.reg.requestDetails || '—'}
              </p>
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Chi tiết đơn chờ nhận {detail.alloc?.allocationCode || detail.req.requestCode}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 14, fontSize: '0.9rem' }}>
                <strong>Người nhận:</strong> {detail.req.recipient?.fullName} ({detail.req.recipient?.phone || '—'})<br />
                <strong>Địa chỉ:</strong> {detail.req.deliveryAddress}<br />
                <strong>Ghi chú hạn nhận:</strong> {detail.alloc?.note || 'Nhận trong 24 giờ kể từ lúc duyệt'}
              </p>
              <table className="data-table">
                <thead>
                  <tr><th>Vật tư</th><th>Số lượng đã duyệt giữ kho</th></tr>
                </thead>
                <tbody>
                  {detail.lines.map((l) => (
                    <tr key={l.id}>
                      <td>{l.item?.name}</td>
                      <td><strong>{formatQty(l.approvedQuantity)} {l.item?.unit?.symbol}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
