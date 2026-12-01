import React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';

export default function AppLayout() {
  const { user, roles, isCoordinator, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const themeClass = pathname.startsWith('/admin')
    ? 'theme-admin'
    : pathname.startsWith('/coord')
      ? 'theme-coord'
      : 'theme-user';

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const primaryRoleLabel = isAdmin
    ? 'ADMIN (Kế thừa Coordinator & User)'
    : isCoordinator
      ? 'COORDINATOR (Kế thừa User)'
      : 'USER (Người dùng)';

  return (
    <div className="workspace-layout">
      <aside className="workspace-sidebar">
        <div className="sidebar-brand">
          <img src="/assets/logo-transparent.png" alt="CoordSystem" />
          <h2>CoordSystem</h2>
          <p>Điều phối An sinh Xã hội</p>
        </div>

        <nav className="sidebar-menu">
          <div className="sidebar-role-group role-group-user">
            <span>Phân hệ USER</span>
          </div>
          <NavLink to="/app" end className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>📊</span> Tổng quan cá nhân
          </NavLink>
          <NavLink to="/app/requests" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>📤</span> Yêu cầu hỗ trợ
          </NavLink>
          <NavLink to="/app/donations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>🎁</span> Trao tặng vật tư
          </NavLink>
          <NavLink to="/app/tracking" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>🚚</span> Vận chuyển &amp; Nhận hàng
          </NavLink>
          <NavLink to="/app/catalog" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>📦</span> Kho vật tư &amp; Dịch vụ
          </NavLink>
          <NavLink to="/app/notifications" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>🔔</span> Thông báo &amp; Phản hồi
          </NavLink>
          <NavLink to="/app/profile" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <span>👤</span> Hồ sơ &amp; Đổi mật khẩu
          </NavLink>

          {isCoordinator && (
            <>
              <div className="sidebar-role-group role-group-coord">
                <span>COORDINATOR · Kế thừa USER</span>
              </div>
              <NavLink to="/coord/dashboard" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>🧭</span> Dashboard điều phối
              </NavLink>
              <NavLink to="/coord/requests" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>📋</span> Duyệt yêu cầu hỗ trợ
              </NavLink>
              <NavLink to="/coord/donations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>🤝</span> Duyệt quyên góp
              </NavLink>
              <NavLink to="/coord/allocations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>⚖️</span> Phân bổ &amp; Vận chuyển
              </NavLink>
              <NavLink to="/coord/master-data" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>🏬</span> Kho &amp; Dữ liệu điều phối
              </NavLink>
              <NavLink to="/coord/service-registrations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>🩺</span> Duyệt ĐK dịch vụ XH
              </NavLink>
              <NavLink to="/coord/reports" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>📈</span> Báo cáo &amp; Xuất CSV
              </NavLink>
            </>
          )}

          {isAdmin && (
            <>
              <div className="sidebar-role-group role-group-admin">
                <span>ADMIN · Kế thừa COORD</span>
              </div>
              <NavLink to="/admin/accounts" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>👥</span> Tài khoản &amp; Phân quyền
              </NavLink>
              <NavLink to="/admin/staff" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>🪪</span> Duyệt hồ sơ cán bộ
              </NavLink>
              <NavLink to="/admin/services" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <span>🏛️</span> Quản trị dịch vụ xã hội
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <div className="avatar-circle">{initials(user?.fullName || user?.email)}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.fullName || user?.email}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.7)' }}>
                {roles.join(', ') || 'USER'}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className={`workspace-content ${themeClass}`}>
        <header className="workspace-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-info">{primaryRoleLabel}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('/')}>
              🏠 Cổng công khai
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
              🚪 Đăng xuất
            </button>
          </div>
        </header>

        <main className="workspace-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
