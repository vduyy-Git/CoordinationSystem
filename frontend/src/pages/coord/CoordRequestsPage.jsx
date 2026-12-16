import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Phone, XCircle } from 'lucide-react';
import { attachmentApi, requestApi, serviceApi } from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import ConfirmModal from '../../components/ConfirmModal';
import AlertModal from '../../components/AlertModal';
import { formatDate, formatQty } from '../../utils/format';

export default function CoordRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [serviceRegs, setServiceRegs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Partial approval / detail modal & reject modal
  const [partialModal, setPartialModal] = useState(null); // { request, lines, reason, attachments }
  const [servicePartialModal, setServicePartialModal] = useState(null); // { reg, requestedQty, approvedQuantity, reason }
  const [rejectModal, setRejectModal] = useState(null); // { kind: 'request'|'service', id, label, reason }
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [alertModal, setAlertModal] = useState(null);

  const loadData = async () => {
    try {
      const [reqs, items, regs] = await Promise.all([
        requestApi.all(),
        requestApi.allItems(),
        serviceApi.allRegistrations().catch(() => []),
      ]);
      const sortedReqs = [...(Array.isArray(reqs) ? reqs : [])].sort((a, b) => (b.id || 0) - (a.id || 0));
      const sortedRegs = [...(Array.isArray(regs) ? regs : [])].sort((a, b) => (b.id || 0) - (a.id || 0));
      setRequests(sortedReqs);
      setAllItems(Array.isArray(items) ? items : []);
      setServiceRegs(sortedRegs);
    } catch (err) {
      setError(err.message);
    }
  };

  const formatAlertMessage = (msg) => {
    const text = String(msg || '');
    const prefix = 'Kho hiện tại không đủ số lượng cho vật tư:';
    if (text.startsWith(prefix)) {
      const rest = text.slice(prefix.length).trim();
      const rawItems = rest.includes('\n')
        ? rest.split(/\r?\n/).map((s) => s.replace(/^[-•\s]+/, '').trim()).filter(Boolean)
        : rest.split(',').map((s) => s.replace(/^[-•\s]+/, '').trim()).filter(Boolean);
      if (rawItems.length > 0) {
        return (
          <div>
            <div>{prefix}</div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {rawItems.map((itemText, idx) => (
                <li key={idx}>{itemText}</li>
              ))}
            </ul>
          </div>
        );
      }
    }
    return text;
  };

  const executeServiceReg = async (id, value, reason = '') => {
    setConfirmState(null);
    setError('');
    setMessage('');
    setConfirmBusy(true);
    try {
      await serviceApi.updateRegistrationStatus(id, value, reason);
      setMessage(`Đã cập nhật trạng thái yêu cầu dịch vụ/thiết bị -> ${value}.`);
      await loadData();
    } catch (err) {
      setError(err.message);
      setAlertModal({ title: 'Thông báo', message: formatAlertMessage(err.message), variant: 'error' });
    } finally {
      setConfirmBusy(false);
    }
  };

  const decideServiceReg = (id, value, reason = '', regObj = null) => {
    if (value === 'APPROVED') {
      const personName = regObj?.user?.fullName || `người dùng #${id}`;
      const serviceName = regObj?.service?.name || 'Dịch vụ / Thiết bị';
      setConfirmState({
        title: 'Xác nhận',
        message: (
          <div>
            <div>
              Bạn có chắc chắn muốn duyệt yêu cầu của <strong>{personName}</strong> không?
            </div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              <li>
                {serviceName}
                {regObj?.requestDetails ? ` (${regObj.requestDetails})` : ''}
              </li>
            </ul>
          </div>
        ),
        confirmLabel: 'Duyệt',
        variant: 'success',
        onConfirm: () => executeServiceReg(id, value, reason),
      });
      return;
    }
    executeServiceReg(id, value, reason);
  };

  const parseServiceRequestedQty = (details) => {
    const m = String(details || '').match(/Số lượng:\s*(\d+)/);
    return m ? Number(m[1]) : 1;
  };

  const openServicePartialModal = (reg) => {
    const requestedQty = parseServiceRequestedQty(reg.requestDetails);
    const defaultApproved = requestedQty > 1 ? requestedQty - 1 : 1;
    setServicePartialModal({
      reg,
      requestedQty,
      approvedQuantity: String(defaultApproved),
      reason: '',
    });
  };

  const submitServicePartialApprove = async (e) => {
    e.preventDefault();
    if (!servicePartialModal) return;
    const qty = Number(servicePartialModal.approvedQuantity);
    if (!Number.isInteger(qty) || qty <= 0 || qty > servicePartialModal.requestedQty) {
      setError(`Số lượng duyệt phải từ 1 đến ${servicePartialModal.requestedQty}.`);
      return;
    }
    setError('');
    setMessage('');
    try {
      await serviceApi.updateRegistrationStatus(
        servicePartialModal.reg.id,
        'PARTIALLY_APPROVED',
        servicePartialModal.reason.trim(),
        qty
      );
      setMessage(
        `Đã duyệt một phần (${qty}/${servicePartialModal.requestedQty}) cho đăng ký ${servicePartialModal.reg.service?.name || ''}.`
      );
      setServicePartialModal(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const executeRejectModal = async (target, cleanReason) => {
    setConfirmState(null);
    setRejectModal(null);
    setError('');
    setMessage('');
    setConfirmBusy(true);
    try {
      if (target.kind === 'request') {
        await requestApi.reject(target.id, cleanReason);
        setMessage('Đã từ chối yêu cầu hỗ trợ và gửi thông báo tới người dân.');
      } else {
        await serviceApi.updateRegistrationStatus(target.id, 'REJECTED', cleanReason);
        setMessage('Đã từ chối yêu cầu dịch vụ/thiết bị và gửi thông báo tới người dân.');
      }
      await loadData();
    } catch (err) {
      setError(err.message);
      setAlertModal({ title: 'Thông báo', message: formatAlertMessage(err.message), variant: 'error' });
    } finally {
      setConfirmBusy(false);
    }
  };

  const submitRejectModal = (e) => {
    e.preventDefault();
    if (!rejectModal) return;
    const cleanReason = rejectModal.reason.trim();
    if (!cleanReason) {
      setError('Vui lòng nhập lý do từ chối.');
      return;
    }
    const snapshot = { ...rejectModal };
    setRejectModal(null);
    setConfirmState({
      title: 'Xác nhận',
      message: (
        <div>
          <div>
            Bạn có chắc chắn muốn từ chối yêu cầu của <strong>{snapshot.personName || snapshot.label}</strong> không?
          </div>
          {snapshot.items?.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {snapshot.items.map((itemText, idx) => (
                <li key={idx}>{itemText}</li>
              ))}
            </ul>
          )}
          <div style={{ marginTop: 8, fontSize: '0.84rem', color: 'var(--text-light)' }}>
            Lý do: {cleanReason}
          </div>
        </div>
      ),
      confirmLabel: 'Từ chối',
      variant: 'danger',
      onConfirm: () => executeRejectModal(snapshot, cleanReason),
    });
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

  const executeApproveRequest = async (id) => {
    setConfirmState(null);
    setError('');
    setMessage('');
    setConfirmBusy(true);
    try {
      await requestApi.approve(id);
      setMessage('Đã duyệt toàn bộ yêu cầu và gửi thông báo tới người dân.');
      await loadData();
    } catch (err) {
      setError(err.message);
      setAlertModal({ title: 'Thông báo', message: formatAlertMessage(err.message), variant: 'error' });
    } finally {
      setConfirmBusy(false);
    }
  };

  const decide = (id, action, reqObj = null) => {
    const label = reqObj ? `${reqObj.requestCode} — ${reqObj.title}` : `#${id}`;
    const personName = reqObj?.recipient?.fullName || label;
    const reqLines = itemsByRequest.get(id) || [];
    if (action === 'reject') {
      setRejectModal({
        kind: 'request',
        id,
        label,
        personName,
        items: reqLines.map((l) => `${l.item?.name || 'Vật tư'}: ${formatQty(l.requestedQuantity)} ${l.item?.unit?.symbol || ''}`.trim()),
        reason: '',
      });
      return;
    }
    setConfirmState({
      title: 'Xác nhận',
      message: (
        <div>
          <div>
            Bạn có chắc chắn muốn duyệt yêu cầu của <strong>{personName}</strong> không?
          </div>
          {reqLines.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {reqLines.map((l) => (
                <li key={l.id}>
                  {l.item?.name}: {formatQty(l.requestedQuantity)} {l.item?.unit?.symbol}
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
      confirmLabel: 'Duyệt',
      variant: 'success',
      onConfirm: () => executeApproveRequest(id),
    });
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

  const executePartialApprove = async (snapshot) => {
    setConfirmState(null);
    setPartialModal(null);
    setError('');
    setMessage('');
    setConfirmBusy(true);
    try {
      await requestApi.approvePartial(snapshot.request.id, {
        reason: snapshot.reason.trim() || null,
        items: snapshot.lines.map((l) => ({
          requestItemId: l.id,
          approvedQuantity: Number(l.draftApproved),
        })),
      });
      setMessage(`Đã duyệt một phần yêu cầu ${snapshot.request.requestCode}.`);
      await loadData();
    } catch (err) {
      setError(err.message);
      setAlertModal({ title: 'Thông báo', message: formatAlertMessage(err.message), variant: 'error' });
    } finally {
      setConfirmBusy(false);
    }
  };

  const submitPartialApprove = (e) => {
    e.preventDefault();
    if (!partialModal) return;
    const snapshot = {
      ...partialModal,
      lines: partialModal.lines.map((l) => ({ ...l })),
    };
    setPartialModal(null);
    const personName = snapshot.request?.recipient?.fullName || snapshot.request?.requestCode;
    const approvedLines = snapshot.lines.filter((l) => Number(l.draftApproved) > 0);
    setConfirmState({
      title: 'Xác nhận',
      message: (
        <div>
          <div>
            Bạn có chắc chắn muốn duyệt yêu cầu của <strong>{personName}</strong> không?
          </div>
          {approvedLines.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {approvedLines.map((l) => (
                <li key={l.id}>
                  {l.item?.name}: {formatQty(l.draftApproved)} {l.item?.unit?.symbol}
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
      confirmLabel: 'Duyệt',
      variant: 'primary',
      onConfirm: () => executePartialApprove(snapshot),
    });
  };

  const processedStatuses = new Set(['APPROVED', 'PARTIALLY_APPROVED', 'ALLOCATING', 'FULFILLING', 'COMPLETED']);
  const extractServicePriority = (details) => {
    const m = String(details || '').match(/Mức độ ưu tiên:\s*(URGENT|HIGH|NORMAL|LOW)/i);
    return m ? m[1].toUpperCase() : '';
  };

  const parseServiceDetails = (reg) => {
    const raw = String(reg?.requestDetails || '');
    const parts = raw.split('|').map((s) => s.trim()).filter(Boolean);
    let qty = null;
    let title = '';
    let address = '';
    let approved = '';
    const extra = [];
    parts.forEach((p) => {
      if (/^Số lượng:\s*\d+/i.test(p)) {
        qty = p.replace(/^Số lượng:\s*/i, '').trim();
      } else if (/^Tiêu đề:/i.test(p)) {
        title = p.replace(/^Tiêu đề:\s*/i, '').trim();
      } else if (/^Mức độ ưu tiên:/i.test(p)) {
        // handled by extractServicePriority
      } else if (/^Địa chỉ:/i.test(p)) {
        address = p.replace(/^Địa chỉ:\s*/i, '').trim();
      } else if (/^\[Duyệt một phần:/i.test(p)) {
        const m = p.match(/\[Duyệt một phần:\s*([^\]]+)\]/i);
        if (m) approved = m[1].trim();
      } else if (!/^Minh chứng:/i.test(p)) {
        extra.push(p);
      }
    });
    return {
      qty: qty || '1',
      title: title || extra[0] || reg?.service?.name || '—',
      address: address || reg?.user?.address || reg?.service?.serviceArea || '—',
      approved,
    };
  };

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

  const filteredServiceRegs = serviceRegs.filter((reg) => {
    const st = String(reg.status || '').toUpperCase();
    const pr = extractServicePriority(reg.requestDetails);
    if (filter === 'pending' && st !== 'PENDING') return false;
    if (filter === 'urgent' && pr !== 'URGENT') return false;
    if (filter === 'processed' && !processedStatuses.has(st)) return false;
    if (filter === 'rejected' && st !== 'REJECTED') return false;
    if (priorityFilter && pr !== priorityFilter) return false;
    const code = `DV-${String(reg.id).padStart(4, '0')}`;
    const text = `${code} ${reg.service?.name || ''} ${reg.requestDetails || ''} ${reg.user?.fullName || ''} ${reg.user?.phone || ''} ${reg.user?.email || ''}`.toLowerCase();
    return !search.trim() || text.includes(search.trim().toLowerCase());
  });

  const totalPendingCount =
    requests.filter((r) => r.status === 'PENDING').length +
    serviceRegs.filter((r) => r.status === 'PENDING').length;
  const totalUrgentCount =
    requests.filter((r) => r.priority === 'URGENT').length +
    serviceRegs.filter((r) => extractServicePriority(r.requestDetails) === 'URGENT').length;
  const totalProcessedCount =
    requests.filter((r) => processedStatuses.has(r.status)).length +
    serviceRegs.filter((r) => processedStatuses.has(r.status)).length;
  const totalRejectedCount =
    requests.filter((r) => r.status === 'REJECTED').length +
    serviceRegs.filter((r) => r.status === 'REJECTED').length;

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
          ['all', `Tất cả (${requests.length + serviceRegs.length})`],
          ['pending', `Chờ duyệt (${totalPendingCount})`],
          ['urgent', `Khẩn cấp (${totalUrgentCount})`],
          ['processed', `Đã duyệt / Đang xử lý (${totalProcessedCount})`],
          ['rejected', `Từ chối (${totalRejectedCount})`],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`tab-btn ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách yêu cầu hỗ trợ vật tư ({filtered.length})</div>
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
                              onClick: () => decide(req.id, 'approve', req),
                            },
                            req.status === 'PENDING' && {
                              label: 'Từ chối',
                              icon: XCircle,
                              variant: 'danger',
                              dividerBefore: true,
                              onClick: () => decide(req.id, 'reject', req),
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

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div className="card-title">
            Danh sách yêu cầu dịch vụ xã hội và thiết bị ({filteredServiceRegs.length})
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Người yêu cầu</th>
                <th>Nội dung &amp; Địa chỉ</th>
                <th>Dịch vụ / Thiết bị</th>
                <th>Ưu tiên</th>
                <th>Trạng thái</th>
                <th>Ngày gửi</th>
                <th style={{ textAlign: 'center', width: 64 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredServiceRegs.length === 0 ? (
                <tr><td colSpan={8}>Không có yêu cầu dịch vụ / thiết bị phù hợp.</td></tr>
              ) : (
                filteredServiceRegs.map((reg) => {
                  const info = parseServiceDetails(reg);
                  const svcPriority = extractServicePriority(reg.requestDetails) || 'NORMAL';
                  return (
                  <tr key={reg.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {`DV-${String(reg.id).padStart(4, '0')}`}
                    </td>
                    <td style={{ maxWidth: 165 }}>
                      <strong>{reg.user?.fullName || '—'}</strong>
                      <div
                        title={reg.user?.phone || reg.user?.email || '—'}
                        style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-light)', marginTop: 2 }}
                      >
                        <Phone size={12} strokeWidth={1.75} style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {reg.user?.phone || reg.user?.email || '—'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <strong>{info.title}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{info.address}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.82rem' }}>
                        • {reg.service?.name || '—'}: {info.qty}
                        {info.approved && ` (Duyệt: ${info.approved})`}
                      </div>
                    </td>
                    <td><PriorityBadge priority={svcPriority} /></td>
                    <td><StatusBadge status={reg.status} /></td>
                    <td>{formatDate(reg.createdAt)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <RowActionMenu
                        actions={[
                          {
                            label: reg.status === 'PENDING' ? 'Xem & Duyệt 1 phần' : 'Xem chi tiết',
                            icon: Eye,
                            variant: 'primary',
                            onClick: () => openServicePartialModal(reg),
                          },
                          reg.status === 'PENDING' && {
                            label: 'Duyệt đủ',
                            icon: CheckCircle2,
                            variant: 'success',
                            onClick: () => decideServiceReg(reg.id, 'APPROVED', '', reg),
                          },
                          (reg.status === 'APPROVED' || reg.status === 'PARTIALLY_APPROVED') && {
                            label: 'Hoàn tất',
                            icon: CheckCircle2,
                            variant: 'success',
                            onClick: () => decideServiceReg(reg.id, 'COMPLETED'),
                          },
                          reg.status === 'PENDING' && {
                            label: 'Từ chối',
                            icon: XCircle,
                            variant: 'danger',
                            dividerBefore: true,
                            onClick: () =>
                              setRejectModal({
                                kind: 'service',
                                id: reg.id,
                                label: reg.service?.name || `Đăng ký #${reg.id}`,
                                personName: reg.user?.fullName || reg.service?.name || `Đăng ký #${reg.id}`,
                                items: [
                                  `${reg.service?.name || 'Dịch vụ'}${reg.requestDetails ? ` (${reg.requestDetails})` : ''}`,
                                ],
                                reason: '',
                              }),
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

      {rejectModal && (
        <div className="modal-backdrop" onClick={() => setRejectModal(null)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Nhập lý do từ chối</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRejectModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                Đối tượng: <strong>{rejectModal.label}</strong>
              </p>
              <form onSubmit={submitRejectModal}>
                <div className="form-group">
                  <label className="form-label">Lý do từ chối *</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={rejectModal.reason}
                    onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                    placeholder="Nhập lý do từ chối để thông báo rõ cho người dân..."
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setRejectModal(null)}>Hủy</button>
                  <button type="submit" className="btn btn-danger">Xác nhận từ chối</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {servicePartialModal && (
        <div className="modal-backdrop" onClick={() => setServicePartialModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Chi tiết &amp; Duyệt một phần: {`DV-${String(servicePartialModal.reg.id).padStart(4, '0')}`}</h3>
                <StatusBadge status={servicePartialModal.reg.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setServicePartialModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Người yêu cầu:</strong> {servicePartialModal.reg.user?.fullName || '—'} ({servicePartialModal.reg.user?.phone || servicePartialModal.reg.user?.email || '—'})<br />
                <strong>Khu vực / Địa chỉ:</strong> {servicePartialModal.reg.user?.address || servicePartialModal.reg.service?.serviceArea || '—'}<br />
                <strong>Mô tả:</strong> {servicePartialModal.reg.requestDetails || '—'}
              </p>

              <form onSubmit={submitServicePartialApprove}>
                <table className="data-table" style={{ marginBottom: 14 }}>
                  <thead>
                    <tr>
                      <th>Dịch vụ / Thiết bị</th>
                      <th>Yêu cầu</th>
                      <th>Số lượng duyệt</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{servicePartialModal.reg.service?.name || '—'}</td>
                      <td>{servicePartialModal.requestedQty}</td>
                      <td>
                        {servicePartialModal.reg.status === 'PENDING' ? (
                          <input
                            type="number"
                            min="1"
                            max={servicePartialModal.requestedQty}
                            step="1"
                            className="form-control"
                            style={{ width: 120 }}
                            value={servicePartialModal.approvedQuantity}
                            onChange={(e) => setServicePartialModal((prev) => ({ ...prev, approvedQuantity: e.target.value }))}
                            required
                          />
                        ) : (
                          <strong>{servicePartialModal.requestedQty}</strong>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {servicePartialModal.reg.status === 'PENDING' && (
                  <>
                    <div className="form-group">
                      <label className="form-label">Ghi chú duyệt một phần</label>
                      <input
                        className="form-control"
                        value={servicePartialModal.reason}
                        onChange={(e) => setServicePartialModal((prev) => ({ ...prev, reason: e.target.value }))}
                        placeholder="Ví dụ: Cân đối theo số lượng thiết bị hiện tại"
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <button type="submit" className="btn btn-primary">Xác nhận duyệt theo số lượng trên</button>
                    </div>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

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
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <button type="submit" className="btn btn-primary">Xác nhận duyệt theo số lượng trên</button>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        busy={confirmBusy}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => !confirmBusy && setConfirmState(null)}
      />

      <AlertModal
        open={Boolean(alertModal)}
        title={alertModal?.title}
        message={alertModal?.message}
        variant={alertModal?.variant}
        onClose={() => setAlertModal(null)}
      />
    </div>
  );
}
