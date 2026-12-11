import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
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
  'Khác',
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.45c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.71-.06-1.39-.18-2.05H12z"
      />
      <path
        fill="#4285F4"
        d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2l-3.41 2.63C4.57 19.72 8.02 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.3 13.75A5.99 5.99 0 0 1 5.98 12c0-.61.11-1.2.32-1.75L2.89 7.62A9.97 9.97 0 0 0 2 12c0 1.61.39 3.14 1.07 4.49l3.23-2.74z"
      />
      <path
        fill="#34A853"
        d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.02 2 4.57 4.28 2.89 7.62l3.41 2.63c.8-2.41 3.05-4.2 5.7-4.2z"
      />
    </svg>
  );
}

function BackArrowIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

export default function AuthModal({ initialTab = 'login', onClose, onAuthenticated }) {
  const { login, googleLogin } = useAuth();
  const normalizedInitial = initialTab === 'register' ? 'register' : 'login';
  const [tab, setTab] = useState(normalizedInitial); // 'login' | 'register' | 'forgot'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [info, setInfo] = useState('');
  const [googleClientId, setGoogleClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimerRef = useRef(null);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register state (100% USER; Admin grants Coordinator/Moderator permissions later)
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

  // Forgot Password state
  const [forgotForm, setForgotForm] = useState({
    identifier: '',
    verificationContact: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    authApi
      .googleConfig()
      .then((cfg) => {
        if (cfg?.clientId) setGoogleClientId(cfg.clientId);
      })
      .catch(() => {});
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const handleBodyScroll = () => {
    setIsScrolling(true);
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 850);
  };

  const switchTab = (next) => {
    setTab(next);
    setError('');
    setSuccess('');
    setInfo('');
  };

  const handleGoogleAuth = () => {
    setError('');
    setSuccess('');
    setInfo('');
    if (!googleClientId) {
      setInfo(
        'Chưa cấu hình Google Client ID. Vui lòng thêm GOOGLE_CLIENT_ID vào backend/.env.local (và khởi động lại backend) để bật đăng nhập bằng Google.'
      );
      return;
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      setError('Không thể tải thư viện Google Sign-In. Vui lòng kiểm tra kết nối mạng và thử lại.');
      return;
    }
    setBusy(true);
    try {
      const client = oauth2.initTokenClient({
        client_id: googleClientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (tokenResponse?.error || !tokenResponse?.access_token) {
            setBusy(false);
            if (tokenResponse?.error !== 'popup_closed_by_user') {
              setError('Đăng nhập Google không thành công hoặc đã bị hủy.');
            }
            return;
          }
          try {
            const auth = await googleLogin({ accessToken: tokenResponse.access_token });
            if (onAuthenticated) {
              onAuthenticated(auth, hasEffectiveRole(auth, 'COORDINATOR') ? '/coord/dashboard' : '/app');
            }
            onClose();
          } catch (err) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        },
        error_callback: () => {
          setBusy(false);
          setError('Không thể mở cửa sổ đăng nhập Google. Vui lòng kiểm tra trình chặn popup.');
        },
      });
      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      setBusy(false);
      setError(err.message || 'Không thể khởi tạo đăng nhập Google.');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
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
    setInfo('');
    if (regForm.password !== regForm.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      await authApi.register({
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim(),
        phone: regForm.phone.trim(),
        citizenId: regForm.citizenId.trim(),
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

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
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
    <div className="modal-backdrop">
      <div className="modal-box auth-modal-light">
        <div className="modal-header auth-modal-header">
          <button
            type="button"
            className="auth-back-btn"
            onClick={onClose}
            aria-label="Quay về"
            title="Quay về"
          >
            <ArrowLeft size={18} strokeWidth={2} />
          </button>
          <h3 className="auth-modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <img src="/assets/logo-icon.png" alt="" style={{ height: 26, width: 'auto', display: 'block' }} />
            <span>Hệ Thống CoordSystem</span>
          </h3>
          <span className="auth-header-spacer" aria-hidden="true" />
        </div>

        <div
          className={`modal-body auth-modal-body ${isScrolling ? 'is-scrolling' : ''}`}
          onScroll={handleBodyScroll}
        >
          <div className="auth-tabs-segmented" role="tablist">
            {[
              ['login', 'Đăng nhập'],
              ['register', 'Đăng ký'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`auth-tab-btn ${tab === key ? 'active' : ''}`}
                onClick={() => switchTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}
          {info && <div className="alert alert-info">{info}</div>}

          {tab === 'login' && (
            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Email, Số điện thoại hoặc CCCD *</label>
                <input
                  className="form-control"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Nhập Email, SĐT hoặc CCCD"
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
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: 16 }}>
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => switchTab('forgot')}
                >
                  Quên mật khẩu?
                </button>
              </div>
              <button className="btn btn-gold auth-submit-btn" type="submit" disabled={busy}>
                {busy ? 'Đang đăng nhập...' : 'Đăng Nhập'}
              </button>

              <div className="auth-divider">
                <hr className="auth-hr" />
                <span>hoặc</span>
                <hr className="auth-hr" />
              </div>

              <button
                type="button"
                className="btn auth-google-btn"
                onClick={() => handleGoogleAuth('login')}
                disabled={busy}
              >
                <GoogleIcon />
                <span>Đăng nhập bằng Google</span>
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Họ và tên *</label>
                  <input
                    className="form-control"
                    value={regForm.fullName}
                    onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                    placeholder="Nguyễn Văn A"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại *</label>
                  <input
                    className="form-control"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    placeholder="09xxxxxxxx"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    className="form-control"
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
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
                    value={regForm.citizenId}
                    onChange={(e) => setRegForm({ ...regForm, citizenId: e.target.value })}
                    placeholder="12 chữ số CCCD"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phường cư trú *</label>
                  <select
                    className="form-control"
                    value={regForm.ward}
                    onChange={(e) => setRegForm({ ...regForm, ward: e.target.value })}
                    required
                  >
                    {WARDS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Nhóm đối tượng an sinh *</label>
                  <select
                    className="form-control"
                    value={regForm.beneficiaryGroup}
                    onChange={(e) => setRegForm({ ...regForm, beneficiaryGroup: e.target.value })}
                    required
                  >
                    {GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Địa chỉ cụ thể *</label>
                <input
                  className="form-control"
                  value={regForm.address}
                  onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                  placeholder="Số nhà, tên đường, tổ dân phố..."
                  required
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mật khẩu (tối thiểu 8 ký tự) *</label>
                  <input
                    type="password"
                    minLength={8}
                    className="form-control"
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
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
                    value={regForm.confirmPassword}
                    onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                    placeholder="Nhập lại mật khẩu"
                    required
                  />
                </div>
              </div>
              <button className="btn btn-gold auth-submit-btn" type="submit" disabled={busy}>
                {busy ? 'Đang đăng ký...' : 'Đăng ký'}
              </button>

              <div className="auth-divider">
                <hr className="auth-hr" />
                <span>hoặc</span>
                <hr className="auth-hr" />
              </div>

              <button
                type="button"
                className="btn auth-google-btn"
                onClick={() => handleGoogleAuth('register')}
                disabled={busy}
              >
                <GoogleIcon />
                <span>Đăng ký bằng Google</span>
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgotPassword}>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-mid)', marginBottom: 14 }}>
                Nhập thông tin định danh chính và một thông tin đối chiếu đã đăng ký trong hồ sơ (Email, SĐT hoặc CCCD) để đặt lại mật khẩu mới.
              </p>
              <div className="form-group">
                <label className="form-label">Email, SĐT hoặc CCCD của tài khoản *</label>
                <input
                  className="form-control"
                  value={forgotForm.identifier}
                  onChange={(e) => setForgotForm({ ...forgotForm, identifier: e.target.value })}
                  placeholder="Nhập Email, SĐT hoặc CCCD"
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
              <button className="btn btn-gold auth-submit-btn" type="submit" disabled={busy}>
                {busy ? 'Đang đặt lại...' : 'Xác minh & Đặt lại mật khẩu'}
              </button>
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => switchTab('login')}
                >
                  Quay lại đăng nhập
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
