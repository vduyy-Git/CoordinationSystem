import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Phone, XCircle } from 'lucide-react';
import { attachmentApi, requestApi } from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDate, formatQty } from '../../utils/format';

export default function CoordRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Partial approval / detail modal
  const [partialModal, setPartialModal] = useState(null); // { request, lines, reason, attachments }

  const loadData = async () => {
    try {
      const [reqs, items] = await Promise.all([requestApi.all(), requestApi.allItems()]);
      setRequests(reqs);
      setAllItems(items);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const itemsByRequest = new Map();
  allItems.forEach((line) => {
    const reqId = line.request?.id;
    if (!reqId) return;
    if (!itemsByRequest.has(reqId)) itemsByRequest.set(reqId, []);
    itemsByRequest.get(reqId).push(line);
  });

  const decide = async (id, action) => {
    setError('');
    setMessage('');
    try {
      if (action === 'approve') await requestApi.approve(id);
      else await requestApi.reject(id);
      setMessage(action === 'approve' ? 'Đã duyệt toàn bộ yêu cầu.' : 'Đã từ chối yêu cầu.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const openInspectModal = async (req) => {
    setError('');
    const lines = (itemsByRequest.get(req.id) || []).map((l) => ({
      ...l,
      draftApproved: l.approvedQuantity > 0 ? l.approvedQuantity : l.requestedQuantity,
    }));
    const attachments = await attachmentApi.byOwner('ASSISTANCE_REQUEST', req.id).catch(() => []);
    setPartialModal({ request: req, lines, reason: '', attachments });
  };

  const submitPartialApprove = async (e) => {
    e.preventDefault();
    if (!partialModal) return;
    setError('');
    setMessage('');
    try {
      await requestApi.approvePartial(partialModal.request.id, {
        reason: partialModal.reason.trim() || null,
        items: partialModal.lines.map((l) => ({
          requestItemId: l.id,
          approvedQuantity: Number(l.draftApproved),
        })),
      });
      setMessage(`Đã duyệt một phần yêu cầu ${partialModal.request.requestCode}.`);
      setPartialModal(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const processedStatuses = new Set(['APPROVED', 'PARTIALLY_APPROVED', 'ALLOCATING', 'FULFILLING', 'COMPLETED']);
  const filtered = requests.filter((r) => {
    const st = String(r.status || '').toUpperCase();
    const pr = String(r.priority || '').toUpperCase();
    if (filter === 'pending' && st !== 'PENDING') return false;
    if (filter === 'urgent' && pr !== 'URGENT') return false;
    if (filter === 'processed' && !processedStatuses.has(st)) return false;
    if (filter === 'rejected' && st !== 'REJECTED') return false;
    if (priorityFilter && pr !== priorityFilter) return false;
    const text = `${r.requestCode} ${r.title} ${r.deliveryAddress} ${r.recipient?.fullName || ''} ${r.recipient?.phone || ''}`.toLowerCase();
    return !search.trim() || text.includes(search.trim().toLowerCase());
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Tiếp nhận &amp; Duyệt yêu cầu hỗ trợ</h1>
          <p>Duyệt toàn bộ, duyệt một phần theo từng dòng vật tư hoặc từ chối yêu cầu</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        {[
          ['all', `Tất cả (${requests.length})`],
          ['pending', `Chờ duyệt (${requests.filter((r) => r.status === 'PENDING').length})`],
          ['urgent', `Khẩn cấp (${requests.filter((r) => r.priority === 'URGENT').length})`],
          ['processed', `Đã duyệt / Đang xử lý (${requests.filter((r) => processedStatuses.has(r.status)).length})`],
          ['rejected', `Từ chối (${requests.filter((r) => r.status === 'REJECTED').length})`],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`tab-btn ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách yêu cầu hỗ trợ ({filtered.length})</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="form-control"
              style={{ width: 240 }}
              placeholder="Tìm mã, người dân, tiêu đề..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="form-control" style={{ width: 160 }} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="">Mọi mức ưu tiên</option>
              <option value="URGENT">Khẩn cấp</option>
              <option value="HIGH">Cao</option>
              <option value="NORMAL">Bình thường</option>
              <option value="LOW">Thấp</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Người yêu cầu</th>
                <th>Nội dung &amp; Địa chỉ</th>
                <th>Vật tư yêu cầu</th>
                <th>Ưu tiên</th>
                <th>Trạng thái</th>
                <th>Ngày gửi</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8}>Không có yêu cầu phù hợp.</td></tr>
              ) : (
                filtered.map((req) => {
                  const lines = itemsByRequest.get(req.id) || [];
                  return (
                    <tr key={req.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{req.requestCode}</td>
                      <td>
                        <strong>{req.recipient?.fullName || '—'}</strong>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-light)' }}>
                          <Phone size={12} strokeWidth={1.75} />
                          <span>{req.recipient?.phone || '—'}</span>
                        </div>
                      </td>
                      <td>
                        <strong>{req.title}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{req.deliveryAddress}</div>
                      </td>
                      <td>
                        {lines.length === 0 ? (
                          <span style={{ color: 'var(--text-light)' }}>Chưa có vật tư</span>
                        ) : (
                          lines.map((l) => (
                            <div key={l.id} style={{ fontSize: '0.82rem' }}>
                              • {l.item?.name}: {formatQty(l.requestedQuantity)} {l.item?.unit?.symbol}
                              {Number(l.approvedQuantity) > 0 && ` (Duyệt: ${formatQty(l.approvedQuantity)})`}
                            </div>
                          ))
                        )}
                      </td>
                      <td><PriorityBadge priority={req.priority} /></td>
                      <td><StatusBadge status={req.status} /></td>
                      <td>{formatDate(req.createdAt)}</td>
                      <td>
                        <RowActionMenu
                          actions={[
                            {
                              label: req.status === 'PENDING' ? 'Xem & Duyệt 1 phần' : 'Xem chi tiết',
                              icon: Eye,
                              variant: 'primary',
                              onClick: () => openInspectModal(req),
                            },
                            req.status === 'PENDING' && {
                              label: 'Duyệt đủ',
                              icon: CheckCircle2,
                              variant: 'success',
                              onClick: () => decide(req.id, 'approve'),
                            },
                            req.status === 'PENDING' && {
                              label: 'Từ chối',
                              icon: XCircle,
                              variant: 'danger',
                              dividerBefore: true,
                              onClick: () => decide(req.id, 'reject'),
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

      {partialModal && (
        <div className="modal-backdrop" onClick={() => setPartialModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Chi tiết &amp; Duyệt một phần: {partialModal.request.requestCode}</h3>
                <StatusBadge status={partialModal.request.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPartialModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Người dân:</strong> {partialModal.request.recipient?.fullName} ({partialModal.request.recipient?.phone || '—'})<br />
                <strong>Địa chỉ giao:</strong> {partialModal.request.deliveryAddress}<br />
                <strong>Mô tả:</strong> {partialModal.request.description || '—'}
              </p>

              {partialModal.attachments.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <strong>Hồ sơ minh chứng đính kèm:</strong>
                  <ul style={{ paddingLeft: 18, marginTop: 4 }}>
                    {partialModal.attachments.map((att) => (
                      <li key={att.id}>
                        <span className="badge badge-info" style={{ marginRight: 6 }}>{att.fileType}</span>
                        <a href={att.fileUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--blue-coord)', textDecoration: 'underline' }}>
                          {att.fileUrl}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <form onSubmit={submitPartialApprove}>
                <table className="data-table" style={{ marginBottom: 14 }}>
                  <thead>
                    <tr>
                      <th>Vật tư</th>
                      <th>Yêu cầu</th>
                      <th>Số lượng duyệt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partialModal.lines.map((line, idx) => (
                      <tr key={line.id}>
                        <td>{line.item?.name} ({line.item?.unit?.symbol})</td>
                        <td>{formatQty(line.requestedQuantity)}</td>
                        <td>
                          {partialModal.request.status === 'PENDING' ? (
                            <input
                              type="number"
                              min="0"
                              max={line.requestedQuantity}
                              step="0.01"
                              className="form-control"
                              style={{ width: 120 }}
                              value={line.draftApproved}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPartialModal((prev) => ({
                                  ...prev,
                                  lines: prev.lines.map((l, i) => (i === idx ? { ...l, draftApproved: val } : l)),
                                }));
                              }}
                            />
                          ) : (
                            <strong>{formatQty(line.approvedQuantity)}</strong>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {partialModal.request.status === 'PENDING' && (
                  <>
                    <div className="form-group">
                      <label className="form-label">Ghi chú duyệt một phần</label>
                      <input
                        className="form-control"
                        value={partialModal.reason}
                        onChange={(e) => setPartialModal({ ...partialModal, reason: e.target.value })}
                        placeholder="Ví dụ: Cân đối theo tồn kho hiện tại"
                      />
                    </div>
                    <button type="submit" className="btn btn-primary">Xác nhận duyệt theo số lượng trên</button>
                  </>
                )}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
