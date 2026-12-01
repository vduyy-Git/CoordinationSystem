import React, { useEffect, useState } from 'react';
import { adminApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../utils/format';

export default function AdminAccountsPage() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [userRoles, setUserRoles] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    roleId: '',
  });

  // Role assignment modal
  const [roleModalUser, setRoleModalUser] = useState(null);
  const [assignRoleId, setAssignRoleId] = useState('');

  const loadAll = async () => {
    try {
      const [userRows, roleRows, assignRows] = await Promise.all([
        adminApi.users(),
        adminApi.roles(),
        adminApi.userRoles(),
      ]);
      setUsers(userRows);
      setRoles(roleRows);
      setUserRoles(assignRows);
      setCreateForm((prev) => ({
        ...prev,
        roleId: prev.roleId || (roleRows[0]?.id ? String(roleRows[0].id) : ''),
      }));
      setAssignRoleId((prev) => prev || (roleRows[0]?.id ? String(roleRows[0].id) : ''));
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const assignmentsByUser = new Map();
  userRoles.forEach((ur) => {
    const uid = ur.user?.id;
    if (!uid) return;
    if (!assignmentsByUser.has(uid)) assignmentsByUser.set(uid, []);
    assignmentsByUser.get(uid).push(ur);
  });

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const created = await adminApi.createUser({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        phone: createForm.phone.trim() || null,
        password: createForm.password,
        status: 'ACTIVE',
      });
      await adminApi.assignRole(created.id, Number(createForm.roleId));
      setCreateForm((p) => ({ ...p, fullName: '', email: '', phone: '', password: '' }));
      setMessage(`Đã tạo tài khoản ${created.email}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleStatus = async (user) => {
    setError('');
    setMessage('');
    const nextStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    try {
      await adminApi.updateUser(user.id, { ...user, password: '', status: nextStatus });
      setMessage(`Đã chuyển trạng thái ${user.email} -> ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignRole = async (e) => {
    e.preventDefault();
    if (!roleModalUser || !assignRoleId) return;
    setError('');
    try {
      await adminApi.assignRole(roleModalUser.id, Number(assignRoleId));
      setMessage('Đã gán vai trò mới.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveRole = async (userRoleId, currentCount) => {
    if (currentCount <= 1) {
      setError('Không thể gỡ vai trò cuối cùng của tài khoản.');
      return;
    }
    setError('');
    try {
      await adminApi.removeRole(userRoleId);
      setMessage('Đã gỡ vai trò khỏi tài khoản.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = users.filter((u) => {
    const uRoles = (assignmentsByUser.get(u.id) || []).map((ur) => ur.role?.roleName);
    if (roleFilter && !uRoles.includes(roleFilter)) return false;
    if (statusFilter && u.status !== statusFilter) return false;
    const text = `${u.fullName} ${u.email} ${u.phone || ''} ${u.citizenId || ''} ${u.ward || ''} ${u.beneficiaryGroup || ''}`.toLowerCase();
    return !search.trim() || text.includes(search.trim().toLowerCase());
  });

  const modalAssignments = roleModalUser ? assignmentsByUser.get(roleModalUser.id) || [] : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Quản trị tài khoản &amp; Phân quyền vai trò</h1>
          <p>Quản lý toàn bộ người dùng, thông tin hộ thụ hưởng, khóa/mở khóa và gán vai trò truy cập</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header"><div className="card-title">+ Tạo tài khoản mới</div></div>
        <div className="card-body">
          <form onSubmit={handleCreateUser} className="form-grid" style={{ alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Họ và tên *</label>
              <input className="form-control" value={createForm.fullName} onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Email *</label>
              <input type="email" className="form-control" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">SĐT</label>
              <input className="form-control" value={createForm.phone} onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Mật khẩu (8+ ký tự) *</label>
              <input type="password" minLength={8} className="form-control" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Vai trò ban đầu *</label>
              <select className="form-control" value={createForm.roleId} onChange={(e) => setCreateForm({ ...createForm, roleId: e.target.value })}>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.roleName}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Tạo tài khoản</button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách tài khoản ({filtered.length})</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="form-control"
              style={{ width: 220 }}
              placeholder="Tìm tên, email, SĐT, CCCD..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="form-control" style={{ width: 150 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">Tất cả vai trò</option>
              {roles.map((r) => <option key={r.id} value={r.roleName}>{r.roleName}</option>)}
            </select>
            <select className="form-control" style={{ width: 150 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Mọi trạng thái</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="LOCKED">LOCKED</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Họ tên &amp; Email</th>
                <th>SĐT / CCCD</th>
                <th>Địa bàn / Nhóm đối tượng</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const assigns = assignmentsByUser.get(u.id) || [];
                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.fullName}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{u.email}</div>
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>
                      <div>📞 {u.phone || '—'}</div>
                      <div style={{ fontFamily: 'monospace' }}>CCCD: {u.citizenId || '—'}</div>
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>
                      <div>{u.ward || '—'}</div>
                      <div style={{ color: 'var(--text-light)' }}>{u.beneficiaryGroup || '—'}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {assigns.map((ur) => (
                          <span key={ur.id} className="badge badge-warning">{ur.role?.roleName}</span>
                        ))}
                      </div>
                    </td>
                    <td><StatusBadge status={u.status} /></td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setRoleModalUser(u)}>
                          Phân quyền
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${u.status === 'ACTIVE' ? 'btn-danger' : 'btn-success'}`}
                          onClick={() => toggleStatus(u)}
                        >
                          {u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {roleModalUser && (
        <div className="modal-backdrop" onClick={() => setRoleModalUser(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Quản lý vai trò: {roleModalUser.fullName}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoleModalUser(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12, color: 'var(--text-light)', fontSize: '0.86rem' }}>
                {roleModalUser.email}
              </p>

              <h4 style={{ marginBottom: 8 }}>Vai trò hiện có</h4>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {modalAssignments.map((ur) => (
                  <div key={ur.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 99, background: 'var(--gold-pale)', border: '1px solid var(--beige-mid)' }}>
                    <strong style={{ color: 'var(--navy-mid)' }}>{ur.role?.roleName}</strong>
                    <button
                      type="button"
                      style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--red)', fontWeight: 800 }}
                      onClick={() => handleRemoveRole(ur.id, modalAssignments.length)}
                      title="Gỡ vai trò"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAssignRole} style={{ display: 'flex', gap: 10 }}>
                <select className="form-control" value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)}>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roleName} {r.description ? `— ${r.description}` : ''}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn btn-primary">+ Gán vai trò</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
