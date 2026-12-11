import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import { donationApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import ConfirmModal from '../../components/ConfirmModal';
import AlertModal from '../../components/AlertModal';
import { DONATION_TYPE_LABELS, formatDate, formatQty } from '../../utils/format';

export default function CoordDonationsPage() {
  const [donations, setDonations] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [detail, setDetail] = useState(null);
  const [rejectModal, setRejectModal] = useState(null); // { id, donationCode, reason }
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [alertModal, setAlertModal] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = async () => {
    try {
      const [donRows, itemRows] = await Promise.all([donationApi.all(), donationApi.allItems()]);
      const sortedDons = [...(Array.isArray(donRows) ? donRows : [])].sort((a, b) => (b.id || 0) - (a.id || 0));
      setDonations(sortedDons);
      setAllItems(Array.isArray(itemRows) ? itemRows : []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const itemsByDonation = new Map();
  allItems.forEach((line) => {
    const id = line.donation?.id;
    if (!id) return;
    if (!itemsByDonation.has(id)) itemsByDonation.set(id, []);
    itemsByDonation.get(id).push(line);
  });

  const executeApprove = async (id) => {
    setConfirmState(null);
    setError('');
    setMessage('');
    setConfirmBusy(true);
    try {
      await donationApi.approve(id);
      setMessage('Đã chấp nhận quyên góp, nhập kho và gửi thông báo tới người dân.');
      await loadData();
    } catch (err) {
      setError(err.message);
      setAlertModal({ title: 'Thông báo', message: err.message, variant: 'error' });
    } finally {
      setConfirmBusy(false);
    }
  };

  const decide = (id, action, donationObj = null) => {
    const code = donationObj?.donationCode || `#${id}`;
    const donorName = donationObj?.donor?.fullName || code;
    const donLines = itemsByDonation.get(id) || [];
    if (action === 'reject') {
      setRejectModal({
        id,
        donationCode: code,
        donorName,
        items: donLines.map((l) => `${l.item?.name || 'Vật tư'}: ${formatQty(l.offeredQuantity)} ${l.item?.unit?.symbol || ''}`.trim()),
        reason: '',
      });
      return;
    }
    setConfirmState({
      title: 'Xác nhận',
      message: (
        <div>
          <div>
            Bạn có chắc chắn muốn duyệt phiếu quyên góp của <strong>{donorName}</strong> không?
          </div>
          {donLines.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {donLines.map((l) => (
                <li key={l.id}>
                  {l.item?.name}: {formatQty(l.offeredQuantity)} {l.item?.unit?.symbol}
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
      confirmLabel: 'Duyệt',
      variant: 'success',
      onConfirm: () => executeApprove(id),
    });
  };

  const executeReject = async (id, cleanReason) => {
    setConfirmState(null);
    setRejectModal(null);
    setError('');
    setMessage('');
    setConfirmBusy(true);
    try {
      await donationApi.reject(id, cleanReason);
      setMessage('Đã từ chối phiếu quyên góp và gửi thông báo tới người dân.');
      await loadData();
    } catch (err) {
      setError(err.message);
      setAlertModal({ title: 'Thông báo', message: err.message, variant: 'error' });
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
            Bạn có chắc chắn muốn từ chối phiếu quyên góp của <strong>{snapshot.donorName || snapshot.donationCode}</strong> không?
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
      onConfirm: () => executeReject(snapshot.id, cleanReason),
    });
  };

  const inspectDonation = async (donation) => {
    const images = await donationApi.imagesByDonation(donation.id).catch(() => []);
    setDetail({ donation, items: itemsByDonation.get(donation.id) || [], images });
  };

  const filtered = donations.filter((d) => (filter === 'all' ? true : String(d.status).toUpperCase() === filter));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Tiếp nhận &amp; Duyệt quyên góp</h1>
          <p>Kiểm duyệt vật tư trao tặng để nhập kho khả dụng cho công tác phân bổ</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        {[
          ['all', `Tất cả (${donations.length})`],
          ['PENDING', `Chờ duyệt (${donations.filter((d) => d.status === 'PENDING').length})`],
          ['APPROVED', `Đã duyệt (${donations.filter((d) => d.status === 'APPROVED').length})`],
          ['REJECTED', `Từ chối (${donations.filter((d) => d.status === 'REJECTED').length})`],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`tab-btn ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách phiếu quyên góp ({filtered.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Người trao tặng</th>
                <th>Loại</th>
                <th>Địa chỉ tiếp nhận</th>
                <th>Vật tư</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8}>Chưa có phiếu quyên góp phù hợp.</td></tr>
              ) : (
                filtered.map((d) => {
                  const lines = itemsByDonation.get(d.id) || [];
                  return (
                    <tr key={d.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{d.donationCode}</td>
                      <td>
                        <strong>{d.donor?.fullName || '—'}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{d.donor?.phone || d.donor?.email}</div>
                      </td>
                      <td>{DONATION_TYPE_LABELS[d.donationType] || d.donationType}</td>
                      <td>{d.pickupAddress}</td>
                      <td>
                        {lines.map((l) => (
                          <div key={l.id} style={{ fontSize: '0.82rem' }}>
                            • {l.item?.name}: {formatQty(l.offeredQuantity)} {l.item?.unit?.symbol}
                          </div>
                        ))}
                      </td>
                      <td><StatusBadge status={d.status} /></td>
                      <td>{formatDate(d.createdAt)}</td>
                      <td>
                        <RowActionMenu
                          actions={[
                            { label: 'Xem chi tiết', icon: Eye, variant: 'primary', onClick: () => inspectDonation(d) },
                            d.status === 'PENDING' && {
                              label: 'Duyệt nhập kho',
                              icon: CheckCircle2,
                              variant: 'success',
                              onClick: () => decide(d.id, 'approve', d),
                            },
                            d.status === 'PENDING' && {
                              label: 'Từ chối',
                              icon: XCircle,
                              variant: 'danger',
                              dividerBefore: true,
                              onClick: () => decide(d.id, 'reject', d),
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
              <h3>Từ chối phiếu quyên góp {rejectModal.donationCode}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRejectModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={submitRejectModal}>
                <div className="form-group">
                  <label className="form-label">Lý do từ chối *</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={rejectModal.reason}
                    onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                    placeholder="Nhập lý do từ chối để thông báo rõ cho người trao tặng..."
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

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Chi tiết quyên góp {detail.donation.donationCode}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Người trao tặng:</strong> {detail.donation.donor?.fullName}<br />
                <strong>Địa điểm:</strong> {detail.donation.pickupAddress}<br />
                <strong>Ghi chú:</strong> {detail.donation.note || '—'}
              </p>
              <table className="data-table" style={{ marginBottom: 14 }}>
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
                  {detail.items.map((l) => (
                    <tr key={l.id}>
                      <td>{l.item?.name}</td>
                      <td>{formatQty(l.offeredQuantity)} {l.item?.unit?.symbol}</td>
                      <td>{formatQty(l.acceptedQuantity)}</td>
                      <td>{formatQty(l.reservedQuantity)}</td>
                      <td>{formatQty(l.deliveredQuantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {detail.images.length > 0 && (
                <div>
                  <strong>Hình ảnh đính kèm:</strong>
                  <ul style={{ paddingLeft: 18, marginTop: 4 }}>
                    {detail.images.map((img) => (
                      <li key={img.id}>
                        <a href={img.imageUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--blue-coord)', textDecoration: 'underline' }}>
                          {img.fileName || img.imageUrl}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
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
