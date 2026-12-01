import React, { useState } from 'react';
import { authApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { hasEffectiveRole } from '../api/client';

const WARDS = ['Phường Mỹ An', 'Phường Khuê Mỹ', 'Phường Hòa Quý', 'Phường Hòa Hải'];
const GROUPS = [
  'Gia đình khó khăn đột xuất',
  'Hộ vùng trũng ngập lụt',
  'Hộ nghèo / Hộ cận nghèo',
  'Người cao tuổi neo đơn',
  'Người khuyết tật',
];

export default function AuthModal({ initialTab = 'login', onClose, onAuthenticated }) {
  const { login } = useAuth();
  const [tab, setTab] = useState(initialTab); // 'login' | 'register' | 'staff' | 'forgot'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Citizen Register state
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    citizenId: '',
    ward: 'Phường Khuê Mỹ',
    beneficiaryGroup: 'Gia đình khó khăn đột xuất',
    address: '',
    situationDescription: '',
    password: '',
    confirmPassword: '',
  });

  // Staff Register state
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    department: 'Ban Điều Phối An Sinh Quận Ngũ Hành Sơn',
    authorizationPin: '',
    password: '',
    confirmPassword: '',
  });

  // Forgot Password state
  const [forgotForm, setForgotForm] = useState({
    identifier: '',
    verificationContact: '',
    newPassword: '',
    confirmPassword: '',
  });

  const switchTab = (next) => {
    setTab(next);
    setError('');
    setSuccess('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const auth = await login(identifier.trim(), password);
      if (onAuthenticated) {
        onAuthenticated(auth, hasEffectiveRole(auth, 'COORDINATOR') ? '/coord/dashboard' : '/app');
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (regForm.password !== regForm.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      await authApi.register({
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim() || null,
        phone: regForm.phone.trim(),
        citizenId: regForm.citizenId.trim() || null,
        ward: regForm.ward,
        beneficiaryGroup: regForm.beneficiaryGroup,
        address: regForm.address.trim(),
        situationDescription: regForm.situationDescription.trim() || null,
        password: regForm.password,
      });
      const loginId = regForm.email.trim() || regForm.phone.trim();
      const auth = await login(loginId, regForm.password);
      if (onAuthenticated) onAuthenticated(auth, '/app');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStaffRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (staffForm.password !== staffForm.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      await authApi.staffRegister({
        fullName: staffForm.fullName.trim(),
        email: staffForm.email.trim(),
        phone: staffForm.phone.trim(),
        department: staffForm.department.trim(),
        authorizationPin: staffForm.authorizationPin.trim(),
        password: staffForm.password,
      });
      setSuccess('Đã gửi hồ sơ đăng ký cán bộ. Quản trị viên sẽ xét duyệt trước khi bạn đăng nhập.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (forgotForm.newPassword !== forgotForm.confirmPassword) {
      setError('Mật khẩu mới nhập lại không khớp.');
      return;
    }
    setBusy(true);
    try {
      await authApi.forgotPassword({
        identifier: forgotForm.identifier.trim(),
        verificationContact: forgotForm.verificationContact.trim(),
        newPassword: forgotForm.newPassword,
      });
      setSuccess('Đặt lại mật khẩu thành công! Hãy đăng nhập bằng mật khẩu mới.');
      setIdentifier(forgotForm.identifier.trim());
      setTimeout(() => switchTab('login'), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box dark-auth" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 style={{ color: '#F0CC55', fontSize: '1.2rem' }}>Truy Cập Hệ Thống CoordSystem</h3>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.72)' }}>
              Phân quyền theo 3 vai trò: USER · COORDINATOR · ADMIN
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ color: '#fff' }} onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
            {[
              ['login', 'Đăng nhập'],
              ['register', 'Đăng ký USER'],
              ['staff', 'Đăng ký Cán bộ'],
              ['forgot', 'Quên mật khẩu'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn btn-sm ${tab === key ? 'btn-gold' : 'btn-ghost'}`}
                style={tab === key ? undefined : { color: 'rgba(255,255,255,0.8)', border: '1px solid rgba(255,255,255,0.18)' }}
                onClick={() => switchTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          {tab === 'login' && (
            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Email, Số điện thoại hoặc CCCD *</label>
                <input
                  className="form-control"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="demo.admin@coordination.local hoặc SĐT / CCCD"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Mật khẩu *</label>
                <input
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, fontSize: '0.82rem' }}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: '#F0CC55', cursor: 'pointer', fontWeight: 600 }}
                  onClick={() => switchTab('forgot')}
                >
                  Quên mật khẩu?
                </button>
                <span style={{ color: 'rgba(255,255,255,0.65)' }}>Mật khẩu mẫu: DemoPass123!</span>
              </div>
              <button className="btn btn-gold" style={{ width: '100%' }} type="submit" disabled={busy}>
                {busy ? 'Đang đăng nhập...' : 'Đăng Nhập'}
              </button>
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.12)', fontSize: '0.78rem', color: 'rgba(255,255,255,0.75)' }}>
                <div style={{ marginBottom: 6, fontWeight: 700, color: '#F3E5AB' }}>Tài khoản mẫu điền nhanh:</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    ['USER (Người dân)', 'demo.recipient@coordination.local'],
                    ['COORDINATOR', 'demo.coordinator@coordination.local'],
                    ['ADMIN', 'demo.admin@coordination.local'],
                  ].map(([label, email]) => (
                    <button
                      key={email}
                      type="button"
                      className="btn btn-sm"
                      style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', fontSize: '0.75rem' }}
                      onClick={() => {
                        setIdentifier(email);
                        setPassword('DemoPass123!');
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Họ và tên *</label>
                  <input className="form-control" value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại *</label>
                  <input className="form-control" value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Email (không bắt buộc)</label>
                  <input type="email" className="form-control" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Số CCCD (12 số)</label>
                  <input className="form-control" maxLength={12} pattern="[0-9]{12}" value={regForm.citizenId} onChange={(e) => setRegForm({ ...regForm, citizenId: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Phường cư trú *</label>
                  <select className="form-control" value={regForm.ward} onChange={(e) => setRegForm({ ...regForm, ward: e.target.value })}>
                    {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Nhóm đối tượng an sinh</label>
                  <select className="form-control" value={regForm.beneficiaryGroup} onChange={(e) => setRegForm({ ...regForm, beneficiaryGroup: e.target.value })}>
                    {GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Địa chỉ cụ thể *</label>
                <input className="form-control" value={regForm.address} onChange={(e) => setRegForm({ ...regForm, address: e.target.value })} required />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mật khẩu (tối thiểu 8 ký tự) *</label>
                  <input type="password" minLength={8} className="form-control" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Nhập lại mật khẩu *</label>
                  <input type="password" minLength={8} className="form-control" value={regForm.confirmPassword} onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })} required />
                </div>
              </div>
              <button className="btn btn-gold" style={{ width: '100%' }} type="submit" disabled={busy}>
                {busy ? 'Đang đăng ký...' : 'Hoàn tất đăng ký tài khoản USER'}
              </button>
            </form>
          )}

          {tab === 'staff' && (
            <form onSubmit={handleStaffRegister}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Họ và tên cán bộ *</label>
                  <input className="form-control" value={staffForm.fullName} onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Email công vụ *</label>
                  <input type="email" className="form-control" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại</label>
                  <input className="form-control" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Mã PIN công vụ (6 số) *</label>
                  <input className="form-control" maxLength={6} pattern="[0-9]{6}" placeholder="Ví dụ: 123456" value={staffForm.authorizationPin} onChange={(e) => setStaffForm({ ...staffForm, authorizationPin: e.target.value })} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Đơn vị / Phòng ban *</label>
                <input className="form-control" value={staffForm.department} onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })} required />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mật khẩu (tối thiểu 8 ký tự) *</label>
                  <input type="password" minLength={8} className="form-control" value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Nhập lại mật khẩu *</label>
                  <input type="password" minLength={8} className="form-control" value={staffForm.confirmPassword} onChange={(e) => setStaffForm({ ...staffForm, confirmPassword: e.target.value })} required />
                </div>
              </div>
              <button className="btn btn-gold" style={{ width: '100%' }} type="submit" disabled={busy}>
                {busy ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ đăng ký cán bộ'}
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgotPassword}>
              <p style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.78)', marginBottom: 12 }}>
                Nhập thông tin định danh chính và một thông tin đối chiếu đã đăng ký trong hồ sơ (Email, SĐT hoặc CCCD) để đặt lại mật khẩu mới.
              </p>
              <div className="form-group">
                <label className="form-label">Email, SĐT hoặc CCCD của tài khoản *</label>
                <input
                  className="form-control"
                  value={forgotForm.identifier}
                  onChange={(e) => setForgotForm({ ...forgotForm, identifier: e.target.value })}
                  placeholder="Ví dụ: demo.recipient@coordination.local"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Thông tin đối chiếu (SĐT, CCCD hoặc Email còn lại) *</label>
                <input
                  className="form-control"
                  value={forgotForm.verificationContact}
                  onChange={(e) => setForgotForm({ ...forgotForm, verificationContact: e.target.value })}
                  placeholder="Nhập SĐT hoặc CCCD đã lưu trong hồ sơ"
                  required
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mật khẩu mới (8+ ký tự) *</label>
                  <input
                    type="password"
                    minLength={8}
                    className="form-control"
                    value={forgotForm.newPassword}
                    onChange={(e) => setForgotForm({ ...forgotForm, newPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Xác nhận mật khẩu mới *</label>
                  <input
                    type="password"
                    minLength={8}
                    className="form-control"
                    value={forgotForm.confirmPassword}
                    onChange={(e) => setForgotForm({ ...forgotForm, confirmPassword: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button className="btn btn-gold" style={{ width: '100%' }} type="submit" disabled={busy}>
                {busy ? 'Đang đặt lại...' : 'Xác minh & Đặt lại mật khẩu'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
