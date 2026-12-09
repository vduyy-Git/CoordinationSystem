import React, { useEffect, useState } from 'react';
import { Clock, Eye, PackageCheck, XCircle } from 'lucide-react';
import { allocationApi, attachmentApi, catalogApi, profileApi, requestApi } from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDate, formatDateTime, formatQty } from '../../utils/format';

export default function UserRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [itemsCatalog, setItemsCatalog] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([{ itemId: '', requestedQuantity: 1, note: '' }]);
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceType, setEvidenceType] = useState('DOCUMENT');

  // Detail modal state
  const [detail, setDetail] = useState(null); // { request, items, attachments }
  const [newAttUrl, setNewAttUrl] = useState('');
  const [newAttType, setNewAttType] = useState('IMAGE');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [reqRows, catRows, invRows, allocRows, prof] = await Promise.all([
        requestApi.mine(),
        catalogApi.items(),
        catalogApi.inventorySummary().catch(() => []),
        allocationApi.all().catch(() => []),
        profileApi.get().catch(() => null),
      ]);
      setRequests(reqRows);
      setItemsCatalog(catRows);
      setInventory(Array.isArray(invRows) ? invRows : []);
      setAllocations(Array.isArray(allocRows) ? allocRows : []);
      if (!deliveryAddress && prof?.address) {
        setDeliveryAddress([prof.address, prof.ward].filter(Boolean).join(', '));
      }
      if (catRows.length > 0 && lines[0]?.itemId === '') {
        setLines([{ itemId: String(catRows[0].id), requestedQuantity: 1, note: '' }]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const stockMap = new Map(inventory.map((row) => [String(row.itemId), Number(row.available || 0)]));
  const pickupByRequestId = new Map();
  allocations.forEach((a) => {
    const rid = a.request?.id;
    if (!rid) return;
    if (a.status === 'IN_PROGRESS' || !pickupByRequestId.has(rid)) {
      pickupByRequestId.set(rid, a);
    }
  });
  const readyPickupRequests = requests.filter((r) => r.status === 'FULFILLING');

  useEffect(() => {
    loadAll();
  }, []);

  const addLine = () => {
    const firstId = itemsCatalog[0]?.id ? String(itemsCatalog[0].id) : '';
    setLines([...lines, { itemId: firstId, requestedQuantity: 1, note: '' }]);
  };

  const removeLine = (index) => {
    if (lines.length <= 1) return;
    setLines(lines.filter((_, i) => i !== index));
  };

  const updateLine = (index, field, value) => {
    setLines(lines.map((l, i) => (i === index ? { ...l, [field]: value } : l)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const validLines = lines
        .filter((l) => l.itemId && Number(l.requestedQuantity) > 0)
        .map((l) => ({
          itemId: Number(l.itemId),
          requestedQuantity: Number(l.requestedQuantity),
          note: l.note.trim() || null,
        }));
      if (validLines.length === 0) {
        throw new Error('Vui lòng chọn ít nhất 1 vật tư cần hỗ trợ.');
      }
      const totalRequestedByItem = new Map();
      validLines.forEach((l) => {
        totalRequestedByItem.set(l.itemId, (totalRequestedByItem.get(l.itemId) || 0) + l.requestedQuantity);
      });
      for (const [itemId, totalQty] of totalRequestedByItem.entries()) {
        const available = stockMap.get(String(itemId)) ?? 0;
        if (totalQty > available) {
          throw new Error('Kho hiện tại không đủ số lượng bạn nhập.');
        }
      }
      const created = await requestApi.create({
        title: title.trim(),
        priority,
        deliveryAddress: deliveryAddress.trim(),
        description: description.trim() || null,
        items: validLines,
      });
      if (evidenceUrl.trim()) {
        await attachmentApi.create({
          ownerType: 'ASSISTANCE_REQUEST',
          ownerId: created.id,
          fileUrl: evidenceUrl.trim(),
          fileType: evidenceType,
        });
      }
      setTitle('');
      setDescription('');
      setEvidenceUrl('');
      setLines([{ itemId: itemsCatalog[0]?.id ? String(itemsCatalog[0].id) : '', requestedQuantity: 1, note: '' }]);
      setMessage(`Đã gửi yêu cầu ${created.requestCode} thành công.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Bạn có chắc muốn hủy yêu cầu hỗ trợ đang chờ duyệt này?')) return;
    setError('');
    try {
      await requestApi.cancel(id);
      setMessage('Đã hủy yêu cầu hỗ trợ.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openDetail = async (req) => {
    setError('');
    try {
      const [reqItems, atts] = await Promise.all([
        requestApi.itemsByRequest(req.id),
        attachmentApi.byOwner('ASSISTANCE_REQUEST', req.id).catch(() => []),
      ]);
      setDetail({ request: req, items: reqItems, attachments: atts });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddAttachment = async (e) => {
    e.preventDefault();
    if (!detail || !newAttUrl.trim()) return;
    try {
      await attachmentApi.create({
        ownerType: 'ASSISTANCE_REQUEST',
        ownerId: detail.request.id,
        fileUrl: newAttUrl.trim(),
        fileType: newAttType,
      });
      setNewAttUrl('');
      await openDetail(detail.request);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Yêu cầu hỗ trợ của tôi</h1>
          <p>Tạo yêu cầu hỗ trợ kèm danh sách vật tư, đính kèm hồ sơ minh chứng và theo dõi/hủy đơn</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <div className="card-title">+ Tạo yêu cầu hỗ trợ mới</div>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Tiêu đề yêu cầu *</label>
                <input
                  className="form-control"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Hỗ trợ lương thực & nước sạch sau bão"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Mức độ ưu tiên *</label>
                <select className="form-control" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="LOW">Thấp</option>
                  <option value="NORMAL">Bình thường</option>
                  <option value="HIGH">Cao</option>
                  <option value="URGENT">Khẩn cấp</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Địa chỉ nhận hỗ trợ *</label>
                <input
                  className="form-control"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Số nhà, đường, tổ dân phố, phường"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Mô tả hoàn cảnh / Chi tiết</label>
              <textarea
                className="form-control"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Số nhân khẩu, tình trạng ngập lụt / khó khăn..."
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label className="form-label" style={{ margin: 0 }}>Danh sách vật tư cần hỗ trợ *</label>
                <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>+ Thêm dòng vật tư</button>
              </div>
              {lines.map((line, idx) => {
                const available = stockMap.get(String(line.itemId)) ?? 0;
                const totalForItem = lines
                  .filter((l) => String(l.itemId) === String(line.itemId))
                  .reduce((sum, l) => sum + Number(l.requestedQuantity || 0), 0);
                const overStock = Boolean(line.itemId) && (Number(line.requestedQuantity || 0) > available || totalForItem > available);
                return (
                  <div key={idx} className="form-grid" style={{ gap: 10, marginBottom: 10, alignItems: 'start' }}>
                    <div>
                      <select
                        className="form-control"
                        value={line.itemId}
                        onChange={(e) => updateLine(idx, 'itemId', e.target.value)}
                        required
                      >
                        <option value="">-- Chọn vật tư --</option>
                        {itemsCatalog.map((item) => {
                          const avail = stockMap.get(String(item.id)) ?? 0;
                          return (
                            <option key={item.id} value={item.id}>
                              {item.name} — Còn {formatQty(avail)} {item.unit?.symbol || 'đv'}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        className="form-control"
                        style={overStock ? { borderColor: 'var(--danger)' } : undefined}
                        value={line.requestedQuantity}
                        onChange={(e) => updateLine(idx, 'requestedQuantity', e.target.value)}
                        placeholder="Số lượng"
                        required
                      />
                      {overStock && (
                        <div style={{ color: '#DC2626', fontSize: '0.78rem', fontWeight: 600, marginTop: 4 }}>
                          Kho hiện tại không đủ số lượng bạn nhập
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="form-control"
                        value={line.note}
                        onChange={(e) => updateLine(idx, 'note', e.target.value)}
                        placeholder="Ghi chú thêm"
                      />
                      {lines.length > 1 && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeLine(idx)}>Xóa</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Đính kèm hồ sơ / Minh chứng (URL ảnh hoặc tài liệu)</label>
                <input
                  className="form-control"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="https://... (tùy chọn)"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Loại tệp minh chứng</label>
                <select className="form-control" value={evidenceType} onChange={(e) => setEvidenceType(e.target.value)}>
                  <option value="DOCUMENT">Hồ sơ xác nhận / Giấy tờ</option>
                  <option value="IMAGE">Hình ảnh hiện trạng</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu hỗ trợ'}
            </button>
          </form>
        </div>
      </div>

      {readyPickupRequests.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <PackageCheck size={18} strokeWidth={1.85} style={{ color: 'var(--primary)' }} />
              <span>Đơn chờ nhận tại điểm tập kết ({readyPickupRequests.length})</span>
            </div>
          </div>
          <div className="card-body">
            <div className="grid-2">
              {readyPickupRequests.map((req) => {
                const alloc = pickupByRequestId.get(req.id);
                const deadline = req.approvedAt ? new Date(new Date(req.approvedAt).getTime() + 24 * 60 * 60 * 1000) : null;
                return (
                  <div key={req.id} style={{ padding: 16, borderRadius: 12, border: '1px solid var(--primary-border)', background: 'var(--primary-soft)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.96rem', color: 'var(--primary)' }}>
                        Mã đơn: {alloc?.allocationCode || req.requestCode}
                      </span>
                      <StatusBadge status={req.status} />
                    </div>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{req.title}</div>
                    <div style={{ fontSize: '0.83rem', color: 'var(--text-mid)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} strokeWidth={1.8} />
                      <span>Hạn nhận tại kho (24h): <strong>{deadline ? formatDateTime(deadline) : 'Trong 24 giờ'}</strong></span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-light)', marginTop: 4 }}>
                      Quá 24 giờ chưa nhận, đơn hàng sẽ tự động hủy và hoàn trả vật tư về kho.
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Lịch sử yêu cầu đã gửi ({requests.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã yêu cầu</th>
                <th>Tiêu đề</th>
                <th>Địa chỉ giao</th>
                <th>Ưu tiên</th>
                <th>Trạng thái</th>
                <th>Ngày gửi</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7}>Đang tải...</td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={7}>Bạn chưa gửi yêu cầu hỗ trợ nào.</td></tr>
              ) : (
                requests.map((req) => (
                  <tr key={req.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{req.requestCode}</td>
                    <td>
                      <strong>{req.title}</strong>
                      {req.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{req.description}</div>}
                    </td>
                    <td>{req.deliveryAddress}</td>
                    <td><PriorityBadge priority={req.priority} /></td>
                    <td><StatusBadge status={req.status} /></td>
                    <td>{formatDate(req.createdAt)}</td>
                    <td>
                      <RowActionMenu
                        actions={[
                          { label: 'Chi tiết & Minh chứng', icon: Eye, variant: 'primary', onClick: () => openDetail(req) },
                          req.status === 'PENDING' && {
                            label: 'Hủy yêu cầu',
                            icon: XCircle,
                            variant: 'danger',
                            dividerBefore: true,
                            onClick: () => handleCancel(req.id),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Chi tiết yêu cầu {detail.request.requestCode}</h3>
                <StatusBadge status={detail.request.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Tiêu đề:</strong> {detail.request.title}<br />
                <strong>Địa chỉ giao:</strong> {detail.request.deliveryAddress}<br />
                <strong>Mô tả:</strong> {detail.request.description || '—'}
              </p>

              <h4 style={{ marginBottom: 8 }}>Vật tư trong yêu cầu</h4>
              <table className="data-table" style={{ marginBottom: 18 }}>
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Số lượng yêu cầu</th>
                    <th>Số lượng được duyệt</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.length === 0 ? (
                    <tr><td colSpan={4}>Chưa có dòng vật tư.</td></tr>
                  ) : (
                    detail.items.map((line) => (
                      <tr key={line.id}>
                        <td>{line.item?.name}</td>
                        <td>{formatQty(line.requestedQuantity)} {line.item?.unit?.symbol}</td>
                        <td><strong>{formatQty(line.approvedQuantity)} {line.item?.unit?.symbol}</strong></td>
                        <td>{line.note || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <h4 style={{ marginBottom: 8 }}>Hồ sơ &amp; Minh chứng đính kèm ({detail.attachments.length})</h4>
              {detail.attachments.length === 0 ? (
                <p style={{ color: 'var(--text-light)', marginBottom: 10 }}>Chưa có tệp minh chứng.</p>
              ) : (
                <ul style={{ marginBottom: 12, paddingLeft: 18 }}>
                  {detail.attachments.map((att) => (
                    <li key={att.id} style={{ marginBottom: 4 }}>
                      <span className="badge badge-info" style={{ marginRight: 6 }}>{att.fileType}</span>
                      <a href={att.fileUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--blue-coord)', textDecoration: 'underline' }}>
                        {att.fileUrl}
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddAttachment} className="form-grid" style={{ alignItems: 'end' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Bổ sung URL minh chứng</label>
                  <input
                    className="form-control"
                    value={newAttUrl}
                    onChange={(e) => setNewAttUrl(e.target.value)}
                    placeholder="https://..."
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Loại</label>
                  <select className="form-control" value={newAttType} onChange={(e) => setNewAttType(e.target.value)}>
                    <option value="IMAGE">Hình ảnh</option>
                    <option value="DOCUMENT">Hồ sơ / PDF</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary btn-sm">+ Đính kèm</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
