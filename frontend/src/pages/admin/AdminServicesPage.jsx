import React, { useEffect, useState } from 'react';
import { serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';

const EMPTY_FORM = {
  name: '',
  serviceType: 'SOCIAL_SERVICE',
  serviceArea: 'Quận Ngũ Hành Sơn',
  contactPhone: '',
  description: '',
  status: 'ACTIVE',
};

export default function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = () => {
    serviceApi
      .allAdmin()
      .then(setServices)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload = {
        name: form.name.trim(),
        serviceType: form.serviceType.trim() || 'SOCIAL_SERVICE',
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
      setEditingId(null);
      setForm(EMPTY_FORM);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (svc) => {
    setEditingId(svc.id);
    setForm({
      name: svc.name || '',
      serviceType: svc.serviceType || 'SOCIAL_SERVICE',
      serviceArea: svc.serviceArea || '',
      contactPhone: svc.contactPhone || '',
      description: svc.description || '',
      status: svc.status || 'ACTIVE',
    });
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
          <div className="card-title">{editingId ? 'Chỉnh sửa dịch vụ xã hội' : '+ Tạo dịch vụ xã hội mới'}</div>
          {editingId && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}>
              Hủy sửa
            </button>
          )}
        </div>
        <div className="card-body">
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
              <div className="form-group">
                <label className="form-label">Trạng thái</label>
                <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Mô tả chi tiết</label>
              <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-primary">
              {editingId ? 'Lưu cập nhật dịch vụ' : 'Tạo dịch vụ mới'}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Danh sách dịch vụ xã hội ({services.length})</div></div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên dịch vụ</th>
                <th>Loại</th>
                <th>Khu vực</th>
                <th>SĐT liên hệ</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.name}</strong>
                    {s.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{s.description}</div>}
                  </td>
                  <td><span className="badge badge-info">{s.serviceType}</span></td>
                  <td>{s.serviceArea || '—'}</td>
                  <td>{s.contactPhone || '—'}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(s)}>Sửa</button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(s.id)}>Xóa</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
