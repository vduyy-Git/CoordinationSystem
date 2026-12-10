import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Gift,
  HandHeart,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Scale,
  Send,
  Stethoscope,
  Truck,
  User,
  Users,
  Warehouse,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';

const ROUTE_META = {
  '/app': {
    title: 'Tổng quan cá nhân',
    subtitle: 'Yêu cầu hỗ trợ, trao tặng vật tư, vận chuyển & thông báo của bạn',
    icon: LayoutDashboard,
  },
  '/app/requests': {
    title: 'Yêu cầu hỗ trợ của tôi',
    subtitle: 'Tạo yêu cầu hỗ trợ kèm danh sách vật tư, minh chứng và theo dõi xử lý',
    icon: Send,
  },
  '/app/donations': {
    title: 'Trao tặng vật tư (Quyên góp)',
    subtitle: 'Đóng góp lương thực, nhu yếu phẩm và thiết bị an sinh cho cộng đồng',
    icon: Gift,
  },
  '/app/catalog': {
    title: 'Kho vật tư & Dịch vụ xã hội',
    subtitle: 'Xem danh mục vật tư hiện có trong kho và đăng ký các dịch vụ an sinh xã hội',
    icon: Package,
  },
  '/app/notifications': {
    title: 'Thông báo & Phản hồi',
    subtitle: 'Cập nhật kết quả xử lý yêu cầu hỗ trợ, quyên góp và hạn nhận vật tư tại kho',
    icon: Bell,
  },
  '/app/profile': {
    title: 'Hồ sơ cá nhân',
    subtitle: 'Quản lý thông tin tài khoản, CCCD và địa chỉ cư trú',
    icon: User,
  },
  '/coord/dashboard': {
    title: 'Dashboard điều phối',
    subtitle: 'Theo dõi tổng thể yêu cầu, quyên góp, chờ nhận tại kho và tồn kho',
    icon: Compass,
  },
  '/coord/requests': {
    title: 'Duyệt yêu cầu hỗ trợ',
    subtitle: 'Xem xét, phê duyệt toàn phần/một phần hoặc từ chối yêu cầu từ người dân',
    icon: ClipboardCheck,
  },
  '/coord/donations': {
    title: 'Duyệt quyên góp',
    subtitle: 'Kiểm duyệt phiếu trao tặng vật tư và xác nhận nhập kho điều phối',
    icon: HandHeart,
  },
  '/coord/allocations': {
    title: 'Chờ nhận & Bàn giao tại kho',
    subtitle: 'Theo dõi đơn chờ nhận trong 24h và xác nhận người dân đã đến điểm tập kết nhận',
    icon: Scale,
  },
  '/coord/master-data': {
    title: 'Kho & Dữ liệu điều phối',
    subtitle: 'Quản lý tồn kho, danh mục vật tư và điểm tập kết',
    icon: Warehouse,
  },
  '/coord/service-registrations': {
    title: 'Thêm dịch vụ & Thiết bị',
    subtitle: 'Tự thêm và quản lý dịch vụ xã hội, thiết bị hỗ trợ theo nhu cầu người dân',
    icon: Stethoscope,
  },
  '/coord/reports': {
    title: 'Báo cáo & Xuất CSV',
    subtitle: 'Tổng hợp số liệu điều phối và xuất báo cáo định dạng CSV',
    icon: BarChart3,
  },
  '/admin/statistics': {
    title: 'Thống kê toàn hệ thống',
    subtitle: 'Tổng hợp bao quát tài khoản, yêu cầu, quyên góp, kho vận và dịch vụ toàn hệ thống',
    icon: BarChart3,
  },
  '/admin/accounts': {
    title: 'Tài khoản & Phân quyền',
    subtitle: 'Quản lý người dùng, thông tin hộ thụ hưởng, khóa/mở khóa và gán vai trò',
    icon: Users,
  },
  '/admin/staff': {
    title: 'Duyệt hồ sơ cán bộ',
    subtitle: 'Xem xét hồ sơ cán bộ điều phối và phê duyệt quyền truy cập',
    icon: BadgeCheck,
  },
  '/admin/services': {
    title: 'Quản trị dịch vụ xã hội',
    subtitle: 'Tạo mới, chỉnh sửa và quản lý danh mục dịch vụ an sinh xã hội',
    icon: Building2,
  },
};

