import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  HeartHandshake,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Warehouse,
} from 'lucide-react';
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
  const [activeCategory, setActiveCategory] = useState('ALL');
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
  const maxAvailable = Math.max(1, ...inventory.map((row) => Number(row.available || 0)));
  const workspaceRoute = isCoordinator ? '/coord/dashboard' : '/app';

  const categoryNames = useMemo(() => {
    const unique = new Set();
    items.forEach((item) => {
      if (item.category?.name) unique.add(item.category.name);
    });
    return Array.from(unique);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'ALL') return items;
    return items.filter((item) => item.category?.name === activeCategory);
  }, [items, activeCategory]);

  return (
    <div className="portal-shell">
      <header className="portal-header">
        <div className="portal-header-inner">
          <a href="#top" className="brand-link" aria-label="CoordSystem">
            <img
              src="/assets/logo-transparent.png"
              alt="CoordSystem"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/assets/logo-icon.png';
              }}
            />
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
                  <ArrowRight size={15} strokeWidth={1.9} />
                </button>
                <button type="button" className="btn btn-on-dark btn-sm" onClick={logout}>
                  <LogOut size={15} strokeWidth={1.75} />
                  Đăng xuất
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-gold btn-sm" onClick={() => setModalTab('login')}>
                Đăng nhập
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="portal-hero-banner">
        <section id="top" className="portal-hero">
          <div>
            <div className="hero-badge reveal-text reveal-delay-1">
              <MapPin size={14} strokeWidth={2} />
              <span>Quận Ngũ Hành Sơn</span>
            </div>
            <h1 className="reveal-text reveal-delay-2">
              Hệ Thống Điều Phối Nguồn Lực{' '}
              <span className="hero-highlight">An Sinh Xã Hội</span>{' '}
              Cấp Xã / Phường
            </h1>
            <p className="reveal-text reveal-delay-3">
              Nền tảng kết nối người dân cần hỗ trợ, nhà hảo tâm trao tặng vật tư và đội ngũ điều phối — quản lý minh bạch
              từ tiếp nhận, duyệt phân bổ đến vận chuyển giao nhận tận tay.
            </p>
            <div className="hero-actions reveal-text reveal-delay-4">
              {isAuthenticated ? (
                <button type="button" className="btn btn-gold hero-cta-btn" onClick={() => navigate(workspaceRoute)}>
                  <span>Mở bảng điều khiển làm việc</span>
                  <ArrowRight size={17} strokeWidth={2} />
                </button>
              ) : (
                <button type="button" className="btn btn-gold hero-cta-btn" onClick={() => setModalTab('login')}>
                  <span>Đăng nhập / Gửi yêu cầu hỗ trợ</span>
                  <ArrowRight size={17} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>

          <div className="hero-card reveal-text reveal-delay-3">
            <div className="hero-card-title">
              <span>Thống kê trực tiếp</span>
              <span className="hero-live-dot">Đồng bộ</span>
            </div>
            <div className="hero-bento-asymmetric">
              <div className="hero-bento-anchor">
                <div>
                  <div className="hero-bento-value">
                    <CountUpNumber value={totalAvailable} />
                  </div>
                  <div className="hero-bento-label">Đơn vị vật tư tồn khả dụng trong kho</div>
                </div>
                <div className="hero-bento-anchor-icon">
                  <Warehouse size={24} strokeWidth={1.75} />
                </div>
              </div>

              <div className="hero-bento-subrow">
                <div className="hero-bento-item">
                  <div className="hero-bento-icon">
                    <Package size={18} strokeWidth={1.75} />
                  </div>
                  <div className="hero-bento-value">
                    <CountUpNumber value={items.length} />
                  </div>
                  <div className="hero-bento-label">Danh mục vật tư</div>
                </div>

                <div className="hero-bento-item">
                  <div className="hero-bento-icon warm">
                    <HeartHandshake size={18} strokeWidth={1.75} />
                  </div>
                  <div className="hero-bento-value">
                    <CountUpNumber value={services.length} />
                  </div>
                  <div className="hero-bento-label">Dịch vụ xã hội</div>
                </div>

                <div className="hero-bento-item">
                  <div className="hero-bento-icon info">
                    <MapPin size={18} strokeWidth={1.75} />
                  </div>
                  <div className="hero-bento-value">
                    <CountUpNumber value={points.length} />
                  </div>
                  <div className="hero-bento-label">Điểm tập kết</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section id="catalog" className="portal-section">
        <div className="portal-panel">
          <div className="page-header" style={{ marginBottom: 18 }}>
            <div>
              <h1>Danh mục vật tư &amp; Tồn kho hiện có</h1>
              <p>Đồng bộ trực tiếp với tồn kho thực tế từ các nguồn quyên góp đã được kiểm duyệt</p>
            </div>
            {!isAuthenticated && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalTab('login')}>
                Đăng nhập để yêu cầu / trao tặng
              </button>
            )}
          </div>

          {categoryNames.length > 1 && (
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill ${activeCategory === 'ALL' ? 'active' : ''}`}
                onClick={() => setActiveCategory('ALL')}
              >
                Tất cả ({items.length})
              </button>
              {categoryNames.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-pill ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <p style={{ color: 'var(--text-light)' }}>Đang tải danh mục vật tư...</p>
          ) : (
            <div className="grid-3">
              {filteredItems.map((item) => {
                const stock = stockMap.get(String(item.id));
                const available = Number(stock?.available || 0);
                const stockPct = available > 0 ? Math.max(12, Math.min(100, Math.round((available / maxAvailable) * 100))) : 0;
                const stockBadgeClass = available <= 0 ? 'badge-danger' : available <= 10 ? 'badge-warning' : 'badge-success';
                const stockBadgeText =
                  available <= 0
                    ? 'Hết'
                    : available <= 10
                      ? `Sắp hết (${formatQty(available)} ${item.unit?.symbol || ''})`
                      : `Còn (${formatQty(available)} ${item.unit?.symbol || ''})`;
                return (
                  <div key={item.id} className="portal-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="badge badge-navy">{item.category?.name || 'Vật tư'}</span>
                      <span className={`badge ${stockBadgeClass}`}>
                        {stockBadgeText}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-dark)', marginTop: 2 }}>
                      {item.name}
                    </h3>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-light)', flex: 1 }}>
                      {item.description || 'Vật tư an sinh thiết yếu'}
                    </p>
                    <div className="stock-bar-track">
                      <div
                        className={`stock-bar-fill ${available <= 10 ? 'empty' : ''}`}
                        style={{ width: `${available > 0 ? stockPct : 0}%` }}
                      />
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
          <div className="page-header" style={{ marginBottom: 20 }}>
            <div>
              <h1>Danh mục dịch vụ xã hội</h1>
              <p>Người dân có thể đăng nhập để gửi yêu cầu đăng ký sử dụng các dịch vụ an sinh</p>
            </div>
          </div>
          {services.length === 0 ? (
            <p style={{ color: 'var(--text-light)' }}>Chưa có dịch vụ xã hội đang mở.</p>
          ) : (
            <div className="grid-3">
              {services.map((svc) => (
                <div key={svc.id} className="portal-item-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-info">{svc.serviceType}</span>
                    <span className="badge badge-success">{svc.status}</span>
                  </div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-dark)', marginTop: 2 }}>
                    {svc.name}
                  </h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-light)' }}>{svc.description || '—'}</p>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 12,
                      marginTop: 'auto',
                      paddingTop: 10,
                      borderTop: '1px solid var(--bg-subtle)',
                      fontSize: '0.8rem',
                      color: 'var(--text-mid)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={14} strokeWidth={1.75} style={{ color: 'var(--primary)' }} />
                      {svc.serviceArea || 'Toàn địa bàn'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Phone size={14} strokeWidth={1.75} style={{ color: 'var(--accent)' }} />
                      {svc.contactPhone || '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="hubs" className="portal-section" style={{ marginBottom: 72 }}>
        <div className="portal-panel">
          <div className="page-header" style={{ marginBottom: 20 }}>
            <div>
              <h1>Bản đồ điểm tập kết &amp; điều phối</h1>
              <p>Địa bàn Quận Ngũ Hành Sơn, TP. Đà Nẵng</p>
            </div>
          </div>
          <CollectionPointsMap points={points} />
        </div>
      </section>

      <footer className="portal-footer">
        <div className="portal-footer-inner">
          <div className="portal-footer-col">
            <a href="#top" className="brand-link" aria-label="CoordSystem">
              <img src="/assets/logo-transparent.png" alt="CoordSystem" />
            </a>
            <p className="portal-footer-desc">
              Hệ thống điều phối nguồn lực an sinh xã hội cấp xã / phường — kết nối minh bạch giữa người dân, nhà hảo tâm và đội ngũ điều phối.
            </p>
          </div>

          <div className="portal-footer-col">
            <h4>Điều hướng nhanh</h4>
            <ul className="portal-footer-links">
              <li><a href="#top">Trang chủ</a></li>
              <li><a href="#catalog">Vật tư trong kho</a></li>
              <li><a href="#services">Dịch vụ xã hội</a></li>
              <li><a href="#hubs">Điểm tập kết</a></li>
            </ul>
          </div>

          <div className="portal-footer-col">
            <h4>Thông tin liên hệ</h4>
            <ul className="portal-footer-contact">
              <li>
                <MapPin size={15} strokeWidth={1.75} />
                <span>Quận Ngũ Hành Sơn, TP. Đà Nẵng</span>
              </li>
              <li>
                <Phone size={15} strokeWidth={1.75} />
                <span>Đường dây nóng: 0236 3969 115</span>
              </li>
              <li>
                <Mail size={15} strokeWidth={1.75} />
                <span>lienhe@coordsystem.vn</span>
              </li>
              <li>
                <Clock size={15} strokeWidth={1.75} />
                <span>Trực điều phối: 07:30 – 17:30 (Thứ 2 – Thứ 7)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="portal-footer-bottom">
          <span>© {new Date().getFullYear()} CoordSystem — Hệ Thống Điều Phối Nguồn Lực An Sinh Xã Hội.</span>
          <span>Quận Ngũ Hành Sơn, TP. Đà Nẵng</span>
        </div>
      </footer>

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
