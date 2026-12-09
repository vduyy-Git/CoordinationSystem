import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { profileApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../utils/format';

export default function ProfilePage() {
  const { refreshMe } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'password' ? 'password' : 'profile';
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    citizenId: '',
    birthDate: '',
    address: '',
    ward: '',
    beneficiaryGroup: '',
    situationDescription: '',
  });
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    profileApi
      .get()
      .then((p) => {
        setProfile(p);
        setForm({
          fullName: p.fullName || '',
          phone: p.phone || '',
          citizenId: p.citizenId || '',
          birthDate: p.birthDate ? String(p.birthDate).slice(0, 10) : '',
          address: p.address || '',
          ward: p.ward || '',
          beneficiaryGroup: p.beneficiaryGroup || '',
          situationDescription: p.situationDescription || '',
        });
      })
      .catch((err) => setError(err.message));
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const updated = await profileApi.update({
        ...form,
        citizenId: form.citizenId.trim() || null,
        birthDate: form.birthDate || null,
      });
      setProfile(updated);
      await refreshMe();
      setMessage('Đã cập nhật hồ sơ cá nhân.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setError('Mật khẩu mới nhập lại không khớp.');
      return;
    }
    setBusy(true);
    try {
      await profileApi.changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMessage('Đã đổi mật khẩu thành công.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{activeTab === 'password' ? 'Đổi mật khẩu' : 'Hồ sơ cá nhân'}</h1>
          <p>
            {activeTab === 'password'
              ? 'Cập nhật mật khẩu mới để bảo mật tài khoản của bạn'
              : 'Quản lý thông tin tài khoản, CCCD và địa chỉ cư trú'}
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {activeTab === 'profile' ? (
        <div className="card" style={{ maxWidth: 820 }}>
          <div className="card-header">
            <div className="card-title">Thông tin tài khoản</div>
            {profile && <StatusBadge status={profile.status} />}
          </div>
          <div className="card-body">
            {profile && (
              <div style={{ marginBottom: 14, padding: 12, background: '#f8fafc', borderRadius: 10, fontSize: '0.86rem' }}>
                <div><strong>Email:</strong> {profile.email}</div>
                <div><strong>Vai trò:</strong> {(profile.roles || []).join(', ')}</div>
                <div><strong>Ngày tạo:</strong> {formatDate(profile.createdAt)}</div>
              </div>
            )}
            <form onSubmit={handleSaveProfile}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Họ và tên *</label>
                  <input className="form-control" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại</label>
                  <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">CCCD (12 số)</label>
                  <input className="form-control" maxLength={12} pattern="[0-9]{12}" value={form.citizenId} onChange={(e) => setForm({ ...form, citizenId: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Ngày sinh</label>
                  <input type="date" className="form-control" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Phường / Xã</label>
                  <input className="form-control" value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Nhóm đối tượng an sinh</label>
                  <input className="form-control" value={form.beneficiaryGroup} onChange={(e) => setForm({ ...form, beneficiaryGroup: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Địa chỉ cư trú</label>
                <input className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Mô tả hoàn cảnh</label>
                <textarea className="form-control" rows={2} value={form.situationDescription} onChange={(e) => setForm({ ...form, situationDescription: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy}>Lưu thay đổi hồ sơ</button>
            </form>
          </div>
        </div>
      ) : (
        <div className="card" style={{ maxWidth: 540 }}>
          <div className="card-header">
            <div className="card-title">Đổi mật khẩu</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label className="form-label">Mật khẩu hiện tại *</label>
                <input
                  type="password"
                  className="form-control"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Mật khẩu mới (8+ ký tự) *</label>
                <input
                  type="password"
                  minLength={8}
                  className="form-control"
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nhập lại mật khẩu mới *</label>
                <input
                  type="password"
                  minLength={8}
                  className="form-control"
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                  required
                />
              </div>
              <button type="submit" className="btn btn-gold" disabled={busy}>Cập nhật mật khẩu</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