export default function AppLayout() {
  const { user, roles, isCoordinator, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const footerRef = useRef(null);

  const pageMeta =
    pathname === '/app/profile' && new URLSearchParams(search).get('tab') === 'password'
      ? {
          title: 'Đổi mật khẩu',
          subtitle: 'Cập nhật mật khẩu mới để bảo mật tài khoản của bạn',
          icon: Lock,
        }
      : ROUTE_META[pathname] || { title: 'CoordSystem', subtitle: '', icon: LayoutDashboard };
  const PageIcon = pageMeta.icon || LayoutDashboard;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (footerRef.current && !footerRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
    ? 'ADMIN · Quản trị hệ thống'
    : isCoordinator
      ? 'COORDINATOR · Điều phối viên'
      : null;

  return (
    <div className="workspace-layout">
      <aside className="workspace-sidebar">
        <div className="sidebar-brand">
          <img
            src="/assets/logo-dark-text.png"
            alt="CoordSystem"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/assets/logo-icon.png';
            }}
          />
        </div>

        <nav className="sidebar-menu">
          {isAdmin && (
            <>
              <div className="sidebar-role-group" style={{ marginTop: 4 }}>
                <span>Quản trị</span>
              </div>
              <NavLink to="/admin/statistics" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <BarChart3 size={18} strokeWidth={1.75} />
                <span>Thống kê hệ thống</span>
              </NavLink>
              <NavLink to="/admin/accounts" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <Users size={18} strokeWidth={1.75} />
                <span>Tài khoản &amp; Phân quyền</span>
              </NavLink>
            </>
          )}

          {isCoordinator && (
            <>
              <div className="sidebar-role-group" style={!isAdmin ? { marginTop: 4 } : undefined}>
                <span>Điều phối</span>
              </div>
              <NavLink to="/coord/dashboard" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <Compass size={18} strokeWidth={1.75} />
                <span>Dashboard điều phối</span>
              </NavLink>
              <NavLink to="/coord/requests" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <ClipboardCheck size={18} strokeWidth={1.75} />
                <span>Duyệt yêu cầu hỗ trợ</span>
              </NavLink>
              <NavLink to="/coord/donations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <HandHeart size={18} strokeWidth={1.75} />
                <span>Duyệt quyên góp</span>
              </NavLink>
              <NavLink to="/coord/allocations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <Scale size={18} strokeWidth={1.75} />
                <span>Chờ nhận &amp; Bàn giao</span>
              </NavLink>
              <NavLink to="/coord/master-data" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <Warehouse size={18} strokeWidth={1.75} />
                <span>Kho &amp; Dữ liệu điều phối</span>
              </NavLink>
              <NavLink to="/coord/service-registrations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <Stethoscope size={18} strokeWidth={1.75} />
                <span>Thêm dịch vụ &amp; thiết bị</span>
              </NavLink>
              <NavLink to="/coord/reports" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
                <BarChart3 size={18} strokeWidth={1.75} />
                <span>Báo cáo &amp; Xuất CSV</span>
              </NavLink>
            </>
          )}

          {(isAdmin || isCoordinator) && (
            <div className="sidebar-role-group">
              <span>Người dùng</span>
            </div>
          )}
          <NavLink to="/app" end className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={18} strokeWidth={1.75} />
            <span>Tổng quan cá nhân</span>
          </NavLink>
          <NavLink to="/app/requests" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <Send size={18} strokeWidth={1.75} />
            <span>Yêu cầu hỗ trợ</span>
          </NavLink>
          <NavLink to="/app/donations" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <Gift size={18} strokeWidth={1.75} />
            <span>Trao tặng vật tư</span>
          </NavLink>
          <NavLink to="/app/catalog" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <Package size={18} strokeWidth={1.75} />
            <span>Kho vật tư &amp; Dịch vụ</span>
          </NavLink>
          <NavLink to="/app/notifications" className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <Bell size={18} strokeWidth={1.75} />
            <span>Thông báo &amp; Phản hồi</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer" ref={footerRef}>
          {userMenuOpen && (
            <div className="sidebar-user-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="sidebar-user-menu-item"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/app/profile?tab=profile');
                }}
              >
                <User size={16} strokeWidth={1.75} />
                <span>Xem hồ sơ</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="sidebar-user-menu-item"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/app/profile?tab=password');
                }}
              >
                <Lock size={16} strokeWidth={1.75} />
                <span>Đổi mật khẩu</span>
              </button>
              <div className="sidebar-user-menu-divider" />
              <button
                type="button"
                role="menuitem"
                className="sidebar-user-menu-item danger"
                onClick={() => {
                  setUserMenuOpen(false);
                  handleLogout();
                }}
              >
                <LogOut size={16} strokeWidth={1.75} />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
          <button
            type="button"
            className={`sidebar-user-card sidebar-user-trigger ${userMenuOpen ? 'open' : ''}`}
            onClick={() => setUserMenuOpen((prev) => !prev)}
            aria-expanded={userMenuOpen}
          >
            <div className="avatar-circle">{initials(user?.fullName || user?.email)}</div>
            <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
              <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--text-dark)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.fullName || user?.email}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-light)' }}>
                {roles.join(', ') || 'USER'}
              </div>
            </div>
            <span className="sidebar-user-caret" aria-hidden="true">
              {userMenuOpen ? <ChevronDown size={16} strokeWidth={1.75} /> : <ChevronUp size={16} strokeWidth={1.75} />}
            </span>
          </button>
        </div>
      </aside>

      <div className={`workspace-content ${themeClass}`}>
        <header className="workspace-topbar">
          <div className="topbar-title-group">
            <span className="topbar-icon-box" aria-hidden="true">
              <PageIcon size={18} strokeWidth={1.85} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h1 className="topbar-page-title">{pageMeta.title}</h1>
                {primaryRoleLabel && <span className="badge badge-info">{primaryRoleLabel}</span>}
              </div>
              {pageMeta.subtitle && <p className="topbar-page-subtitle">{pageMeta.subtitle}</p>}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('/')}>
              <Home size={15} strokeWidth={1.75} />
              <span>Cổng công khai</span>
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
