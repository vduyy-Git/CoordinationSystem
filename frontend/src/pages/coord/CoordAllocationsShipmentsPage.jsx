import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Eye, Phone } from 'lucide-react';
import { allocationApi, requestApi } from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDateTime, formatQty } from '../../utils/format';

export default function CoordAllocationsShipmentsPage() {
  const [requests, setRequests] = useState([]);
  const [reqItems, setReqItems] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [detail, setDetail] = useState(null);

  const loadAll = async () => {
    try {
      const [reqRows, itemRows, allocRows] = await Promise.all([
        requestApi.all(),
        requestApi.allItems(),
        allocationApi.all(),
      ]);
      setRequests(reqRows);
      setReqItems(itemRows);
      setAllocations(allocRows);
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

  const waitingPickup = requests.filter((r) => r.status === 'FULFILLING');
  const historyRows = requests.filter((r) => ['COMPLETED', 'CANCELLED'].includes(r.status));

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

      <div className="card">
        <div className="card-header">
          <div className="card-title">Đơn chờ người dân đến nhận trong 24h ({waitingPickup.length})</div>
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
          <div className="card-title">Lịch sử đã bàn giao &amp; Quá hạn hoàn kho ({historyRows.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã đơn / Yêu cầu</th>
                <th>Người nhận</th>
                <th>Tiêu đề</th>
                <th>Trạng thái</th>
                <th>Thời gian duyệt</th>
              </tr>
            </thead>
            <tbody>
              {historyRows.length === 0 ? (
                <tr><td colSpan={5}>Chưa có lịch sử bàn giao hoặc hết hạn.</td></tr>
              ) : (
                historyRows.map((req) => {
                  const alloc = allocByReq.get(req.id);
                  return (
                    <tr key={req.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        {alloc?.allocationCode || req.requestCode}
                      </td>
                      <td>{req.recipient?.fullName || '—'}</td>
                      <td>{req.title}</td>
                      <td><StatusBadge status={req.status} /></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(req.approvedAt || req.createdAt)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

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
