import React, { useEffect, useState } from 'react';
import { catalogApi, donationApi, profileApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { DONATION_TYPE_LABELS, formatDate, formatQty } from '../../utils/format';

export default function UserDonationsPage() {
  const [donations, setDonations] = useState([]);
  const [itemsCatalog, setItemsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [pickupAddress, setPickupAddress] = useState('');
  const [donationType, setDonationType] = useState('DONATED');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([{ itemId: '', offeredQuantity: 10, itemCondition: 'NEW' }]);
  const [imageUrl, setImageUrl] = useState('');

  const [detail, setDetail] = useState(null);
  const [newImgUrl, setNewImgUrl] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [donRows, catRows, prof] = await Promise.all([
        donationApi.mine(),
        catalogApi.items(),
        profileApi.get().catch(() => null),
      ]);
      setDonations(donRows);
      setItemsCatalog(catRows);
      if (!pickupAddress && prof?.address) {
        setPickupAddress([prof.address, prof.ward].filter(Boolean).join(', '));
      }
      if (catRows.length > 0 && lines[0]?.itemId === '') {
        setLines([{ itemId: String(catRows[0].id), offeredQuantity: 10, itemCondition: 'NEW' }]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const addLine = () => {
    const firstId = itemsCatalog[0]?.id ? String(itemsCatalog[0].id) : '';
    setLines([...lines, { itemId: firstId, offeredQuantity: 5, itemCondition: 'NEW' }]);
  };

  const removeLine = (idx) => {
    if (lines.length <= 1) return;
    setLines(lines.filter((_, i) => i !== idx));
  };

  const updateLine = (idx, field, value) => {
    setLines(lines.map((l, i) => (i === idx ? { ...l, [field]: value } : l)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const validLines = lines
        .filter((l) => l.itemId && Number(l.offeredQuantity) > 0)
        .map((l) => ({
          itemId: Number(l.itemId),
          offeredQuantity: Number(l.offeredQuantity),
          itemCondition: l.itemCondition || 'NEW',
        }));
      if (validLines.length === 0) {
        throw new Error('Vui lòng chọn ít nhất 1 vật tư trao tặng.');
      }
      const created = await donationApi.create({
        pickupAddress: pickupAddress.trim(),
        donationType,
        note: note.trim() || null,
        items: validLines,
      });
      if (imageUrl.trim()) {
        await donationApi.addImage(created.id, imageUrl.trim(), 'donation-photo');
      }
      setNote('');
      setImageUrl('');
      setLines([{ itemId: itemsCatalog[0]?.id ? String(itemsCatalog[0].id) : '', offeredQuantity: 10, itemCondition: 'NEW' }]);
      setMessage(`Đã tạo phiếu trao tặng ${created.donationCode}. Điều phối viên sẽ kiểm duyệt và nhập kho.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Bạn muốn hủy phiếu trao tặng đang chờ duyệt này?')) return;
    setError('');
    try {
      await donationApi.cancel(id);
      setMessage('Đã hủy phiếu trao tặng.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openDetail = async (donation) => {
    setError('');
    try {
      const [donItems, images] = await Promise.all([
        donationApi.itemsByDonation(donation.id),
        donationApi.imagesByDonation(donation.id).catch(() => []),
      ]);
      setDetail({ donation, items: donItems, images });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddImage = async (e) => {
    e.preventDefault();
    if (!detail || !newImgUrl.trim()) return;
    try {
      await donationApi.addImage(detail.donation.id, newImgUrl.trim(), 'donation-image');
      setNewImgUrl('');
      await openDetail(detail.donation);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Trao tặng vật tư (Quyên góp)</h1>
          <p>Đóng góp lương thực, nhu yếu phẩm và thiết bị an sinh cho cộng đồng</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <div className="card-title">+ Đăng ký trao tặng vật tư mới</div>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Hình thức trao tặng *</label>
                <select className="form-control" value={donationType} onChange={(e) => setDonationType(e.target.value)}>
                  <option value="DONATED">Quyên góp trực tiếp (DONATED)</option>
                  <option value="SPONSORED">Tài trợ / Đồng hành (SPONSORED)</option>
                  <option value="PROVIDED">Cung cấp nguồn lực (PROVIDED)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Địa điểm tập kết / Lấy hàng *</label>
                <input
                  className="form-control"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Địa chỉ tiếp nhận vật tư quyên góp"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Ảnh minh họa vật tư (URL, tùy chọn)</label>
                <input
                  className="form-control"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Ghi chú thêm</label>
              <textarea
                className="form-control"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Thời gian thuận tiện bàn giao, thông tin liên hệ..."
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label className="form-label" style={{ margin: 0 }}>Danh sách vật tư trao tặng *</label>
                <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>+ Thêm dòng vật tư</button>
              </div>
              {lines.map((line, idx) => (
                <div key={idx} className="form-grid" style={{ gap: 10, marginBottom: 8, alignItems: 'end' }}>
                  <select
                    className="form-control"
                    value={line.itemId}
                    onChange={(e) => updateLine(idx, 'itemId', e.target.value)}
                    required
                  >
                    <option value="">-- Chọn vật tư --</option>
                    {itemsCatalog.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.unit?.symbol || 'đv'})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="form-control"
                    value={line.offeredQuantity}
                    onChange={(e) => updateLine(idx, 'offeredQuantity', e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select
                      className="form-control"
                      value={line.itemCondition}
                      onChange={(e) => updateLine(idx, 'itemCondition', e.target.value)}
                    >
                      <option value="NEW">Mới 100%</option>
                      <option value="GOOD">Còn tốt / Sử dụng tốt</option>
                    </select>
                    {lines.length > 1 && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => removeLine(idx)}>Xóa</button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button type="submit" className="btn btn-gold" disabled={busy}>
              {busy ? 'Đang gửi...' : 'Gửi phiếu trao tặng vật tư'}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Lịch sử trao tặng của tôi ({donations.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã quyên góp</th>
                <th>Hình thức</th>
                <th>Địa chỉ tiếp nhận</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6}>Đang tải...</td></tr>
              ) : donations.length === 0 ? (
                <tr><td colSpan={6}>Bạn chưa có phiếu trao tặng nào.</td></tr>
              ) : (
                donations.map((d) => (
                  <tr key={d.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{d.donationCode}</td>
                    <td>{DONATION_TYPE_LABELS[d.donationType] || d.donationType}</td>
                    <td>{d.pickupAddress}</td>
                    <td><StatusBadge status={d.status} /></td>
                    <td>{formatDate(d.createdAt)}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openDetail(d)}>
                        Chi tiết &amp; Ảnh
                      </button>
                      {d.status === 'PENDING' && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancel(d.id)}>
                          Hủy
                        </button>
                      )}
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
                <h3>Chi tiết quyên góp {detail.donation.donationCode}</h3>
                <StatusBadge status={detail.donation.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Địa điểm lấy hàng:</strong> {detail.donation.pickupAddress}<br />
                <strong>Ghi chú:</strong> {detail.donation.note || '—'}
              </p>

              <h4 style={{ marginBottom: 8 }}>Danh sách vật tư</h4>
              <table className="data-table" style={{ marginBottom: 18 }}>
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Đề nghị</th>
                    <th>Đã nhập kho</th>
                    <th>Đã giữ chỗ</th>
                    <th>Đã giao</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((line) => (
                    <tr key={line.id}>
                      <td>{line.item?.name}</td>
                      <td>{formatQty(line.offeredQuantity)} {line.item?.unit?.symbol}</td>
                      <td>{formatQty(line.acceptedQuantity)}</td>
                      <td>{formatQty(line.reservedQuantity)}</td>
                      <td>{formatQty(line.deliveredQuantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h4 style={{ marginBottom: 8 }}>Hình ảnh quyên góp ({detail.images.length})</h4>
              {detail.images.length > 0 && (
                <ul style={{ marginBottom: 12, paddingLeft: 18 }}>
                  {detail.images.map((img) => (
                    <li key={img.id}>
                      <a href={img.imageUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--blue-coord)', textDecoration: 'underline' }}>
                        {img.fileName || img.imageUrl}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAddImage} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="form-control"
                  value={newImgUrl}
                  onChange={(e) => setNewImgUrl(e.target.value)}
                  placeholder="Dán URL hình ảnh vật tư..."
                  required
                />
                <button type="submit" className="btn btn-primary btn-sm">+ Thêm ảnh</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
