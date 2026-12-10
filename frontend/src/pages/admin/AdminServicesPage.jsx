import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';

const EMPTY_FORM = {
  name: '',
  serviceType: 'SOCIAL_SERVICE',
  availableQuantity: 10,
  serviceArea: 'Quận Ngũ Hành Sơn',
  contactPhone: '',
  description: '',
  status: 'ACTIVE',
};

export default function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = () => {
    serviceApi
      .allAdmin()
      .then(setServices)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalError('');
    setModalOpen(true);
  };

  const startEdit = (svc) => {
    setEditingId(svc.id);
    setForm({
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
        setMessage('Đã cập nhật dịch vụ xã hội.');
      } else {
        await serviceApi.create(payload);
        setMessage('Đã tạo dịch vụ xã hội mới.');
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
    if (!window.confirm('Xóa dịch vụ xã hội này?')) return;
    setError('');
    setMessage('');
    try {
      await serviceApi.delete(id);
      setMessage('Đã xóa dịch vụ xã hội.');
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
        setModalOpen(false);
      }
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Quản trị danh mục dịch vụ xã hội</h1>
          <p>Tạo mới, chỉnh sửa thông tin và xóa danh mục dịch vụ an sinh xã hội</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách dịch vụ xã hội ({services.length})</div>
          <button type="button" className="btn btn-gold" onClick={openCreateModal}>
            <Plus size={16} strokeWidth={2.2} />
            <span>Thêm dịch vụ</span>
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên dịch vụ</th>
                <th>Loại</th>
                <th>Số lượng còn</th>
                <th>Khu vực</th>
                <th>SĐT liên hệ</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center', width: 84 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {services.length === 0 ? (
                <tr><td colSpan={6}>Chưa có dịch vụ xã hội nào.</td></tr>
              ) : (
                services.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      {s.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{s.description}</div>}
                    </td>
                    <td><span className="badge badge-info">{s.serviceType}</span></td>
                    <td><strong>{s.availableQuantity ?? 0}</strong></td>
                    <td>{s.serviceArea || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{s.contactPhone || '—'}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td style={{ textAlign: 'center' }}>
                      <RowActionMenu
                        actions={[
                          { label: 'Chỉnh sửa', icon: Pencil, variant: 'primary', onClick: () => startEdit(s) },
                          { label: 'Xóa dịch vụ', icon: Trash2, variant: 'danger', dividerBefore: true, onClick: () => handleDelete(s.id) },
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

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? 'Chỉnh sửa dịch vụ xã hội' : 'Thêm dịch vụ xã hội mới'}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)} aria-label="Đóng">
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              {modalError && <div className="alert alert-error">{modalError}</div>}
              <form onSubmit={handleSubmit}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tên dịch vụ *</label>
                    <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Loại dịch vụ *</label>
                    <input className="form-control" value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Khu vực áp dụng</label>
                    <input className="form-control" value={form.serviceArea} onChange={(e) => setForm({ ...form, serviceArea: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Điện thoại liên hệ</label>
                    <input className="form-control" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Số lượng khả dụng *</label>
                    <input type="number" min="0" step="1" className="form-control" value={form.availableQuantity} onChange={(e) => setForm({ ...form, availableQuantity: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Trạng thái</label>
                    <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                      <option value="ACTIVE">Hoạt động</option>
                      <option value="INACTIVE">Ngừng hoạt động</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Mô tả chi tiết</label>
                  <textarea className="form-control" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-gold" disabled={busy}>
                    {busy ? 'Đang lưu...' : editingId ? 'Cập nhật dịch vụ' : 'Tạo dịch vụ'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
