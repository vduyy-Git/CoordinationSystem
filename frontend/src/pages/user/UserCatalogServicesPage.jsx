import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Package, Stethoscope } from 'lucide-react';
import { catalogApi, serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, formatQty } from '../../utils/format';

const LOW_STOCK_THRESHOLD = 10;

function renderStockBadge(availableQty) {
  const qty = Number(availableQty ?? 0);
  if (qty <= 0) {
    return <span className="badge badge-danger">Hết</span>;
  }
  if (qty <= LOW_STOCK_THRESHOLD) {
    return <span className="badge badge-warning">Sắp hết</span>;
  }
  return <span className="badge badge-success">Còn</span>;
}

export default function UserCatalogServicesPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('inventory');
  const [items, setItems] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [services, setServices] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedService, setSelectedService] = useState(null);
  const [requestDetails, setRequestDetails] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadAll = async () => {
    try {
      const [itemRows, invRows, svcRows, regRows] = await Promise.all([
        catalogApi.items(),
        catalogApi.inventorySummary(),
        serviceApi.publicCatalog(),
        serviceApi.myRegistrations(),
      ]);
      setItems(itemRows);
      setInventory(invRows);
      setServices(svcRows);
      setRegistrations(regRows);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const stockMap = new Map(inventory.map((i) => [String(i.itemId), i]));
  const filteredItems = items.filter((item) =>
    `${item.name} ${item.category?.name || ''} ${item.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const handleRegisterService = async (e) => {
    e.preventDefault();
    if (!selectedService) return;
    setError('');
    try {
      await serviceApi.register({
        serviceId: selectedService.id,
        requestDetails: requestDetails.trim() || null,
      });
      setMessage(`Đã gửi đăng ký dịch vụ "${selectedService.name}".`);
      setSelectedService(null);
      setRequestDetails('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kho vật tư &amp; Danh sách thiết bị và dịch vụ</h1>
          <p>Xem danh mục vật tư hiện có trong kho và đăng ký sử dụng thiết bị, dịch vụ hỗ trợ</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        <button type="button" className={`tab-btn ${tab === 'inventory' ? 'active' : ''}`} onClick={() => setTab('inventory')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <Package size={16} strokeWidth={1.75} />
          <span>Danh mục vật tư trong kho ({items.length})</span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'services' ? 'active' : ''}`} onClick={() => setTab('services')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <Stethoscope size={16} strokeWidth={1.75} />
          <span>Danh sách thiết bị và dịch vụ ({services.length})</span>
        </button>
        <button type="button" className={`tab-btn ${tab === 'my-regs' ? 'active' : ''}`} onClick={() => setTab('my-regs')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <FileText size={16} strokeWidth={1.75} />
          <span>Đăng ký của tôi ({registrations.length})</span>
        </button>
      </div>

      {tab === 'inventory' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Vật tư hiện có trong kho</div>
            <input
              className="form-control"
              style={{ maxWidth: 280 }}
              placeholder="Tìm tên vật tư, danh mục..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tên vật tư</th>
                  <th>Danh mục</th>
                  <th>Đơn vị</th>
                  <th>Đã tiếp nhận</th>
                  <th>Đang giữ chỗ</th>
                  <th>Còn khả dụng</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const st = stockMap.get(String(item.id)) || {};
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        {item.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{item.description}</div>}
                      </td>
                      <td>{item.category?.name || '—'}</td>
                      <td>{item.unit?.symbol || '—'}</td>
                      <td>{formatQty(st.accepted)}</td>
                      <td>{formatQty(st.reserved)}</td>
                      <td><strong style={{ color: 'var(--moss-dark)' }}>{formatQty(st.available)}</strong></td>
                      <td>{renderStockBadge(st.available)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="grid-3">
          {services.map((svc) => {
            const avail = Number(svc.availableQuantity ?? 0);
            return (
              <div key={svc.id} className="card">
                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="badge badge-info">{svc.serviceType}</span>
                    <StatusBadge status={svc.status} />
                  </div>
                  <h3 style={{ marginBottom: 6, color: 'var(--navy-mid)' }}>{svc.name}</h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-light)', marginBottom: 10 }}>{svc.description || '—'}</p>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)', marginBottom: 6 }}>
                    Khu vực: {svc.serviceArea || 'Toàn địa bàn'} · 📞 {svc.contactPhone || '—'}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: avail > 0 ? '#0F766E' : '#DC2626', marginBottom: 12 }}>
                    Số lượng còn lại: {avail}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={avail <= 0}
                    onClick={() => navigate('/app/requests', { state: { prefillService: svc } })}
                  >
                    {avail > 0 ? 'Đăng ký sử dụng' : 'Tạm hết số lượng'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'my-regs' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Lịch sử đăng ký dịch vụ xã hội</div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dịch vụ</th>
                  <th>Nội dung yêu cầu</th>
                  <th>Trạng thái</th>
                  <th>Ngày đăng ký</th>
                </tr>
              </thead>
              <tbody>
                {registrations.length === 0 ? (
                  <tr><td colSpan={4}>Bạn chưa đăng ký dịch vụ xã hội nào.</td></tr>
                ) : (
                  registrations.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.service?.name || '—'}</strong></td>
                      <td>{r.requestDetails || '—'}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td>{formatDate(r.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedService && (
        <div className="modal-backdrop" onClick={() => setSelectedService(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Đăng ký dịch vụ: {selectedService.name}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedService(null)}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleRegisterService}>
                <div className="form-group">
                  <label className="form-label">Nội dung / Nhu cầu chi tiết</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={requestDetails}
                    onChange={(e) => setRequestDetails(e.target.value)}
                    placeholder="Thời gian mong muốn, tình trạng sức khỏe/hoàn cảnh..."
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary">Gửi đăng ký</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
