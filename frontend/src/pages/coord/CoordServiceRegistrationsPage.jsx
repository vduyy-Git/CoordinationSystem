import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Pencil, Plus, Stethoscope, Trash2, Wrench, X } from 'lucide-react';
import { serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';

const SERVICE_TYPE_OPTIONS = [
  { value: 'EQUIPMENT', label: 'Thiết bị cứu trợ / sinh hoạt', group: 'EQUIPMENT' },
  { value: 'MOBILITY', label: 'Thiết bị hỗ trợ di chuyển (Xe lăn...)', group: 'EQUIPMENT' },
  { value: 'TEMPORARY_SHELTER', label: 'Thiết bị & chỗ ở tạm (Lều bạt...)', group: 'EQUIPMENT' },
  { value: 'SOCIAL_SERVICE', label: 'Dịch vụ an sinh xã hội', group: 'SERVICE' },
  { value: 'HEALTHCARE', label: 'Dịch vụ y tế & khám lưu động', group: 'SERVICE' },
  { value: 'CLEAN_WATER', label: 'Dịch vụ cấp nước sạch', group: 'SERVICE' },
  { value: 'EDUCATION', label: 'Dịch vụ hỗ trợ giáo dục', group: 'SERVICE' },
];

const QUICK_SUGGESTIONS = [
  {
    name: 'Máy phát điện dự phòng',
    serviceType: 'EQUIPMENT',
    availableQuantity: 10,
    description: 'Hỗ trợ hộ dân vùng mất điện kéo dài hoặc cần chạy thiết bị y tế tại nhà.',
  },
  {
    name: 'Bình lọc nước sạch gia đình',
    serviceType: 'EQUIPMENT',
    availableQuantity: 25,
    description: 'Cung cấp thiết bị lọc nước sinh hoạt khẩn cấp cho khu vực ngập lụt.',
  },
  {
    name: 'Xe lăn cơ động hỗ trợ người cao tuổi',
    serviceType: 'MOBILITY',
    availableQuantity: 15,
    description: 'Cho mượn hoặc cấp phát xe lăn cho người khuyết tật, người cao tuổi khó đi lại.',
  },
  {
    name: 'Khám sức khỏe & phát thuốc lưu động',
    serviceType: 'HEALTHCARE',
    availableQuantity: 50,
    description: 'Đội ngũ y tế lưu động hỗ trợ kiểm tra sức khỏe và cấp phát thuốc thiết yếu.',
  },
  {
    name: 'Tư vấn & hỗ trợ tâm lý sau thiên tai',
    serviceType: 'SOCIAL_SERVICE',
    availableQuantity: 30,
    description: 'Kết nối chuyên viên công tác xã hội hỗ trợ ổn định đời sống và thủ tục an sinh.',
  },
];

const EQUIPMENT_TYPES = new Set(['EQUIPMENT', 'MOBILITY', 'TEMPORARY_SHELTER']);

const EMPTY_FORM = {
  categoryKind: 'EQUIPMENT',
  name: '',
  serviceType: 'EQUIPMENT',
  availableQuantity: 10,
  serviceArea: 'Toàn địa bàn / Theo nhu cầu dân',
  contactPhone: '',
  description: '',
  status: 'ACTIVE',
};

export default function CoordServiceRegistrationsPage() {
  const [services, setServices] = useState([]);
  const [filterKind, setFilterKind] = useState('ALL');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    try {
      const svcRows = await serviceApi.allAdmin();
      setServices(Array.isArray(svcRows) ? svcRows : []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredServices = useMemo(() => {
    if (filterKind === 'EQUIPMENT') {
      return services.filter((s) => EQUIPMENT_TYPES.has(s.serviceType));
    }
    if (filterKind === 'SERVICE') {
      return services.filter((s) => !EQUIPMENT_TYPES.has(s.serviceType));
    }
    return services;
  }, [services, filterKind]);

  const equipmentCount = services.filter((s) => EQUIPMENT_TYPES.has(s.serviceType)).length;
  const serviceCount = services.length - equipmentCount;
  const activeCount = services.filter((s) => s.status === 'ACTIVE').length;

  const openCreateModal = (defaultKind = 'EQUIPMENT') => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      categoryKind: defaultKind,
      serviceType: defaultKind === 'EQUIPMENT' ? 'EQUIPMENT' : 'SOCIAL_SERVICE',
    });
    setModalError('');
    setModalOpen(true);
  };

  const applyQuickSuggestion = (preset) => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      categoryKind: EQUIPMENT_TYPES.has(preset.serviceType) ? 'EQUIPMENT' : 'SERVICE',
      name: preset.name,
      serviceType: preset.serviceType,
      availableQuantity: preset.availableQuantity ?? 10,
      description: preset.description,
    });
    setModalError('');
    setModalOpen(true);
  };

  const startEdit = (svc) => {
    setEditingId(svc.id);
    setForm({
      categoryKind: EQUIPMENT_TYPES.has(svc.serviceType) ? 'EQUIPMENT' : 'SERVICE',
      name: svc.name || '',
      serviceType: svc.serviceType || 'SOCIAL_SERVICE',
      availableQuantity: svc.availableQuantity ?? 10,
      serviceArea: svc.serviceArea || '',
      contactPhone: svc.contactPhone || '',
      description: svc.description || '',
      status: svc.status || 'ACTIVE',
    });
    setModalError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        serviceType: form.serviceType.trim() || 'SOCIAL_SERVICE',
        availableQuantity: Math.max(0, Number(form.availableQuantity ?? 0)),
        serviceArea: form.serviceArea.trim() || null,
        contactPhone: form.contactPhone.trim() || null,
        description: form.description.trim() || null,
        status: form.status,
      };
      if (editingId) {
        await serviceApi.update(editingId, payload);
        setMessage('Đã cập nhật dịch vụ / thiết bị.');
      } else {
        await serviceApi.create(payload);
        setMessage('Đã thêm dịch vụ / thiết bị mới vào danh mục công khai cho người dân.');
      }
      setModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      loadData();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Xóa dịch vụ / thiết bị này khỏi danh mục?')) return;
    setError('');
    setMessage('');
    try {
      await serviceApi.delete(id);
      setMessage('Đã xóa dịch vụ / thiết bị.');
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const availableTypeOptions = SERVICE_TYPE_OPTIONS.filter(
    (opt) => opt.group === form.categoryKind
  );

  const chartBars = [
    { label: 'Tổng danh mục', value: services.length, color: '#0F766E' },
    { label: 'Thiết bị hỗ trợ', value: equipmentCount, color: '#0369A1' },
    { label: 'Dịch vụ xã hội', value: serviceCount, color: '#B45309' },
    { label: 'Đang hoạt động', value: activeCount, color: '#15803D' },
  ];
  const maxBar = Math.max(1, ...chartBars.map((b) => b.value));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Thêm dịch vụ &amp; Thiết bị hỗ trợ</h1>
          <p>Điều phối viên tự thêm các dịch vụ xã hội hoặc thiết bị cần thiết theo nhu cầu thực tế của người dân</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => openCreateModal('EQUIPMENT')}>
            <Wrench size={16} strokeWidth={2} />
            <span>+ Thêm thiết bị</span>
          </button>
          <button type="button" className="btn btn-gold" onClick={() => openCreateModal('SERVICE')}>
            <Stethoscope size={16} strokeWidth={2} />
            <span>+ Thêm dịch vụ</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <div className="card-title">Gợi ý thêm nhanh theo nhu cầu người dân</div>
        </div>
        <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {QUICK_SUGGESTIONS.map((item) => (
            <button
              key={item.name}
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => applyQuickSuggestion(item)}
            >
              <Plus size={14} />
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div className="card-title">Danh sách dịch vụ &amp; thiết bị hiện hành ({filteredServices.length})</div>
          <div className="filter-pills" style={{ margin: 0 }}>
            <button
              type="button"
              className={`filter-pill ${filterKind === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterKind('ALL')}
            >
              Tất cả ({services.length})
            </button>
            <button
              type="button"
              className={`filter-pill ${filterKind === 'EQUIPMENT' ? 'active' : ''}`}
              onClick={() => setFilterKind('EQUIPMENT')}
            >
              Thiết bị ({equipmentCount})
            </button>
            <button
              type="button"
              className={`filter-pill ${filterKind === 'SERVICE' ? 'active' : ''}`}
              onClick={() => setFilterKind('SERVICE')}
            >
              Dịch vụ ({serviceCount})
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên dịch vụ / thiết bị</th>
                <th>Phân nhóm</th>
                <th>Số lượng còn</th>
                <th>Khu vực</th>
                <th>Liên hệ</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.length === 0 ? (
                <tr><td colSpan={7}>Chưa có dịch vụ hoặc thiết bị nào trong nhóm này.</td></tr>
              ) : (
                filteredServices.map((s) => {
                  const isEquipment = EQUIPMENT_TYPES.has(s.serviceType);
                  const qty = Number(s.availableQuantity ?? 0);
                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        {s.description && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{s.description}</div>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${isEquipment ? 'badge-warning' : 'badge-info'}`}>
                          {isEquipment ? 'Thiết bị' : 'Dịch vụ'}
                        </span>
                      </td>
                      <td>
                        <strong style={{ color: qty > 0 ? '#0F766E' : '#DC2626' }}>{qty}</strong>
                      </td>
                      <td>{s.serviceArea || '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{s.contactPhone || '—'}</td>
                      <td><StatusBadge status={s.status} /></td>
                      <td style={{ textAlign: 'center' }}>
                        <RowActionMenu
                          actions={[
                            { label: 'Chỉnh sửa', icon: Pencil, variant: 'primary', onClick: () => startEdit(s) },
                            { label: 'Xóa', icon: Trash2, variant: 'danger', dividerBefore: true, onClick: () => handleDelete(s.id) },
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

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <BarChart3 size={16} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Biểu đồ cột tổng hợp Dịch vụ &amp; Thiết bị
          </div>
        </div>
        <div className="card-body">
          <div className="vbar-grid">
            {chartBars.map((bar) => {
              const pct = bar.value <= 0 ? 4 : Math.max(12, Math.round((bar.value / maxBar) * 100));
              return (
                <div key={bar.label} className="vbar-col">
                  <div className="vbar-value" style={{ color: bar.color }}>{bar.value}</div>
                  <div className="vbar-track">
                    <div className="vbar-fill" style={{ height: `${pct}%`, background: bar.color }} />
                  </div>
                  <div className="vbar-label">{bar.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>
                  {editingId ? 'Chỉnh sửa dịch vụ / thiết bị' : 'Thêm dịch vụ hoặc thiết bị mới'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Danh mục này sẽ hiển thị để người dân chọn và đăng ký sử dụng theo số lượng còn lại.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Đóng"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {modalError && <div className="alert alert-error">{modalError}</div>}
                <div className="form-group">
                  <label className="form-label">Nhóm danh mục *</label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className={`btn ${form.categoryKind === 'EQUIPMENT' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          categoryKind: 'EQUIPMENT',
                          serviceType: EQUIPMENT_TYPES.has(prev.serviceType) ? prev.serviceType : 'EQUIPMENT',
                        }))
                      }
                    >
                      <Wrench size={15} />
                      <span>Thiết bị hỗ trợ</span>
                    </button>
                    <button
                      type="button"
                      className={`btn ${form.categoryKind === 'SERVICE' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          categoryKind: 'SERVICE',
                          serviceType: !EQUIPMENT_TYPES.has(prev.serviceType) ? prev.serviceType : 'SOCIAL_SERVICE',
                        }))
                      }
                    >
                      <Stethoscope size={15} />
                      <span>Dịch vụ xã hội</span>
                    </button>
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tên {form.categoryKind === 'EQUIPMENT' ? 'thiết bị' : 'dịch vụ'} *</label>
                    <input
                      className="form-control"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder={form.categoryKind === 'EQUIPMENT' ? 'VD: Máy phát điện dự phòng' : 'VD: Khám sức khỏe lưu động'}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Loại chi tiết *</label>
                    <select
                      className="form-control"
                      value={form.serviceType}
                      onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                    >
                      {availableTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số lượng khả dụng *</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="form-control"
                      value={form.availableQuantity}
                      onChange={(e) => setForm({ ...form, availableQuantity: e.target.value })}
                      placeholder="VD: 10"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Khu vực áp dụng</label>
                    <input
                      className="form-control"
                      value={form.serviceArea}
                      onChange={(e) => setForm({ ...form, serviceArea: e.target.value })}
                      placeholder="VD: Quận Ngũ Hành Sơn / Toàn thành phố"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">SĐT liên hệ điều phối</label>
                    <input
                      className="form-control"
                      value={form.contactPhone}
                      onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                      placeholder="VD: 0236 3822 111"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Trạng thái</label>
                    <select
                      className="form-control"
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                    >
                      <option value="ACTIVE">Đang mở (ACTIVE)</option>
                      <option value="INACTIVE">Tạm ngưng (INACTIVE)</option>
                    </select>
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Mô tả chi tiết / Nhu cầu đáp ứng</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Mô tả đối tượng, điều kiện mượn/nhận thiết bị hoặc nội dung dịch vụ..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-gold" disabled={busy}>
                  {busy ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : 'Thêm vào danh mục'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
