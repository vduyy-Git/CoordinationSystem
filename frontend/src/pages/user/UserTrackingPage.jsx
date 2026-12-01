import React, { useEffect, useState } from 'react';
import { shipmentApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/format';

export default function UserTrackingPage() {
  const [shipments, setShipments] = useState([]);
  const [confirmations, setConfirmations] = useState([]);
  const [selectedEvents, setSelectedEvents] = useState(null);
  const [confirmShipment, setConfirmShipment] = useState(null);
  const [receivedBy, setReceivedBy] = useState('');
  const [deliveryCondition, setDeliveryCondition] = useState('GOOD');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = async () => {
    try {
      const [ships, confs] = await Promise.all([
        shipmentApi.mine(),
        shipmentApi.feedbackMine().catch(() => []),
      ]);
      setShipments(ships);
      setConfirmations(confs);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const confirmedShipmentIds = new Set(confirmations.map((c) => c.shipment?.id));

  const viewEvents = async (shipment) => {
    setError('');
    try {
      const events = await shipmentApi.events(shipment.id);
      setSelectedEvents({ shipment, events });
    } catch (err) {
      setError(err.message);
    }
  };

  const submitConfirmation = async (e) => {
    e.preventDefault();
    if (!confirmShipment) return;
    setError('');
    try {
      await shipmentApi.submitFeedback({
        shipmentId: confirmShipment.id,
        receivedBy: receivedBy.trim(),
        deliveryCondition,
        rating: Number(rating),
        comment: comment.trim() || null,
      });
      setMessage(`Đã xác nhận nhận hàng & gửi đánh giá cho chuyến ${confirmShipment.shipmentCode}.`);
      setConfirmShipment(null);
      setReceivedBy('');
      setComment('');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Theo dõi vận chuyển &amp; Xác nhận nhận hàng</h1>
          <p>Xem hành trình giao hàng thời gian thực và xác nhận đã nhận đủ vật tư hỗ trợ</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách chuyến giao của tôi ({shipments.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã chuyến</th>
                <th>Địa chỉ giao</th>
                <th>Mã vận đơn</th>
                <th>Trạng thái</th>
                <th>Thời gian tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {shipments.length === 0 ? (
                <tr><td colSpan={6}>Hiện chưa có chuyến giao hàng nào dành cho bạn.</td></tr>
              ) : (
                shipments.map((s) => {
                  const alreadyConfirmed = confirmedShipmentIds.has(s.id);
                  return (
                    <tr key={s.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{s.shipmentCode}</td>
                      <td>{s.deliveryAddress}</td>
                      <td>{s.trackingCode || '—'}</td>
                      <td><StatusBadge status={s.status} /></td>
                      <td>{formatDateTime(s.createdAt)}</td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => viewEvents(s)}>
                          Hành trình
                        </button>
                        {s.status === 'DELIVERED' && !alreadyConfirmed && (
                          <button type="button" className="btn btn-success btn-sm" onClick={() => setConfirmShipment(s)}>
                            Xác nhận &amp; Đánh giá
                          </button>
                        )}
                        {alreadyConfirmed && <span className="badge badge-success">Đã xác nhận</span>}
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
          <div className="card-title">Lịch sử xác nhận &amp; Phản hồi ({confirmations.length})</div>
        </div>
        <div className="card-body">
          {confirmations.length === 0 ? (
            <p style={{ color: 'var(--text-light)' }}>Chưa có phản hồi giao nhận nào.</p>
          ) : (
            confirmations.map((c) => (
              <div key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <strong>Chuyến {c.shipment?.shipmentCode || `#${c.shipment?.id}`} — Người nhận: {c.receivedBy}</strong>
                  <span className="badge badge-warning">{c.rating ? `${c.rating}/5 ★` : 'Đã xác nhận'}</span>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-mid)', marginTop: 4 }}>
                  Tình trạng: {c.deliveryCondition || '—'} · {c.note || 'Không có ghi chú'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {selectedEvents && (
        <div className="modal-backdrop" onClick={() => setSelectedEvents(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Lịch sử vận chuyển: {selectedEvents.shipment.shipmentCode}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedEvents(null)}>✕</button>
            </div>
            <div className="modal-body">
              {selectedEvents.events.length === 0 ? (
                <p>Chưa có sự kiện vận chuyển nào được ghi nhận.</p>
              ) : (
                <div className="timeline">
                  {selectedEvents.events.map((ev) => (
                    <div key={ev.id} className="timeline-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <StatusBadge status={ev.status} />
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{formatDateTime(ev.createdAt)}</span>
                      </div>
                      <div style={{ fontWeight: 600 }}>{ev.description || 'Cập nhật trạng thái'}</div>
                      {ev.location && <div style={{ fontSize: '0.82rem', color: 'var(--text-light)' }}>📍 {ev.location}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmShipment && (
        <div className="modal-backdrop" onClick={() => setConfirmShipment(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Xác nhận đã nhận hàng — {confirmShipment.shipmentCode}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmShipment(null)}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={submitConfirmation}>
                <div className="form-group">
                  <label className="form-label">Họ tên người trực tiếp nhận hàng *</label>
                  <input className="form-control" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} required />
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tình trạng vật tư khi nhận</label>
                    <select className="form-control" value={deliveryCondition} onChange={(e) => setDeliveryCondition(e.target.value)}>
                      <option value="GOOD">Đầy đủ, nguyên vẹn</option>
                      <option value="PARTIAL">Thiếu một phần</option>
                      <option value="DAMAGED">Hư hỏng nhẹ</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Đánh giá chất lượng hỗ trợ (1-5)</label>
                    <select className="form-control" value={rating} onChange={(e) => setRating(e.target.value)}>
                      <option value={5}>5 sao - Rất tốt</option>
                      <option value={4}>4 sao - Tốt</option>
                      <option value={3}>3 sao - Bình thường</option>
                      <option value={2}>2 sao - Cần cải thiện</option>
                      <option value={1}>1 sao - Chưa đạt</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Phản hồi / Góp ý</label>
                  <textarea className="form-control" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-success">Gửi xác nhận &amp; đánh giá</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
