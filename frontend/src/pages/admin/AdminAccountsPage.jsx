import React, { useEffect, useState } from 'react';
import { Lock, Phone, Plus, ShieldCheck, Unlock, X } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDate, initials } from '../../utils/format';

const WARDS = ['Phường Mỹ An', 'Phường Khuê Mỹ', 'Phường Hòa Quý', 'Phường Hòa Hải'];
const GROUPS = [
  'Gia đình khó khăn đột xuất',
  'Hộ vùng trũng ngập lụt',
  'Hộ nghèo / Hộ cận nghèo',
  'Người cao tuổi neo đơn',
  'Người khuyết tật',
  'Khác',
];

const EMPTY_CREATE_FORM = {
  fullName: '',
  email: '',
  phone: '',
  citizenId: '',
  ward: 'Phường Khuê Mỹ',
  beneficiaryGroup: 'Gia đình khó khăn đột xuất',
  address: '',
  password: '',
  confirmPassword: '',
  roleId: '',
};

export default function AdminAccountsPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [userRoles, setUserRoles] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Create account modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [createError, setCreateError] = useState('');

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
      const defaultUserRole = roleRows.find((r) => r.roleName === 'USER') || roleRows[0];
      setCreateForm((prev) => ({
        ...prev,
        roleId: prev.roleId || (defaultUserRole?.id ? String(defaultUserRole.id) : ''),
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

  const openCreateModal = () => {
    const defaultUserRole = roles.find((r) => r.roleName === 'USER') || roles[0];
    setCreateError('');
    setCreateForm({
      ...EMPTY_CREATE_FORM,
      roleId: defaultUserRole?.id ? String(defaultUserRole.id) : '',
    });
    setCreateModalOpen(true);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError('');
    setError('');
    setMessage('');
    if (createForm.password !== createForm.confirmPassword) {
      setCreateError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      const created = await adminApi.createUser({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        phone: createForm.phone.trim(),
        citizenId: createForm.citizenId.trim() || null,
        ward: createForm.ward,
        beneficiaryGroup: createForm.beneficiaryGroup,
        address: createForm.address.trim() || null,
        password: createForm.password,
        status: 'ACTIVE',
      });
      if (createForm.roleId) {
        await adminApi.assignRole(created.id, Number(createForm.roleId));
      }
      setCreateModalOpen(false);
      setMessage(`Đã tạo tài khoản ${created.email}.`);
      await loadAll();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setBusy(false);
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

  const getHighestRole = (u) => {
    const assigns = assignmentsByUser.get(u.id) || [];
    const rank = { ADMIN: 3, COORDINATOR: 2, USER: 1 };
    const sorted = [...assigns].sort(
      (a, b) =>
        (rank[String(b.role?.roleName || '').toUpperCase()] || 0) -
        (rank[String(a.role?.roleName || '').toUpperCase()] || 0)
    );
    return sorted[0]?.role || null;
  };

  const openRoleModal = (u) => {
    const highest = getHighestRole(u);
    setAssignRoleId(highest?.id ? String(highest.id) : roles[0]?.id ? String(roles[0].id) : '');
    setRoleModalUser(u);
  };

  const handleUpdateRole = async (e) => {
    e.preventDefault();
    if (!roleModalUser || !assignRoleId) return;
    setError('');
    setMessage('');
    try {
      const targetRoleId = Number(assignRoleId);
      const currentAssigns = assignmentsByUser.get(roleModalUser.id) || [];
      const alreadyHasTarget = currentAssigns.some((ur) => Number(ur.role?.id) === targetRoleId);

      if (!alreadyHasTarget) {
        await adminApi.assignRole(roleModalUser.id, targetRoleId);
      }

      const toRemove = currentAssigns.filter((ur) => Number(ur.role?.id) !== targetRoleId);
      for (const ur of toRemove) {
        await adminApi.removeRole(ur.id);
      }

      const targetRole = roles.find((r) => Number(r.id) === targetRoleId);
      setMessage(`Đã cập nhật vai trò của ${roleModalUser.fullName} thành ${targetRole?.roleName || ''}.`);
      setRoleModalUser(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const isCurrentUser = (u) => {
    if (!currentUser || !u) return false;
    const currentId = currentUser.userId ?? currentUser.id;
    if (currentId != null && u.id != null && Number(u.id) === Number(currentId)) {
      return true;
    }
    return Boolean(
      currentUser.email &&
        u.email &&
        u.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()
    );
  };

  const filtered = users
    .filter((u) => {
      const uRoles = (assignmentsByUser.get(u.id) || []).map((ur) => ur.role?.roleName);
      if (roleFilter && !uRoles.includes(roleFilter)) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      const text = `${u.fullName} ${u.email} ${u.phone || ''} ${u.citizenId || ''} ${u.ward || ''} ${u.beneficiaryGroup || ''}`.toLowerCase();
      return !search.trim() || text.includes(search.trim().toLowerCase());
    })
    .sort((a, b) => Number(isCurrentUser(b)) - Number(isCurrentUser(a)));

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
        <div className="card-header">
          <div className="card-title">Danh sách tài khoản ({filtered.length})</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="form-control"
              style={{ width: 210 }}
              placeholder="Tìm tên, email, SĐT, CCCD..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="form-control" style={{ width: 145 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">Tất cả vai trò</option>
              {roles.map((r) => <option key={r.id} value={r.roleName}>{r.roleName}</option>)}
            </select>
            <select className="form-control" style={{ width: 145 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Mọi trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="LOCKED">Đang khóa</option>
              <option value="INACTIVE">Ngừng hoạt động</option>
            </select>
            <button type="button" className="btn btn-gold" onClick={openCreateModal} style={{ whiteSpace: 'nowrap' }}>
              <Plus size={16} strokeWidth={2.2} />
              <span>Thêm tài khoản</span>
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>SĐT / CCCD</th>
                <th>Địa bàn / Nhóm đối tượng</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th style={{ textAlign: 'center', width: 64 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7}>Không tìm thấy tài khoản phù hợp.</td></tr>
              ) : (
                filtered.map((u) => {
                  const highestRole = getHighestRole(u)?.roleName || 'USER';
                  const avatarClass =
                    highestRole === 'ADMIN'
                      ? 'account-avatar admin'
                      : highestRole === 'COORDINATOR'
                        ? 'account-avatar coord'
                        : 'account-avatar user';
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="account-identity" style={{ maxWidth: 240 }}>
                          <div className={avatarClass}>{initials(u.fullName || u.email)}</div>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-dark)', lineHeight: 1.3, wordBreak: 'break-word' }}>
                              {u.fullName}
                              {isCurrentUser(u) && (
                                <span style={{ marginLeft: 6, fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)' }}>
                                  (Bạn)
                                </span>
                              )}
                            </div>
                            <div
                              title={u.email}
                              style={{ fontSize: '0.78rem', color: 'var(--text-light)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                            >
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Phone size={12} strokeWidth={1.75} style={{ color: 'var(--text-light)' }} />
                          <span>{u.phone || '—'}</span>
                        </div>
                        <div style={{ fontFamily: 'monospace', color: 'var(--text-light)', fontSize: '0.77rem', marginTop: 2 }}>
                          {u.citizenId || 'Chưa có CCCD'}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>
                        <div>{u.ward || '—'}</div>
                        <div style={{ color: 'var(--text-light)' }}>{u.beneficiaryGroup || '—'}</div>
                      </td>
                      <td>
                        <span className="badge badge-warning">{highestRole}</span>
                      </td>
                      <td><StatusBadge status={u.status} /></td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.84rem' }}>{formatDate(u.createdAt)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <RowActionMenu
                          actions={[
                            {
                              label: 'Phân quyền',
                              icon: ShieldCheck,
                              variant: 'primary',
                              onClick: () => openRoleModal(u),
                            },
                            {
                              label: u.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
                              icon: u.status === 'ACTIVE' ? Lock : Unlock,
                              variant: u.status === 'ACTIVE' ? 'danger' : 'success',
                              dividerBefore: true,
                              onClick: () => toggleStatus(u),
                            },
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

      {createModalOpen && (
        <div className="modal-backdrop" onClick={() => setCreateModalOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Thêm tài khoản mới</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreateModalOpen(false)} aria-label="Đóng">
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              {createError && <div className="alert alert-error">{createError}</div>}
              <form onSubmit={handleCreateUser}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Họ và tên *</label>
                    <input
                      className="form-control"
                      value={createForm.fullName}
                      onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                      placeholder="Nguyễn Văn A"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số điện thoại *</label>
                    <input
                      className="form-control"
                      value={createForm.phone}
                      onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                      placeholder="09xxxxxxxx"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email *</label>
                    <input
                      type="email"
                      className="form-control"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      placeholder="ten@gmail.com"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số CCCD (12 số) *</label>
                    <input
                      className="form-control"
                      maxLength={12}
                      pattern="[0-9]{12}"
                      value={createForm.citizenId}
                      onChange={(e) => setCreateForm({ ...createForm, citizenId: e.target.value })}
                      placeholder="12 chữ số CCCD"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phường cư trú *</label>
                    <select
                      className="form-control"
                      value={createForm.ward}
                      onChange={(e) => setCreateForm({ ...createForm, ward: e.target.value })}
                      required
                    >
                      {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nhóm đối tượng an sinh *</label>
                    <select
                      className="form-control"
                      value={createForm.beneficiaryGroup}
                      onChange={(e) => setCreateForm({ ...createForm, beneficiaryGroup: e.target.value })}
                      required
                    >
                      {GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Địa chỉ cụ thể *</label>
                    <input
                      className="form-control"
                      value={createForm.address}
                      onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                      placeholder="Số nhà, tên đường, tổ dân phố..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Vai trò tài khoản *</label>
                    <select
                      className="form-control"
                      value={createForm.roleId}
                      onChange={(e) => setCreateForm({ ...createForm, roleId: e.target.value })}
                      required
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>{r.roleName}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Mật khẩu (tối thiểu 8 ký tự) *</label>
                    <input
                      type="password"
                      minLength={8}
                      className="form-control"
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      placeholder="Tối thiểu 8 ký tự"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nhập lại mật khẩu *</label>
                    <input
                      type="password"
                      minLength={8}
                      className="form-control"
                      value={createForm.confirmPassword}
                      onChange={(e) => setCreateForm({ ...createForm, confirmPassword: e.target.value })}
                      placeholder="Nhập lại mật khẩu"
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setCreateModalOpen(false)}>
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-gold" disabled={busy}>
                    {busy ? 'Đang tạo...' : 'Tạo tài khoản'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {roleModalUser && (
        <div className="modal-backdrop" onClick={() => setRoleModalUser(null)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Quản lý vai trò: {roleModalUser.fullName}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoleModalUser(null)} aria-label="Đóng">
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 14, color: 'var(--text-light)', fontSize: '0.86rem' }}>
                {roleModalUser.email}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-mid)' }}>Vai trò hiện tại:</span>
                <span className="badge badge-warning">{getHighestRole(roleModalUser)?.roleName || 'USER'}</span>
              </div>

              <form onSubmit={handleUpdateRole} style={{ display: 'flex', gap: 10 }}>
                <select className="form-control" value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)}>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roleName}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn btn-gold" style={{ whiteSpace: 'nowrap' }}>
                  Cập nhật
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
