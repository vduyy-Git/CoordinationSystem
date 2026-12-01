import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { catalogApi, masterDataApi, serviceApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import AuthModal from '../components/AuthModal';
import CollectionPointsMap from '../components/CollectionPointsMap';
import CountUpNumber from '../components/CountUpNumber';
import { formatQty } from '../utils/format';

export default function PublicPortalPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isCoordinator, logout } = useAuth();
  const [modalTab, setModalTab] = useState(null);
  const [items, setItems] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [services, setServices] = useState([]);
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      catalogApi.items().catch(() => []),
      catalogApi.inventorySummary().catch(() => []),
      serviceApi.publicCatalog().catch(() => []),
      masterDataApi.collectionPoints().catch(() => []),
    ])
      .then(([itemRows, invRows, serviceRows, pointRows]) => {
        if (!mounted) return;
        setItems(Array.isArray(itemRows) ? itemRows : []);
        setInventory(Array.isArray(invRows) ? invRows : []);
        setServices(Array.isArray(serviceRows) ? serviceRows : []);
        setPoints(Array.isArray(pointRows) ? pointRows : []);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  const stockMap = new Map(inventory.map((row) => [String(row.itemId), row]));
  const totalAvailable = inventory.reduce((sum, row) => sum + Number(row.available || 0), 0);
  const workspaceRoute = isCoordinator ? '/coord/dashboard' : '/app';

  return (
    <div className="portal-shell">
      <header className="portal-header">
        <div className="portal-header-inner">
          <a href="#top" className="brand-link">
            <img src="/assets/logo-transparent.png" alt="CoordSystem" />
            <div>
              <div style={{ fontWeight: 800, color: '#F0CC55', fontSize: '1rem' }}>CoordSystem</div>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.72)' }}>
                Điều Phối Nguồn Lực An Sinh Xã Hội
              </div>
            </div>
          </a>

          <nav className="portal-nav-links">
            <a href="#catalog">Vật tư trong kho</a>
            <a href="#services">Dịch vụ xã hội</a>
            <a href="#hubs">Điểm tập kết</a>
          </nav>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {isAuthenticated ? (
              <>
                <button type="button" className="btn btn-gold btn-sm" onClick={() => navigate(workspaceRoute)}>
                  Vào hệ thống ({user?.fullName || user?.email})
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'rgba(255,255,255,0.1)', color: '#fff' }}
                  onClick={logout}
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'rgba(255,255,255,0.12)', color: '#fff' }}
                  onClick={() => setModalTab('register')}
                >
                  Đăng ký USER
                </button>
                <button type="button" className="btn btn-gold btn-sm" onClick={() => setModalTab('login')}>
                  Đăng nhập hệ thống
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="portal-hero-banner">
        <section id="top" className="portal-hero">
          <div>
            <div className="hero-badge reveal-text reveal-delay-1">
              Quận Ngũ Hành Sơn · Kết nối trực tiếp Spring Boot &amp; SQL Server
            </div>
            <h1 className="reveal-text reveal-delay-2">
              Hệ Thống Điều Phối Nguồn Lực An Sinh Xã Hội Cấp Xã / Phường
            </h1>
            <p className="reveal-text reveal-delay-3">
              Nền tảng kết nối người dân cần hỗ trợ, nhà hảo tâm trao tặng vật tư và đội ngũ điều phối — quản lý minh bạch
              từ tiếp nhận, duyệt phân bổ đến vận chuyển giao nhận tận tay.
            </p>
            <div className="hero-actions reveal-text reveal-delay-4">
              {isAuthenticated ? (
                <button type="button" className="btn btn-gold" onClick={() => navigate(workspaceRoute)}>
                  Mở bảng điều khiển làm việc →
                </button>
              ) : (
                <>
                  <button type="button" className="btn btn-gold" onClick={() => setModalTab('login')}>
                    Đăng nhập / Gửi yêu cầu hỗ trợ
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}
                    onClick={() => setModalTab('staff')}
                  >
                    Đăng ký hồ sơ Cán bộ
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="hero-card reveal-text reveal-delay-3">
            <div style={{ fontWeight: 800, color: '#F0CC55', marginBottom: 14, fontSize: '1rem' }}>
              Dữ liệu trực tiếp từ CSDL CoordinationDB
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div style={{ background: 'rgba(255,255,255,0.08)', padding: 14, borderRadius: 12 }}>
                <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>
                  <CountUpNumber value={items.length} />
                </div>
                <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.78)' }}>Danh mục vật tư</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.08)', padding: 14, borderRadius: 12 }}>
                <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#9AE6B4' }}>
                  <CountUpNumber value={totalAvailable} />
                </div>
                <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.78)' }}>Đơn vị tồn khả dụng</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.08)', padding: 14, borderRadius: 12 }}>
                <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#90CDF4' }}>
                  <CountUpNumber value={services.length} />
                </div>
                <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.78)' }}>Dịch vụ xã hội mở</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.08)', padding: 14, borderRadius: 12 }}>
                <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#F0CC55' }}>
                  <CountUpNumber value={points.length} />
                </div>
                <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.78)' }}>Điểm tập kết</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section id="catalog" className="portal-section">
        <div className="portal-panel">
          <div className="page-header" style={{ marginBottom: 16 }}>
            <div>
              <h1>Danh mục vật tư &amp; Tồn kho hiện có</h1>
              <p>Đồng bộ trực tiếp với bảng items và tồn kho thực tế từ quyên góp đã duyệt</p>
            </div>
            {!isAuthenticated && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalTab('login')}>
                Đăng nhập để yêu cầu / trao tặng
              </button>
            )}
          </div>

          {loading ? (
            <p>Đang tải danh mục vật tư...</p>
          ) : (
            <div className="grid-3">
              {items.map((item) => {
                const stock = stockMap.get(String(item.id));
                const available = Number(stock?.available || 0);
                return (
                  <div key={item.id} className="card" style={{ marginBottom: 0 }}>
                    <div className="card-body">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                        <span className="badge badge-info">{item.category?.name || 'Vật tư'}</span>
                        <span className={`badge ${available > 0 ? 'badge-success' : 'badge-warning'}`}>
                          {available > 0 ? `Còn ${formatQty(available)} ${item.unit?.symbol || ''}` : 'Chờ bổ sung'}
                        </span>
                      </div>
                      <h3 style={{ fontSize: '1rem', color: 'var(--navy-mid)', marginBottom: 6 }}>{item.name}</h3>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-light)' }}>{item.description || 'Vật tư an sinh thiết yếu'}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section id="services" className="portal-section">
        <div className="portal-panel">
          <div className="page-header" style={{ marginBottom: 16 }}>
            <div>
              <h1>Danh mục dịch vụ xã hội</h1>
              <p>Người dân có thể đăng nhập để gửi yêu cầu đăng ký sử dụng dịch vụ an sinh</p>
            </div>
          </div>
          {services.length === 0 ? (
            <p style={{ color: 'var(--text-light)' }}>Chưa có dịch vụ xã hội đang mở.</p>
          ) : (
            <div className="grid-3">
              {services.map((svc) => (
                <div key={svc.id} className="card" style={{ marginBottom: 0 }}>
                  <div className="card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="badge badge-info">{svc.serviceType}</span>
                      <span className="badge badge-success">{svc.status}</span>
                    </div>
                    <h3 style={{ fontSize: '1rem', color: 'var(--navy-mid)', marginBottom: 6 }}>{svc.name}</h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-light)', marginBottom: 8 }}>{svc.description || '—'}</p>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)' }}>
                      Khu vực: {svc.serviceArea || 'Toàn địa bàn'} · 📞 {svc.contactPhone || '—'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="hubs" className="portal-section" style={{ paddingBottom: 48 }}>
        <div className="portal-panel">
          <div className="page-header" style={{ marginBottom: 16 }}>
            <div>
              <h1>Bản đồ điểm tập kết &amp; điều phối</h1>
              <p>Địa bàn Quận Ngũ Hành Sơn, TP. Đà Nẵng (dữ liệu từ bảng collection_points)</p>
            </div>
          </div>
          <CollectionPointsMap points={points} />
        </div>
      </section>

      {modalTab && (
        <AuthModal
          initialTab={modalTab}
          onClose={() => setModalTab(null)}
          onAuthenticated={(_auth, target) => navigate(target)}
        />
      )}
    </div>
  );
}
