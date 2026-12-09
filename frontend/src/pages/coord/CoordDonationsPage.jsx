import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import { donationApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { DONATION_TYPE_LABELS, formatDate, formatQty } from '../../utils/format';

export default function CoordDonationsPage() {
  const [donations, setDonations] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = async () => {
    try {
      const [donRows, itemRows] = await Promise.all([donationApi.all(), donationApi.allItems()]);
      setDonations(donRows);
      setAllItems(itemRows);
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

  const decide = async (id, action) => {
    setError('');
    setMessage('');
    try {
      if (action === 'approve') await donationApi.approve(id);
      else await donationApi.reject(id);
      setMessage(action === 'approve' ? 'Đã duyệt quyên góp và nhập vào tồn kho khả dụng.' : 'Đã từ chối quyên góp.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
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
                              onClick: () => decide(d.id, 'approve'),
                            },
                            d.status === 'PENDING' && {
                              label: 'Từ chối',
                              icon: XCircle,
                              variant: 'danger',
                              dividerBefore: true,
                              onClick: () => decide(d.id, 'reject'),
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
    </div>
  );
}
