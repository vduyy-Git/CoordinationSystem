import React, { useEffect, useState } from 'react';
import {
  allocationApi,
  donationApi,
  masterDataApi,
  requestApi,
  shipmentApi,
} from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime, formatQty, SHIPMENT_TRANSITIONS } from '../../utils/format';

export default function CoordAllocationsShipmentsPage() {
  const [tab, setTab] = useState('allocations');
  const [allocations, setAllocations] = useState([]);
  const [allocationItems, setAllocationItems] = useState([]);
  const [requests, setRequests] = useState([]);
  const [requestItems, setRequestItems] = useState([]);
  const [donationItems, setDonationItems] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [shipmentItems, setShipmentItems] = useState([]);
  const [partners, setPartners] = useState([]);
  const [confirmations, setConfirmations] = useState([]);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Create Allocation state
  const [selectedReqId, setSelectedReqId] = useState('');
  const [allocNote, setAllocNote] = useState('');
  const [draftAllocLines, setDraftAllocLines] = useState([]);

  // Create Shipment state
  const [shipForm, setShipForm] = useState({
    allocationId: '',
    partnerId: '',
    pickupAddress: 'Kho UBND Quận Ngũ Hành Sơn',
    deliveryAddress: '',
    note: '',
  });

  // Shipment Event Modal
  const [eventModal, setEventModal] = useState(null); // { shipment, events, nextStatus, description, location }

  const loadAll = async () => {
    try {
      const [allocs, allocLines, reqs, reqLines, donLines, ships, shipLines, partRows, confRows] =
        await Promise.all([
          allocationApi.all(),
          allocationApi.allItems(),
          requestApi.all(),
          requestApi.allItems(),
          donationApi.allItems(),
          shipmentApi.all(),
          shipmentApi.allItems(),
          masterDataApi.partners(),
          shipmentApi.allConfirmations(),
        ]);
      setAllocations(allocs);
      setAllocationItems(allocLines);
      setRequests(reqs);
      setRequestItems(reqLines);
      setDonationItems(donLines);
      setShipments(ships);
      setShipmentItems(shipLines);
      setPartners(partRows);
      setConfirmations(confRows);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const allocatableRequests = requests.filter((r) =>
    ['APPROVED', 'PARTIALLY_APPROVED', 'FULFILLING'].includes(String(r.status).toUpperCase())
  );

  // Sum allocated quantities per requestItemId (excluding cancelled allocations)
  const allocatedByReqItem = new Map();
  allocationItems.forEach((ai) => {
    if (ai.allocation?.status === 'CANCELLED') return;
    const rid = ai.requestItem?.id;
    if (!rid) return;
    allocatedByReqItem.set(rid, (allocatedByReqItem.get(rid) || 0) + Number(ai.quantity || 0));
  });

  const handleSelectRequest = (reqId) => {
    setSelectedReqId(reqId);
    const lines = requestItems
      .filter((ri) => String(ri.request?.id) === String(reqId))
      .map((ri) => {
        const remaining = Math.max(0, Number(ri.approvedQuantity || 0) - (allocatedByReqItem.get(ri.id) || 0));
        const matchingSources = donationItems.filter((di) => {
          const avail = Number(di.acceptedQuantity || 0) - Number(di.reservedQuantity || 0) - Number(di.deliveredQuantity || 0);
          return (
            di.donation?.status === 'APPROVED' &&
            String(di.item?.id) === String(ri.item?.id) &&
            avail > 0
          );
        });
        const firstSource = matchingSources[0];
        const firstAvail = firstSource
          ? Number(firstSource.acceptedQuantity) - Number(firstSource.reservedQuantity) - Number(firstSource.deliveredQuantity)
          : 0;
        return {
          requestItem: ri,
          remaining,
          matchingSources,
          donationItemId: firstSource ? String(firstSource.id) : '',
          quantity: remaining > 0 && firstAvail > 0 ? Math.min(remaining, firstAvail) : 0,
        };
      });
    setDraftAllocLines(lines);
  };

  const handleCreateAllocation = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const items = draftAllocLines
        .filter((l) => l.donationItemId && Number(l.quantity) > 0)
        .map((l) => ({
          requestItemId: l.requestItem.id,
          donationItemId: Number(l.donationItemId),
          quantity: Number(l.quantity),
        }));
      if (items.length === 0) {
        throw new Error('Vui lòng nhập ít nhất 1 dòng vật tư có nguồn tồn kho hợp lệ.');
      }
      const created = await allocationApi.create({
        requestId: Number(selectedReqId),
        note: allocNote.trim() || null,
        items,
      });
      setMessage(`Đã tạo phân bổ ${created.allocationCode} thành công.`);
      setSelectedReqId('');
      setAllocNote('');
      setDraftAllocLines([]);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancelAllocation = async (id) => {
    if (!window.confirm('Hủy phân bổ này và hoàn trả số lượng giữ chỗ về tồn kho khả dụng?')) return;
    setError('');
    setMessage('');
    try {
      await allocationApi.cancel(id);
      setMessage('Đã hủy phân bổ và hoàn tồn kho.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const activeAllocations = allocations.filter((a) => ['IN_PROGRESS', 'APPROVED'].includes(String(a.status).toUpperCase()));

  const handleSelectAllocationForShip = (allocId) => {
    const alloc = allocations.find((a) => String(a.id) === String(allocId));
    setShipForm((prev) => ({
      ...prev,
      allocationId: allocId,
      deliveryAddress: alloc?.request?.deliveryAddress || prev.deliveryAddress,
    }));
  };

  const handleCreateShipment = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const created = await shipmentApi.createFromAllocation({
        allocationId: Number(shipForm.allocationId),
        partnerId: shipForm.partnerId ? Number(shipForm.partnerId) : null,
        pickupAddress: shipForm.pickupAddress.trim(),
        deliveryAddress: shipForm.deliveryAddress.trim(),
        note: shipForm.note.trim() || null,
      });
      setMessage(`Đã tạo chuyến giao ${created.shipmentCode}.`);
      setShipForm((prev) => ({ ...prev, allocationId: '', note: '' }));
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openShipmentEvents = async (shipment) => {
    setError('');
    try {
      const events = await shipmentApi.events(shipment.id);
      const allowed = SHIPMENT_TRANSITIONS[shipment.status] || [];
      setEventModal({
        shipment,
        events,
        nextStatus: allowed[0] || '',
        description: '',
        location: '',
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddShipmentEvent = async (e) => {
    e.preventDefault();
    if (!eventModal || !eventModal.nextStatus) return;
    setError('');
    setMessage('');
    try {
      await shipmentApi.addEvent(eventModal.shipment.id, {
        status: eventModal.nextStatus,
        description: eventModal.description.trim() || null,
        location: eventModal.location.trim() || null,
      });
      setMessage(`Đã cập nhật chuyến ${eventModal.shipment.shipmentCode} -> ${eventModal.nextStatus}.`);
      setEventModal(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmationByShip = new Map(confirmations.map((c) => [c.shipment?.id, c]));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Phân bổ vật tư &amp; Điều phối vận chuyển</h1>
          <p>Ghép nguồn quyên góp vào yêu cầu đã duyệt, tạo chuyến giao và cập nhật trạng thái vận chuyển</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        <button type="button" className={`tab-btn ${tab === 'allocations' ? 'active' : ''}`} onClick={() => setTab('allocations')}>
          ⚖️ Phân bổ vật tư ({allocations.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'shipments' ? 'active' : ''}`} onClick={() => setTab('shipments')}>
          🚚 Chuyến giao &amp; Sự kiện vận chuyển ({shipments.length})
        </button>
      </div>

      {tab === 'allocations' && (
        <>
          <div className="card">
            <div className="card-header">
              <div className="card-title">+ Tạo đợt phân bổ vật tư mới</div>
            </div>
            <div className="card-body">
              <form onSubmit={handleCreateAllocation}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Chọn yêu cầu đã duyệt cần phân bổ *</label>
                    <select className="form-control" value={selectedReqId} onChange={(e) => handleSelectRequest(e.target.value)} required>
                      <option value="">-- Chọn yêu cầu ({allocatableRequests.length} khả dụng) --</option>
                      {allocatableRequests.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.requestCode} — {r.title} ({r.recipient?.fullName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ghi chú phân bổ</label>
                    <input className="form-control" value={allocNote} onChange={(e) => setAllocNote(e.target.value)} placeholder="Ghi chú điều phối..." />
                  </div>
                </div>

                {draftAllocLines.length > 0 && (
                  <div className="table-wrap" style={{ marginBottom: 14 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Vật tư yêu cầu</th>
                          <th>Cần phân bổ thêm</th>
                          <th>Chọn nguồn quyên góp khả dụng</th>
                          <th>Số lượng xuất phân bổ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {draftAllocLines.map((line, idx) => (
                          <tr key={line.requestItem.id}>
                            <td><strong>{line.requestItem.item?.name}</strong> ({line.requestItem.item?.unit?.symbol})</td>
                            <td>{formatQty(line.remaining)}</td>
                            <td>
                              {line.matchingSources.length === 0 ? (
                                <span className="badge badge-danger">Hết tồn kho khả dụng</span>
                              ) : (
                                <select
                                  className="form-control"
                                  value={line.donationItemId}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftAllocLines((prev) =>
                                      prev.map((l, i) => (i === idx ? { ...l, donationItemId: val } : l))
                                    );
                                  }}
                                >
                                  {line.matchingSources.map((src) => {
                                    const avail = Number(src.acceptedQuantity) - Number(src.reservedQuantity) - Number(src.deliveredQuantity);
                                    return (
                                      <option key={src.id} value={src.id}>
                                        {src.donation?.donationCode} · {src.donation?.donor?.fullName} (Còn {formatQty(avail)})
                                      </option>
                                    );
                                  })}
                                </select>
                              )}
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="form-control"
                                style={{ width: 130 }}
                                value={line.quantity}
                                disabled={line.matchingSources.length === 0 || line.remaining <= 0}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftAllocLines((prev) =>
                                    prev.map((l, i) => (i === idx ? { ...l, quantity: val } : l))
                                  );
                                }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <button type="submit" className="btn btn-primary" disabled={!selectedReqId}>
                  Xác nhận tạo phân bổ &amp; giữ tồn kho
                </button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Danh sách phân bổ vật tư ({allocations.length})</div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã phân bổ</th>
                    <th>Yêu cầu</th>
                    <th>Chi tiết phân bổ</th>
                    <th>Điều phối viên</th>
                    <th>Trạng thái</th>
                    <th>Ngày phân bổ</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((a) => {
                    const lines = allocationItems.filter((ai) => ai.allocation?.id === a.id);
                    return (
                      <tr key={a.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{a.allocationCode}</td>
                        <td>
                          <strong>{a.request?.requestCode}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{a.request?.title}</div>
                        </td>
                        <td>
                          {lines.map((l) => (
                            <div key={l.id} style={{ fontSize: '0.82rem' }}>
                              • {l.donationItem?.item?.name}: {formatQty(l.quantity)} (từ {l.donationItem?.donation?.donationCode})
                            </div>
                          ))}
                        </td>
                        <td>{a.coordinator?.fullName || '—'}</td>
                        <td><StatusBadge status={a.status} /></td>
                        <td>{formatDateTime(a.allocatedAt)}</td>
                        <td>
                          {['IN_PROGRESS', 'APPROVED'].includes(a.status) && (
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancelAllocation(a.id)}>
                              Hủy phân bổ
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'shipments' && (
        <>
          <div className="card">
            <div className="card-header">
              <div className="card-title">+ Tạo chuyến giao hàng từ phân bổ</div>
            </div>
            <div className="card-body">
              <form onSubmit={handleCreateShipment}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Chọn phân bổ đang hoạt động *</label>
                    <select className="form-control" value={shipForm.allocationId} onChange={(e) => handleSelectAllocationForShip(e.target.value)} required>
                      <option value="">-- Chọn phân bổ ({activeAllocations.length}) --</option>
                      {activeAllocations.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.allocationCode} · {a.request?.requestCode} ({a.request?.recipient?.fullName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Đối tác vận chuyển</label>
                    <select className="form-control" value={shipForm.partnerId} onChange={(e) => setShipForm({ ...shipForm, partnerId: e.target.value })}>
                      <option value="">-- Tự vận chuyển / Đội xung kích --</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>{p.partnerName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Địa chỉ lấy hàng *</label>
                    <input className="form-control" value={shipForm.pickupAddress} onChange={(e) => setShipForm({ ...shipForm, pickupAddress: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Địa chỉ giao hàng *</label>
                    <input className="form-control" value={shipForm.deliveryAddress} onChange={(e) => setShipForm({ ...shipForm, deliveryAddress: e.target.value })} required />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Ghi chú vận chuyển</label>
                  <input className="form-control" value={shipForm.note} onChange={(e) => setShipForm({ ...shipForm, note: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">Tạo chuyến giao mới</button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Danh sách chuyến giao ({shipments.length})</div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã chuyến</th>
                    <th>Đơn vị vận chuyển</th>
                    <th>Lộ trình</th>
                    <th>Hàng hóa</th>
                    <th>Trạng thái</th>
                    <th>Xác nhận người dân</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map((s) => {
                    const lines = shipmentItems.filter((si) => si.shipment?.id === s.id);
                    const conf = confirmationByShip.get(s.id);
                    return (
                      <tr key={s.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{s.shipmentCode}</td>
                        <td>{s.partner?.partnerName || 'Nội bộ'}</td>
                        <td style={{ fontSize: '0.82rem' }}>
                          <div>Từ: {s.pickupAddress}</div>
                          <div>Đến: <strong>{s.deliveryAddress}</strong></div>
                        </td>
                        <td>
                          {lines.map((l) => (
                            <div key={l.id} style={{ fontSize: '0.82rem' }}>
                              • {l.allocationItem?.donationItem?.item?.name}: {formatQty(l.quantity)}
                            </div>
                          ))}
                        </td>
                        <td><StatusBadge status={s.status} /></td>
                        <td>
                          {conf ? (
                            <span className="badge badge-success">
                              Đã nhận ({conf.receivedBy}) {conf.rating ? `· ${conf.rating}★` : ''}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-light)', fontSize: '0.82rem' }}>Chưa xác nhận</span>
                          )}
                        </td>
                        <td>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => openShipmentEvents(s)}>
                            Cập nhật trạng thái / Sự kiện
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {eventModal && (
        <div className="modal-backdrop" onClick={() => setEventModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Vận chuyển {eventModal.shipment.shipmentCode}</h3>
                <StatusBadge status={eventModal.shipment.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEventModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <h4 style={{ marginBottom: 8 }}>Lịch sử sự kiện</h4>
              <div className="timeline" style={{ marginBottom: 16 }}>
                {eventModal.events.length === 0 ? (
                  <p style={{ color: 'var(--text-light)' }}>Chưa có sự kiện nào.</p>
                ) : (
                  eventModal.events.map((ev) => (
                    <div key={ev.id} className="timeline-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <StatusBadge status={ev.status} />
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{formatDateTime(ev.createdAt)}</span>
                      </div>
                      <div style={{ marginTop: 4 }}>{ev.description || '—'}</div>
                      {ev.location && <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>📍 {ev.location}</div>}
                    </div>
                  ))
                )}
              </div>

              {(SHIPMENT_TRANSITIONS[eventModal.shipment.status] || []).length > 0 ? (
                <form onSubmit={handleAddShipmentEvent}>
                  <h4 style={{ marginBottom: 8 }}>Chuyển trạng thái tiếp theo</h4>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Trạng thái mới *</label>
                      <select
                        className="form-control"
                        value={eventModal.nextStatus}
                        onChange={(e) => setEventModal({ ...eventModal, nextStatus: e.target.value })}
                      >
                        {(SHIPMENT_TRANSITIONS[eventModal.shipment.status] || []).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Vị trí hiện tại</label>
                      <input
                        className="form-control"
                        value={eventModal.location}
                        onChange={(e) => setEventModal({ ...eventModal, location: e.target.value })}
                        placeholder="Ví dụ: Kho Khuê Mỹ / Đang trên đường Lê Văn Hiến"
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Mô tả sự kiện</label>
                    <input
                      className="form-control"
                      value={eventModal.description}
                      onChange={(e) => setEventModal({ ...eventModal, description: e.target.value })}
                      placeholder="Ghi chú giao nhận..."
                    />
                  </div>
                  <button type="submit" className="btn btn-success">Cập nhật trạng thái vận chuyển</button>
                </form>
              ) : (
                <div className="alert alert-info">Chuyến giao đã ở trạng thái kết thúc ({eventModal.shipment.status}).</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
