import React, { useEffect, useState } from 'react';
import { catalogApi, masterDataApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, formatDateTime, formatQty } from '../../utils/format';

export default function CoordMasterDataPage() {
  const [tab, setTab] = useState('inventory');
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [points, setPoints] = useState([]);
  const [partners, setPartners] = useState([]);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Quick create forms
  const [catForm, setCatForm] = useState({ name: '', description: '' });
  const [unitForm, setUnitForm] = useState({ unitName: '', symbol: '' });
  const [itemForm, setItemForm] = useState({ name: '', categoryId: '', unitId: '', description: '' });
  const [pointForm, setPointForm] = useState({ name: '', address: '', contactPerson: '', phone: '', status: 'ACTIVE' });
  const [partnerForm, setPartnerForm] = useState({ partnerName: '', phone: '', website: '', status: 'ACTIVE' });

  const loadAll = async () => {
    try {
      const [inv, mov, itm, cat, uni, pts, ptsShip] = await Promise.all([
        catalogApi.inventorySummary(),
        masterDataApi.movements(),
        catalogApi.items(),
        catalogApi.categories(),
        catalogApi.units(),
        masterDataApi.collectionPoints(),
        masterDataApi.partners(),
      ]);
      setInventory(inv);
      setMovements(mov);
      setItems(itm);
      setCategories(cat);
      setUnits(uni);
      setPoints(pts);
      setPartners(ptsShip);
      setItemForm((prev) => ({
        ...prev,
        categoryId: prev.categoryId || (cat[0]?.id ? String(cat[0].id) : ''),
        unitId: prev.unitId || (uni[0]?.id ? String(uni[0].id) : ''),
      }));
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const runAction = async (fn, successMsg) => {
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(successMsg);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kho vật tư &amp; Dữ liệu điều phối</h1>
          <p>Quản lý tồn kho, biến động kho, danh mục vật tư, điểm tập kết và đối tác vận chuyển</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        <button type="button" className={`tab-btn ${tab === 'inventory' ? 'active' : ''}`} onClick={() => setTab('inventory')}>
          📦 Tồn kho &amp; Biến động ({inventory.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
          🏷️ Vật tư, Danh mục &amp; Đơn vị ({items.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'points' ? 'active' : ''}`} onClick={() => setTab('points')}>
          📍 Điểm tập kết ({points.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'partners' ? 'active' : ''}`} onClick={() => setTab('partners')}>
          🚛 Đối tác vận chuyển ({partners.length})
        </button>
      </div>

      {tab === 'inventory' && (
        <>
          <div className="card">
            <div className="card-header"><div className="card-title">Tổng hợp tồn kho khả dụng</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Danh mục</th>
                    <th>Đơn vị</th>
                    <th>Đã tiếp nhận</th>
                    <th>Đang giữ chỗ</th>
                    <th>Đã giao</th>
                    <th>Còn khả dụng</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((row) => (
                    <tr key={row.itemId}>
                      <td><strong>{row.itemName}</strong></td>
                      <td>{row.category || '—'}</td>
                      <td>{row.unit || '—'}</td>
                      <td>{formatQty(row.accepted)}</td>
                      <td>{formatQty(row.reserved)}</td>
                      <td>{formatQty(row.delivered)}</td>
                      <td><strong style={{ color: 'var(--moss-dark)' }}>{formatQty(row.available)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">Nhật ký biến động kho (supply_movements)</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Loại nghiệp vụ</th>
                    <th>Vật tư</th>
                    <th>Số lượng</th>
                    <th>Từ → Đến</th>
                    <th>Người thực hiện</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.slice(0, 30).map((m) => (
                    <tr key={m.id}>
                      <td>{formatDateTime(m.createdAt)}</td>
                      <td><span className="badge badge-info">{m.movementType}</span></td>
                      <td>{m.donationItem?.item?.name || '—'}</td>
                      <td><strong>{formatQty(m.quantity)}</strong></td>
                      <td>{m.fromLocationType || '—'} → {m.toLocationType || '—'}</td>
                      <td>{m.createdBy?.fullName || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'catalog' && (
        <>
          <div className="grid-3">
            <div className="card">
              <div className="card-header"><div className="card-title">+ Thêm danh mục</div></div>
              <div className="card-body">
                <form onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await catalogApi.createCategory(catForm);
                    setCatForm({ name: '', description: '' });
                  }, 'Đã thêm danh mục.');
                }}>
                  <div className="form-group">
                    <label className="form-label">Tên danh mục *</label>
                    <input className="form-control" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Mô tả</label>
                    <input className="form-control" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">Thêm danh mục</button>
                </form>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><div className="card-title">+ Thêm đơn vị tính</div></div>
              <div className="card-body">
                <form onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await catalogApi.createUnit(unitForm);
                    setUnitForm({ unitName: '', symbol: '' });
                  }, 'Đã thêm đơn vị tính.');
                }}>
                  <div className="form-group">
                    <label className="form-label">Tên đơn vị *</label>
                    <input className="form-control" value={unitForm.unitName} onChange={(e) => setUnitForm({ ...unitForm, unitName: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ký hiệu *</label>
                    <input className="form-control" value={unitForm.symbol} onChange={(e) => setUnitForm({ ...unitForm, symbol: e.target.value })} required />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">Thêm đơn vị</button>
                </form>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><div className="card-title">+ Thêm vật tư</div></div>
              <div className="card-body">
                <form onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await catalogApi.createItem({
                      name: itemForm.name,
                      description: itemForm.description,
                      category: { id: Number(itemForm.categoryId) },
                      unit: { id: Number(itemForm.unitId) },
                      status: 'ACTIVE',
                    });
                    setItemForm((p) => ({ ...p, name: '', description: '' }));
                  }, 'Đã thêm vật tư.');
                }}>
                  <div className="form-group">
                    <label className="form-label">Tên vật tư *</label>
                    <input className="form-control" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required />
                  </div>
                  <div className="form-grid" style={{ gap: 8 }}>
                    <select className="form-control" value={itemForm.categoryId} onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <select className="form-control" value={itemForm.unitId} onChange={(e) => setItemForm({ ...itemForm, unitId: e.target.value })}>
                      {units.map((u) => <option key={u.id} value={u.id}>{u.unitName} ({u.symbol})</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginTop: 8 }}>
                    <input className="form-control" placeholder="Mô tả" value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-gold btn-sm">Thêm vật tư</button>
                </form>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">Danh sách vật tư ({items.length})</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Tên vật tư</th><th>Danh mục</th><th>Đơn vị</th><th>Mô tả</th><th>Trạng thái</th><th>Thao tác</th></tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong></td>
                      <td>{item.category?.name}</td>
                      <td>{item.unit?.symbol}</td>
                      <td>{item.description || '—'}</td>
                      <td><StatusBadge status={item.status} /></td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => window.confirm('Xóa vật tư này?') && runAction(() => catalogApi.deleteItem(item.id), 'Đã xóa vật tư.')}
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><div className="card-title">Danh mục ({categories.length})</div></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Tên</th><th>Mô tả</th><th>Thao tác</th></tr></thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.name}</strong></td>
                        <td>{c.description || '—'}</td>
                        <td>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm('Xóa danh mục?') && runAction(() => catalogApi.deleteCategory(c.id), 'Đã xóa danh mục.')}>Xóa</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><div className="card-title">Đơn vị tính ({units.length})</div></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Đơn vị</th><th>Ký hiệu</th><th>Thao tác</th></tr></thead>
                  <tbody>
                    {units.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.unitName}</strong></td>
                        <td>{u.symbol}</td>
                        <td>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm('Xóa đơn vị?') && runAction(() => catalogApi.deleteUnit(u.id), 'Đã xóa đơn vị.')}>Xóa</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'points' && (
        <>
          <div className="card">
            <div className="card-header"><div className="card-title">+ Thêm điểm tập kết</div></div>
            <div className="card-body">
              <form onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await masterDataApi.createPoint(pointForm);
                  setPointForm({ name: '', address: '', contactPerson: '', phone: '', status: 'ACTIVE' });
                }, 'Đã thêm điểm tập kết.');
              }}>
                <div className="form-grid">
                  <input className="form-control" placeholder="Tên điểm *" value={pointForm.name} onChange={(e) => setPointForm({ ...pointForm, name: e.target.value })} required />
                  <input className="form-control" placeholder="Địa chỉ *" value={pointForm.address} onChange={(e) => setPointForm({ ...pointForm, address: e.target.value })} required />
                  <input className="form-control" placeholder="Người phụ trách" value={pointForm.contactPerson} onChange={(e) => setPointForm({ ...pointForm, contactPerson: e.target.value })} />
                  <input className="form-control" placeholder="Số điện thoại" value={pointForm.phone} onChange={(e) => setPointForm({ ...pointForm, phone: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>Thêm điểm tập kết</button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Tên điểm</th><th>Địa chỉ</th><th>Liên hệ</th><th>SĐT</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>
                  {points.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.name}</strong></td>
                      <td>{p.address}</td>
                      <td>{p.contactPerson || '—'}</td>
                      <td>{p.phone || '—'}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm('Xóa điểm tập kết?') && runAction(() => masterDataApi.deletePoint(p.id), 'Đã xóa điểm tập kết.')}>Xóa</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'partners' && (
        <>
          <div className="card">
            <div className="card-header"><div className="card-title">+ Thêm đối tác vận chuyển</div></div>
            <div className="card-body">
              <form onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await masterDataApi.createPartner(partnerForm);
                  setPartnerForm({ partnerName: '', phone: '', website: '', status: 'ACTIVE' });
                }, 'Đã thêm đối tác vận chuyển.');
              }}>
                <div className="form-grid">
                  <input className="form-control" placeholder="Tên đối tác *" value={partnerForm.partnerName} onChange={(e) => setPartnerForm({ ...partnerForm, partnerName: e.target.value })} required />
                  <input className="form-control" placeholder="Số điện thoại" value={partnerForm.phone} onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })} />
                  <input className="form-control" placeholder="Website" value={partnerForm.website} onChange={(e) => setPartnerForm({ ...partnerForm, website: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>Thêm đối tác</button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Tên đối tác</th><th>Điện thoại</th><th>Website</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>
                  {partners.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.partnerName}</strong></td>
                      <td>{p.phone || '—'}</td>
                      <td>{p.website || '—'}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm('Xóa đối tác?') && runAction(() => masterDataApi.deletePartner(p.id), 'Đã xóa đối tác.')}>Xóa</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
