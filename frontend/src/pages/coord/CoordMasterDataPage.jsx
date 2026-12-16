import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { allocationApi, catalogApi, masterDataApi, requestApi, serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, formatDateTime, formatQty } from '../../utils/format';

function splitTimeDate(value) {
  if (!value) return { time: '—', date: '' };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { time: String(value), date: '' };
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return {
    time: `${hh}:${mm}`,
    date: formatDate(d),
  };
}

const SERVICE_TYPE_LABELS = {
  EQUIPMENT: 'Thiết bị cứu trợ',
  MOBILITY: 'Thiết bị di chuyển',
  TEMPORARY_SHELTER: 'Chỗ ở tạm / Lều bạt',
  SOCIAL_SERVICE: 'Dịch vụ xã hội',
  HEALTHCARE: 'Y tế lưu động',
  CLEAN_WATER: 'Cấp nước sạch',
  EDUCATION: 'Hỗ trợ giáo dục',
};

const EQUIPMENT_SERVICE_TYPES = new Set(['EQUIPMENT', 'MOBILITY', 'TEMPORARY_SHELTER']);

function extractRegQty(details) {
  const m = String(details || '').match(/Số lượng:\s*(\d+)/);
  return m ? Number(m[1]) : 1;
}

function extractApprovedOrRegQty(details) {
  const partMatch = String(details || '').match(/\[Duyệt một phần:\s*(\d+)/i);
  return partMatch ? Number(partMatch[1]) : extractRegQty(details);
}

function toDayKey(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { key: `${yyyy}-${mm}-${dd}`, label: `${dd}/${mm}` };
}

export default function CoordMasterDataPage() {
  const [tab, setTab] = useState('inventory');
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [requestItems, setRequestItems] = useState([]);
  const [services, setServices] = useState([]);
  const [serviceRegs, setServiceRegs] = useState([]);
  const [recipientByAllocId, setRecipientByAllocId] = useState(new Map());
  const [recipientByUserId, setRecipientByUserId] = useState(new Map());
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      catalogApi.inventorySummary(),
      masterDataApi.movements(),
      allocationApi.all().catch(() => []),
      requestApi.all().catch(() => []),
      requestApi.allItems().catch(() => []),
      serviceApi.allAdmin().catch(() => []),
      serviceApi.allRegistrations().catch(() => []),
    ])
      .then(([inv, mov, allocRows, reqRows, reqItemRows, svcRows, regRows]) => {
        setInventory(inv);
        const sortedMov = [...(Array.isArray(mov) ? mov : [])].sort((a, b) => {
          const timeDiff = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
          return timeDiff !== 0 ? timeDiff : (b.id || 0) - (a.id || 0);
        });
        setMovements(sortedMov);
        setRequestItems(Array.isArray(reqItemRows) ? reqItemRows : []);

        const allocMap = new Map();
        (Array.isArray(allocRows) ? allocRows : []).forEach((a) => {
          if (a?.id && a?.request?.recipient) allocMap.set(a.id, a.request.recipient);
        });
        setRecipientByAllocId(allocMap);

        const userMap = new Map();
        (Array.isArray(reqRows) ? reqRows : []).forEach((r) => {
          if (r?.recipient?.id) userMap.set(r.recipient.id, r.recipient);
        });
        setRecipientByUserId(userMap);

        setServices(Array.isArray(svcRows) ? svcRows : []);
        const sortedRegs = [...(Array.isArray(regRows) ? regRows : [])].sort((a, b) => {
          const timeDiff = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
          return timeDiff !== 0 ? timeDiff : (b.id || 0) - (a.id || 0);
        });
        setServiceRegs(sortedRegs);
      })
      .catch((err) => setError(err.message));
  }, []);

  const supplyChart = useMemo(() => {
    const demandByItem = new Map();
    const seenPairs = new Set();
    requestItems.forEach((ri) => {
      const itemId = ri?.item?.id;
      const itemName = ri?.item?.name;
      if (!itemId && !itemName) return;
      const key = itemId || itemName;
      const reqKey = `${ri?.request?.id ?? ri?.id}-${key}`;
      if (seenPairs.has(reqKey)) return;
      seenPairs.add(reqKey);
      const cur = demandByItem.get(key) || { id: key, name: itemName || 'Vật tư', demand: 0 };
      cur.demand += 1;
      demandByItem.set(key, cur);
    });

    const topItems = [...demandByItem.values()]
      .sort((a, b) => b.demand - a.demand)
      .slice(0, 10);
    const maxVal = Math.max(1, ...topItems.map((it) => it.demand));

    return { topItems, maxVal };
  }, [requestItems]);

  const serviceChart = useMemo(() => {
    const demandBySvc = new Map();
    serviceRegs.forEach((reg) => {
      const svcId = reg.service?.id;
      const svcName = reg.service?.name;
      if (!svcId && !svcName) return;
      const key = svcId || svcName;
      const cur = demandBySvc.get(key) || {
        id: key,
        name: svcName || 'Dịch vụ / Thiết bị',
        demand: 0,
      };
      cur.demand += 1;
      demandBySvc.set(key, cur);
    });

    const topItems = [...demandBySvc.values()]
      .sort((a, b) => b.demand - a.demand)
      .slice(0, 10);
    const maxVal = Math.max(1, ...topItems.map((it) => it.demand));

    return { topItems, maxVal };
  }, [serviceRegs]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kho &amp; Biến động</h1>
          <p>Theo dõi tồn kho khả dụng và nhật ký biến động vật tư, dịch vụ xã hội &amp; thiết bị</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">
              <BarChart3 size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
              Top 10 vật tư có lượt yêu cầu cao nhất
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Tính cả đã duyệt, chờ duyệt &amp; hủy
            </span>
          </div>
          <div className="card-body">
            {supplyChart.topItems.length === 0 ? (
              <p style={{ color: 'var(--text-light)', margin: 0 }}>Chưa có dữ liệu yêu cầu vật tư.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${supplyChart.topItems.length}, minmax(56px, 1fr))`,
                    gap: 10,
                    alignItems: 'end',
                  }}
                >
                  {supplyChart.topItems.map((it) => {
                    const pct = it.demand <= 0 ? 4 : Math.max(12, Math.round((it.demand / supplyChart.maxVal) * 100));
                    return (
                      <div
                        key={it.id}
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}
                        title={`${it.name}: ${formatQty(it.demand)}`}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: 140, justifyContent: 'flex-end', width: '100%' }}>
                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0369A1', marginBottom: 4 }}>
                            {formatQty(it.demand)}
                          </span>
                          <div
                            style={{
                              width: 24,
                              height: `${pct}%`,
                              background: '#0369A1',
                              borderRadius: '5px 5px 0 0',
                            }}
                          />
                        </div>
                        <div
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: 'var(--text-mid)',
                            textAlign: 'center',
                            lineHeight: 1.25,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            wordBreak: 'break-word',
                          }}
                        >
                          {it.name}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">
              <BarChart3 size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
              Top 10 dịch vụ xã hội &amp; thiết bị có lượt yêu cầu cao nhất
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Tính cả đã duyệt, chờ duyệt &amp; hủy
            </span>
          </div>
          <div className="card-body">
            {serviceChart.topItems.length === 0 ? (
              <p style={{ color: 'var(--text-light)', margin: 0 }}>Chưa có dữ liệu yêu cầu dịch vụ &amp; thiết bị.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${serviceChart.topItems.length}, minmax(56px, 1fr))`,
                    gap: 10,
                    alignItems: 'end',
                  }}
                >
                  {serviceChart.topItems.map((it) => {
                    const pct = it.demand <= 0 ? 4 : Math.max(12, Math.round((it.demand / serviceChart.maxVal) * 100));
                    return (
                      <div
                        key={it.id}
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}
                        title={`${it.name}: ${formatQty(it.demand)}`}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: 140, justifyContent: 'flex-end', width: '100%' }}>
                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#B45309', marginBottom: 4 }}>
                            {formatQty(it.demand)}
                          </span>
                          <div
                            style={{
                              width: 24,
                              height: `${pct}%`,
                              background: '#B45309',
                              borderRadius: '5px 5px 0 0',
                            }}
                          />
                        </div>
                        <div
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: 'var(--text-mid)',
                            textAlign: 'center',
                            lineHeight: 1.25,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            wordBreak: 'break-word',
                          }}
                        >
                          {it.name}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="tabs-bar">
        <button type="button" className={`tab-btn ${tab === 'inventory' ? 'active' : ''}`} onClick={() => setTab('inventory')}>
          Tồn kho &amp; Biến động vật tư ({inventory.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'service-inventory' ? 'active' : ''}`} onClick={() => setTab('service-inventory')}>
          Kho dịch vụ xã hội / thiết bị ({services.length})
        </button>
      </div>

      {tab === 'inventory' && (
        <>
          <div className="card">
            <div className="card-header"><div className="card-title">Kho vật tư</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Danh mục</th>
                    <th>Đơn vị</th>
                    <th>Chờ nhận</th>
                    <th>Tồn kho</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((row) => (
                    <tr key={row.itemId}>
                      <td><strong>{row.itemName}</strong></td>
                      <td>{row.category || '—'}</td>
                      <td>{row.unit || '—'}</td>
                      <td>{formatQty(row.reserved)}</td>
                      <td><strong style={{ color: 'var(--moss-dark)' }}>{formatQty(row.available)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">Nhật ký biến động kho vật tư</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Vật tư</th>
                    <th>Biến động</th>
                    <th>Đến</th>
                    <th>Người thực hiện</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.slice(0, 30).map((m) => {
                    const td = splitTimeDate(m.createdAt);
                    const isMinus =
                      m.movementType === 'RESERVED' ||
                      m.movementType === 'DELIVERED' ||
                      m.fromLocationType === 'AVAILABLE';
                    const recipient =
                      (m.referenceType === 'ALLOCATION' && m.referenceId ? recipientByAllocId.get(m.referenceId) : null) ||
                      (m.toLocationType === 'RECIPIENT' && m.toLocationId ? recipientByUserId.get(m.toLocationId) : null);
                    return (
                      <tr key={m.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div>{td.time}</div>
                          {td.date && <div>{td.date}</div>}
                        </td>
                        <td>{m.donationItem?.item?.name || '—'}</td>
                        <td>
                          <strong style={{ color: isMinus ? 'var(--danger, #dc2626)' : 'var(--moss-dark, #15803d)' }}>
                            {isMinus ? '-' : '+'}{formatQty(m.quantity)}
                          </strong>
                        </td>
                        <td>
                          {recipient ? (
                            <div>
                              <strong>{recipient.fullName || '—'}</strong>
                              {recipient.email && (
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{recipient.email}</div>
                              )}
                              {recipient.phone && (
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{recipient.phone}</div>
                              )}
                            </div>
                          ) : (
                            <span>Kho vật tư</span>
                          )}
                        </td>
                        <td>{m.createdBy?.fullName || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'service-inventory' && (
        <>
          <div className="card">
            <div className="card-header"><div className="card-title">Kho dịch vụ xã hội &amp; thiết bị</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dịch vụ / Thiết bị</th>
                    <th>Phân loại</th>
                    <th>Khu vực</th>
                    <th>Chờ nhận</th>
                    <th>Tồn kho</th>
                  </tr>
                </thead>
                <tbody>
                  {services.length === 0 ? (
                    <tr><td colSpan={5}>Chưa có dịch vụ xã hội / thiết bị nào.</td></tr>
                  ) : (
                    services.map((s) => {
                      const waitingQty = serviceRegs
                        .filter((r) => r.service?.id === s.id && (r.status === 'APPROVED' || r.status === 'PARTIALLY_APPROVED'))
                        .reduce((sum, r) => {
                          const partMatch = String(r.requestDetails || '').match(/\[Duyệt một phần:\s*(\d+)/i);
                          return sum + (partMatch ? Number(partMatch[1]) : extractRegQty(r.requestDetails));
                        }, 0);
                      return (
                        <tr key={s.id}>
                          <td><strong>{s.name}</strong></td>
                          <td>
                            <span className={`badge ${EQUIPMENT_SERVICE_TYPES.has(s.serviceType) ? 'badge-info' : 'badge-neutral'}`}>
                              {SERVICE_TYPE_LABELS[s.serviceType] || s.serviceType}
                            </span>
                          </td>
                          <td>{s.serviceArea || '—'}</td>
                          <td>{formatQty(waitingQty)}</td>
                          <td><strong style={{ color: 'var(--moss-dark)' }}>{formatQty(s.availableQuantity ?? 0)}</strong></td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">Nhật ký biến động dịch vụ xã hội &amp; thiết bị</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Dịch vụ / Thiết bị</th>
                    <th>Biến động</th>
                    <th>Đến</th>
                    <th>Người thực hiện</th>
                  </tr>
                </thead>
                <tbody>
                  {serviceRegs.filter((r) => r.status === 'COMPLETED').length === 0 ? (
                    <tr><td colSpan={5}>Chưa có biến động xuất kho dịch vụ xã hội / thiết bị nào.</td></tr>
                  ) : (
                    serviceRegs
                      .filter((r) => r.status === 'COMPLETED')
                      .slice(0, 30)
                      .map((reg) => {
                      const td = splitTimeDate(reg.createdAt);
                      const partMatch = String(reg.requestDetails || '').match(/\[Duyệt một phần:\s*(\d+)/i);
                      const qty = partMatch ? Number(partMatch[1]) : extractRegQty(reg.requestDetails);
                      const actorMatch = String(reg.requestDetails || '').match(/\[Người thực hiện:\s*([^\]]+)\]/i);
                      const actorName = actorMatch ? actorMatch[1].trim() : 'Điều phối viên';
                      return (
                        <tr key={reg.id}>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div>{td.time}</div>
                            {td.date && <div>{td.date}</div>}
                          </td>
                          <td>{reg.service?.name || '—'}</td>
                          <td>
                            <strong style={{ color: 'var(--danger, #dc2626)' }}>
                              -{formatQty(qty)}
                            </strong>
                          </td>
                          <td>
                            {reg.user ? (
                              <div>
                                <strong>{reg.user.fullName || '—'}</strong>
                                {reg.user.email && (
                                  <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{reg.user.email}</div>
                                )}
                                {reg.user.phone && (
                                  <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{reg.user.phone}</div>
                                )}
                              </div>
                            ) : (
                              <span>—</span>
                            )}
                          </td>
                          <td>{actorName}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
