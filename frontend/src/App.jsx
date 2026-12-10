import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './components/AppLayout';
import PublicPortalPage from './pages/PublicPortalPage';
import UserDashboardPage from './pages/user/UserDashboardPage';
import UserRequestsPage from './pages/user/UserRequestsPage';
import UserDonationsPage from './pages/user/UserDonationsPage';
import UserTrackingPage from './pages/user/UserTrackingPage';
import UserCatalogServicesPage from './pages/user/UserCatalogServicesPage';
import UserNotificationsPage from './pages/user/UserNotificationsPage';
import ProfilePage from './pages/user/ProfilePage';
import CoordDashboardPage from './pages/coord/CoordDashboardPage';
import CoordRequestsPage from './pages/coord/CoordRequestsPage';
import CoordDonationsPage from './pages/coord/CoordDonationsPage';
import CoordAllocationsShipmentsPage from './pages/coord/CoordAllocationsShipmentsPage';
import CoordMasterDataPage from './pages/coord/CoordMasterDataPage';
import CoordServiceRegistrationsPage from './pages/coord/CoordServiceRegistrationsPage';
import CoordReportsPage from './pages/coord/CoordReportsPage';
import AdminAccountsPage from './pages/admin/AdminAccountsPage';
import AdminStaffRegistrationsPage from './pages/admin/AdminStaffRegistrationsPage';
import AdminServicesPage from './pages/admin/AdminServicesPage';
import AdminStatisticsPage from './pages/admin/AdminStatisticsPage';

function Guard({ role, children }) {
  const { loading, isAuthenticated, hasRole } = useAuth();
  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Đang xác thực phiên đăng nhập...</div>;
  }
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (role && !hasRole(role)) return <Navigate to="/app" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicPortalPage />} />

          {/* USER workspace (inherited by COORDINATOR & ADMIN) */}
          <Route
            path="/app"
            element={
              <Guard role="USER">
                <AppLayout />
              </Guard>
            }
          >
            <Route index element={<UserDashboardPage />} />
            <Route path="requests" element={<UserRequestsPage />} />
            <Route path="donations" element={<UserDonationsPage />} />
            <Route path="tracking" element={<UserTrackingPage />} />
            <Route path="catalog" element={<UserCatalogServicesPage />} />
            <Route path="notifications" element={<UserNotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* COORDINATOR workspace (inherited by ADMIN) */}
          <Route
            path="/coord"
            element={
              <Guard role="COORDINATOR">
                <AppLayout />
              </Guard>
            }
          >
            <Route path="dashboard" element={<CoordDashboardPage />} />
            <Route path="requests" element={<CoordRequestsPage />} />
            <Route path="donations" element={<CoordDonationsPage />} />
            <Route path="allocations" element={<CoordAllocationsShipmentsPage />} />
            <Route path="master-data" element={<CoordMasterDataPage />} />
            <Route path="service-registrations" element={<CoordServiceRegistrationsPage />} />
            <Route path="reports" element={<CoordReportsPage />} />
          </Route>

          {/* ADMIN workspace */}
          <Route
            path="/admin"
            element={
              <Guard role="ADMIN">
                <AppLayout />
              </Guard>
            }
          >
            <Route path="accounts" element={<AdminAccountsPage />} />
            <Route path="staff" element={<AdminStaffRegistrationsPage />} />
            <Route path="services" element={<Navigate to="/admin/statistics" replace />} />
            <Route path="statistics" element={<AdminStatisticsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
