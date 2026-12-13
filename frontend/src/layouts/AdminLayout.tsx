import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, ShoppingBag, Package, FolderOpen, Settings, MessageSquare, ShieldCheck, Users, LogOut, ExternalLink, Menu, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Logo from '../components/Logo';
import { SyncIndicator, SyncBanner, SyncPanel } from '../components/admin/SyncStatus';
import { getState } from '../lib/offline/engine';
import InstallApp from '../components/admin/InstallApp';
import { LiveToasts, LiveSettings, CountBadge } from '../components/admin/LiveNotifications';
import { startLiveNotifications, stopLiveNotifications, useLiveNotifications } from '../lib/liveNotifications';

const adminNav: { to: string; icon: typeof LayoutDashboard; label: string; adminOnly?: boolean }[] = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Tableau de bord' },
  { to: '/admin/orders',    icon: ShoppingBag,     label: 'Commandes' },
  { to: '/admin/products',  icon: Package,         label: 'Produits' },
  { to: '/admin/categories',icon: FolderOpen,       label: 'Catégories' },
  { to: '/admin/services',  icon: Settings,         label: 'Services' },
  { to: '/admin/warranties',icon: ShieldCheck,      label: 'Garanties' },
  { to: '/admin/messages',  icon: MessageSquare,    label: 'Messages' },
  { to: '/admin/users',     icon: Users,            label: 'Comptes', adminOnly: true },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try { return localStorage.getItem('admin_sidebar_open') !== 'false'; } catch { return true; }
  });
  const [syncPanel, setSyncPanel] = useState(false);
  const { counts } = useLiveNotifications();
  const badgeFor: Record<string, number> = {
    '/admin/orders': counts.ordersPending,
    '/admin/messages': counts.unreadMessages,
  };
  const liveTotal = counts.ordersPending + counts.unreadMessages;
  const userId = user?.id;

  // Live notifications: poll for new orders / messages while the admin is open
  useEffect(() => {
    if (!userId) return;
    startLiveNotifications();
    return () => stopLiveNotifications();
  }, [userId]);

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    try { localStorage.setItem('admin_sidebar_open', String(sidebarOpen)); } catch { /* ignore */ }
  }, [sidebarOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Some changes made offline haven't reached the server yet.
      const { pending, failed } = getState();
      const count = pending + failed.length;
      const ok = confirm(
        `${count} modification(s) n'ont pas encore été envoyées au serveur.\n\n`
        + 'Si vous vous déconnectez maintenant, elles seront définitivement perdues.\n'
        + 'Conseil : annulez, attendez le retour de la connexion, puis déconnectez-vous.\n\n'
        + 'Se déconnecter quand même ?',
      );
      if (!ok) return;
      await logout(true);
    }
    navigate('/admin/login');
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--deep)' }}>
      {/* Mobile top bar */}
      <div
        className="lg:hidden flex admin-topbar"
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 60,
          alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem',
          background: 'var(--surface)', borderBottom: '1px solid var(--border)',
        }}
      >
        <Logo size="sm" />
        <div style={{ flex: 1 }} />
        <SyncIndicator onClick={() => setSyncPanel(true)} />
        <button
          onClick={() => setMenuOpen(o => !o)}
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          className="icon-btn"
          style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: '0.4rem', position: 'relative' }}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
          {!menuOpen && liveTotal > 0 && (
            <span style={{ position: 'absolute', top: '0.2rem', right: '0.2rem', width: '0.55rem', height: '0.55rem', borderRadius: '50%', background: 'var(--accent)' }} />
          )}
        </button>
      </div>

      {/* Desktop toggle (reopen when collapsed) */}
      {!sidebarOpen && (
        <button
          onClick={() => setSidebarOpen(true)}
          aria-label="Ouvrir le menu"
          className="hidden lg:flex"
          style={{
            position: 'fixed', top: '1.25rem', left: '1.25rem', zIndex: 55,
            background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)',
            cursor: 'pointer', padding: '0.55rem', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <PanelLeftOpen size={18} />
        </button>
      )}

      {/* Mobile backdrop */}
      {menuOpen && (
        <div
          className="lg:hidden"
          onClick={() => setMenuOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 45, background: 'rgba(0,0,0,0.6)' }}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`admin-sidebar admin-safe${menuOpen ? ' mobile-open' : ''}${sidebarOpen ? ' desktop-open' : ''}`}
        style={{
          width: '15.5rem', maxWidth: '80vw', position: 'fixed', top: 0, bottom: 0, left: 0, zIndex: 50,
          display: 'flex', flexDirection: 'column',
          background: 'var(--surface)', borderRight: '1px solid var(--border)',
        }}
      >
        <div style={{ padding: '1.25rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <Logo size="sm" />
            <span className="eyebrow" style={{ display: 'block', marginTop: '0.85rem', marginBottom: '0.75rem' }}>Espace Admin</span>
            <SyncIndicator onClick={() => { setMenuOpen(false); setSyncPanel(true); }} />
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Fermer le menu"
            className="hidden lg:flex"
            style={{ background: 'none', border: 'none', color: 'var(--dim)', cursor: 'pointer', padding: '0.3rem' }}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.15rem', overflowY: 'auto' }}>
          {adminNav.filter(item => !item.adminOnly || user?.role === 'admin').map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.65rem 0.85rem', fontSize: '0.83rem', textDecoration: 'none',
                transition: 'all 0.2s ease',
                color: isActive ? 'var(--accent)' : 'var(--dim)',
                background: isActive ? 'rgba(46,221,14,0.08)' : 'transparent',
                fontWeight: isActive ? 600 : 400,
                borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
              })}
            >
              <Icon size={16} />
              {label}
              <CountBadge n={badgeFor[to] ?? 0} />
            </NavLink>
          ))}
        </nav>

        <div style={{ padding: '1rem 0.75rem', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
          <InstallApp />
          <LiveSettings />
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            onClick={() => setMenuOpen(false)}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.85rem',
              fontSize: '0.83rem', textDecoration: 'none', color: 'var(--dim)', transition: 'color 0.2s ease',
            }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--text)')}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}
          >
            <ExternalLink size={16} />
            Voir le site
          </a>
          <button
            onClick={handleLogout}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.85rem',
              fontSize: '0.83rem', color: 'var(--dim)', background: 'transparent', border: 'none',
              cursor: 'pointer', transition: 'color 0.2s ease', width: '100%', textAlign: 'left',
            }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}
          >
            <LogOut size={16} />
            Déconnexion
          </button>
        </div>

        {user && (
          <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border)' }}>
            <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text)' }}>{user.name}</p>
            <p style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '0.1rem' }}>{user.email}</p>
          </div>
        )}
      </aside>

      {/* Main content */}
      <div
        className={`admin-main ${sidebarOpen ? 'lg:ml-[15.5rem]' : 'lg:ml-0'}`}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}
      >
        <main className="admin-content" style={{ flex: 1, overflowX: 'hidden' }}>
          <SyncBanner onDetails={() => setSyncPanel(true)} />
          <Outlet />
        </main>
      </div>

      {syncPanel && <SyncPanel onClose={() => setSyncPanel(false)} />}
      <LiveToasts />
    </div>
  );
}
