import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { catalogApi, masterDataApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import CoordServiceRegistrationsPage from './CoordServiceRegistrationsPage';

const ITEM_QUICK_SUGGESTIONS = [
  {
    name: 'Gạo tẻ đóng bao 10kg',
    categoryKeywords: ['lương thực', 'thực phẩm'],
    unitKeywords: ['bao', 'kg'],
    description: 'Gạo dự phòng cứu trợ khẩn cấp cho hộ dân bị ảnh hưởng thiên tai.',
  },
  {
    name: 'Nước uống đóng chai (thùng 24 chai)',
    categoryKeywords: ['nước', 'đồ uống'],
    unitKeywords: ['thùng', 'chai'],
    description: 'Nước uống tinh khiết phục vụ hộ dân vùng ngập lụt, mất nước sạch.',
  },
  {
    name: 'Mì ăn liền (thùng 30 gói)',
    categoryKeywords: ['lương thực', 'thực phẩm'],
    unitKeywords: ['thùng', 'gói'],
    description: 'Thực phẩm ăn liền cấp phát nhanh khi chưa thể nấu ăn.',
  },
  {
    name: 'Bộ thuốc sơ cấp cứu gia đình',
    categoryKeywords: ['y tế', 'thuốc', 'sơ cứu'],
    unitKeywords: ['bộ', 'hộp'],
    description: 'Băng gạc, thuốc sát trùng, thuốc hạ sốt và vật tư y tế cơ bản.',
  },
  {
    name: 'Áo phao cứu sinh & đèn pin sạc',
    categoryKeywords: ['cứu hộ', 'sinh hoạt', 'thiết bị'],
    unitKeywords: ['bộ', 'cái'],
    description: 'Trang bị bảo hộ an toàn cho hộ dân khu vực trũng thấp, ngập sâu.',
  },
];

const POINT_QUICK_SUGGESTIONS = [
  {
    name: 'Nhà văn hóa phường Hòa Khánh Bắc',
    address: 'Đường Âu Cơ, Q. Liên Chiểu, TP. Đà Nẵng',
    contactPerson: 'Nguyễn Văn Hùng',
    phone: '0905112233',
  },
  {
    name: 'UBND phường Khuê Mỹ',
    address: 'Lê Văn Hiến, Q. Ngũ Hành Sơn, TP. Đà Nẵng',
    contactPerson: 'Trần Thị Mai',
    phone: '0905223344',
  },
  {
    name: 'Trung tâm Văn hóa quận Sơn Trà',
    address: 'Ngô Quyền, P. An Hải Bắc, Q. Sơn Trà, TP. Đà Nẵng',
    contactPerson: 'Lê Quốc Bảo',
    phone: '0905334455',
  },
  {
    name: 'Trường THCS Nguyễn Khuyến',
    address: 'Đường Hải Phòng, Q. Hải Châu, TP. Đà Nẵng',
    contactPerson: 'Phạm Minh Tuấn',
    phone: '0905445566',
  },
  {
    name: 'Trạm Y tế xã Hòa Vang',
    address: 'Quốc lộ 14B, H. Hòa Vang, TP. Đà Nẵng',
    contactPerson: 'Võ Thị Lan',
    phone: '0905556677',
  },
];

const findBestMatchId = (list, keywords, getters, fallback = '') => {
  const lowered = keywords.map((k) => k.toLowerCase());
  const matched = list.find((row) =>
    getters.some((get) => {
      const val = String(get(row) || '').toLowerCase();
      return lowered.some((kw) => val.includes(kw));
    })
  );
  return matched?.id ? String(matched.id) : list[0]?.id ? String(list[0].id) : fallback;
};

export default function CoordCatalogPointsPage() {
  const [tab, setTab] = useState('services');
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [points, setPoints] = useState([]);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [activeModal, setActiveModal] = useState(null); // 'category' | 'unit' | 'item' | 'point' | null

  const [catForm, setCatForm] = useState({ name: '', description: '' });
  const [unitForm, setUnitForm] = useState({ unitName: '', symbol: '' });
  const [itemForm, setItemForm] = useState({ name: '', categoryId: '', unitId: '', description: '' });
  const [pointForm, setPointForm] = useState({ name: '', address: '', contactPerson: '', phone: '', status: 'ACTIVE' });

  const loadAll = async () => {
    try {
      const [itm, cat, uni, pts] = await Promise.all([
        catalogApi.items(),
        catalogApi.categories(),
        catalogApi.units(),
        masterDataApi.collectionPoints(),
      ]);
      setItems(itm);
      setCategories(cat);
      setUnits(uni);
      setPoints(pts);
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

  const runAction = async (fn, successMsg, closeAfter = false) => {
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(successMsg);
      if (closeAfter) setActiveModal(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const applyItemSuggestion = (preset) => {
    setItemForm({
      name: preset.name,
      categoryId: findBestMatchId(categories, preset.categoryKeywords, [(c) => c.name]),
      unitId: findBestMatchId(units, preset.unitKeywords, [(u) => u.unitName, (u) => u.symbol]),
      description: preset.description || '',
    });
    setActiveModal('item');
  };

  const applyPointSuggestion = (preset) => {
    setPointForm({
      name: preset.name,
      address: preset.address,
      contactPerson: preset.contactPerson || '',
      phone: preset.phone || '',
      status: 'ACTIVE',
    });
    setActiveModal('point');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Quản lý dịch vụ</h1>
          <p>Quản lý dịch vụ xã hội &amp; thiết bị, vật tư cứu trợ và các điểm tập kết tại địa bàn</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs-bar">
        <button type="button" className={`tab-btn ${tab === 'services' ? 'active' : ''}`} onClick={() => setTab('services')}>
          Quản lý dịch vụ xã hội &amp; thiết bị
        </button>
        <button type="button" className={`tab-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
          Quản lý vật tư ({items.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'points' ? 'active' : ''}`} onClick={() => setTab('points')}>
          Quản lý điểm tập kết ({points.length})
        </button>
      </div>

      {tab === 'services' && <CoordServiceRegistrationsPage embedded />}

      {tab === 'catalog' && (
        <>
          <div className="page-header" style={{ justifyContent: 'flex-end', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => setActiveModal('category')}>
                + Thêm danh mục
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setActiveModal('unit')}>
                + Thêm đơn vị tính
              </button>
              <button type="button" className="btn btn-gold" onClick={() => setActiveModal('item')}>
                + Thêm vật tư
              </button>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <div className="card-title">Gợi ý thêm nhanh theo nhu cầu người dân</div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {ITEM_QUICK_SUGGESTIONS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => applyItemSuggestion(preset)}
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header"><div className="card-title">Danh sách vật tư ({items.length})</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tên vật tư</th>
                    <th>Danh mục</th>
                    <th>Đơn vị</th>
                    <th>Mô tả</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr><td colSpan={6}>Chưa có vật tư nào trong danh mục.</td></tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{item.name}</strong></td>
                        <td>{item.category?.name || '—'}</td>
                        <td>{item.unit?.symbol || '—'}</td>
                        <td>{item.description || '—'}</td>
                        <td><StatusBadge status={item.status} /></td>
                        <td style={{ textAlign: 'center' }}>
                          <RowActionMenu
                            actions={[
                              {
                                label: 'Xóa',
                                icon: Trash2,
                                variant: 'danger',
                                onClick: () => window.confirm('Xóa vật tư này?') && runAction(() => catalogApi.deleteItem(item.id), 'Đã xóa vật tư.'),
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

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><div className="card-title">Danh mục ({categories.length})</div></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tên</th>
                      <th>Mô tả</th>
                      <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.length === 0 ? (
                      <tr><td colSpan={3}>Chưa có danh mục nào.</td></tr>
                    ) : (
                      categories.map((c) => (
                        <tr key={c.id}>
                          <td><strong>{c.name}</strong></td>
                          <td>{c.description || '—'}</td>
                          <td style={{ textAlign: 'center' }}>
                            <RowActionMenu
                              actions={[
                                {
                                  label: 'Xóa',
                                  icon: Trash2,
                                  variant: 'danger',
                                  onClick: () => window.confirm('Xóa danh mục?') && runAction(() => catalogApi.deleteCategory(c.id), 'Đã xóa danh mục.'),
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
            <div className="card">
              <div className="card-header"><div className="card-title">Đơn vị tính ({units.length})</div></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Đơn vị</th>
                      <th>Ký hiệu</th>
                      <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.length === 0 ? (
                      <tr><td colSpan={3}>Chưa có đơn vị tính nào.</td></tr>
                    ) : (
                      units.map((u) => (
                        <tr key={u.id}>
                          <td><strong>{u.unitName}</strong></td>
                          <td>{u.symbol}</td>
                          <td style={{ textAlign: 'center' }}>
                            <RowActionMenu
                              actions={[
                                {
                                  label: 'Xóa',
                                  icon: Trash2,
                                  variant: 'danger',
                                  onClick: () => window.confirm('Xóa đơn vị?') && runAction(() => catalogApi.deleteUnit(u.id), 'Đã xóa đơn vị.'),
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
          </div>
        </>
      )}

      {tab === 'points' && (
        <>
          <div className="page-header" style={{ justifyContent: 'flex-end', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => setActiveModal('point')}>
                + Thêm điểm tập kết
              </button>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <div className="card-title">Gợi ý thêm nhanh theo nhu cầu người dân</div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {POINT_QUICK_SUGGESTIONS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => applyPointSuggestion(preset)}
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header"><div className="card-title">Danh sách điểm tập kết ({points.length})</div></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tên điểm</th>
                    <th>Địa chỉ</th>
                    <th>Liên hệ</th>
                    <th>SĐT</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {points.length === 0 ? (
                    <tr><td colSpan={6}>Chưa có điểm tập kết nào.</td></tr>
                  ) : (
                    points.map((p) => (
                      <tr key={p.id}>
                        <td><strong>{p.name}</strong></td>
                        <td>{p.address}</td>
                        <td>{p.contactPerson || '—'}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{p.phone || '—'}</td>
                        <td><StatusBadge status={p.status} /></td>
                        <td style={{ textAlign: 'center' }}>
                          <RowActionMenu
                            actions={[
                              {
                                label: 'Xóa',
                                icon: Trash2,
                                variant: 'danger',
                                onClick: () => window.confirm('Xóa điểm tập kết?') && runAction(() => masterDataApi.deletePoint(p.id), 'Đã xóa điểm tập kết.'),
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
        </>
      )}

      {activeModal === 'category' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Thêm danh mục mới</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Phân loại nhóm vật tư cứu trợ trong kho điều phối.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Đóng" onClick={() => setActiveModal(null)}>
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await catalogApi.createCategory(catForm);
                setCatForm({ name: '', description: '' });
              }, 'Đã thêm danh mục.', true);
            }}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Tên danh mục *</label>
                  <input className="form-control" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Mô tả</label>
                  <input className="form-control" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setActiveModal(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Thêm vào danh mục</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'unit' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Thêm đơn vị tính mới</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Đơn vị đo lường dùng cho vật tư xuất nhập kho.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Đóng" onClick={() => setActiveModal(null)}>
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await catalogApi.createUnit(unitForm);
                setUnitForm({ unitName: '', symbol: '' });
              }, 'Đã thêm đơn vị tính.', true);
            }}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Tên đơn vị *</label>
                  <input className="form-control" value={unitForm.unitName} onChange={(e) => setUnitForm({ ...unitForm, unitName: e.target.value })} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Ký hiệu *</label>
                  <input className="form-control" value={unitForm.symbol} onChange={(e) => setUnitForm({ ...unitForm, symbol: e.target.value })} required />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setActiveModal(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Thêm đơn vị</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'item' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Thêm vật tư mới</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Vật tư này sẽ hiển thị để người dân đăng ký nhận hỗ trợ.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Đóng" onClick={() => setActiveModal(null)}>
                <X size={18} strokeWidth={2} />
              </button>
            </div>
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
              }, 'Đã thêm vật tư.', true);
            }}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Tên vật tư *</label>
                  <input className="form-control" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required />
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Danh mục *</label>
                    <select className="form-control" value={itemForm.categoryId} onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Đơn vị tính *</label>
                    <select className="form-control" value={itemForm.unitId} onChange={(e) => setItemForm({ ...itemForm, unitId: e.target.value })}>
                      {units.map((u) => <option key={u.id} value={u.id}>{u.unitName} ({u.symbol})</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Mô tả</label>
                  <input className="form-control" placeholder="Mô tả" value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setActiveModal(null)}>Hủy</button>
                <button type="submit" className="btn btn-gold">Thêm vào danh mục</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'point' && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Thêm điểm tập kết mới</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Địa điểm để người dân đến nhận vật tư và thiết bị hỗ trợ.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Đóng" onClick={() => setActiveModal(null)}>
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await masterDataApi.createPoint(pointForm);
                setPointForm({ name: '', address: '', contactPerson: '', phone: '', status: 'ACTIVE' });
              }, 'Đã thêm điểm tập kết.', true);
            }}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Tên điểm tập kết *</label>
                  <input className="form-control" placeholder="Tên điểm *" value={pointForm.name} onChange={(e) => setPointForm({ ...pointForm, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Địa chỉ *</label>
                  <input className="form-control" placeholder="Địa chỉ *" value={pointForm.address} onChange={(e) => setPointForm({ ...pointForm, address: e.target.value })} required />
                </div>
                <div className="form-grid">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Người phụ trách</label>
                    <input className="form-control" placeholder="Người phụ trách" value={pointForm.contactPerson} onChange={(e) => setPointForm({ ...pointForm, contactPerson: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Số điện thoại</label>
                    <input className="form-control" placeholder="Số điện thoại" value={pointForm.phone} onChange={(e) => setPointForm({ ...pointForm, phone: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setActiveModal(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Thêm điểm tập kết</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
