import { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, ShoppingCart } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import Logo from './Logo';

const navLinks = [
  { to: '/', label: 'Accueil', exact: true },
  { to: '/about', label: 'À Propos' },
  { to: '/products', label: 'Nos Produits' },
  { to: '/services', label: 'Services' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { count } = useCart();

  const cartButton = (
    <Link to="/cart" aria-label={`Panier : ${count} article(s)`} onClick={() => setMenuOpen(false)}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '2.6rem', height: '2.6rem', color: 'var(--text)', border: '1px solid var(--border)', background: 'rgba(5,6,5,0.6)' }}>
      <ShoppingCart size={18} />
      {count > 0 && (
        <span style={{ position: 'absolute', top: '-0.45rem', right: '-0.45rem', minWidth: '1.25rem', height: '1.25rem', padding: '0 0.3rem', borderRadius: '999px', background: 'var(--accent)', color: 'var(--deep)', fontSize: '0.68rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const headerStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0, left: 0, right: 0,
    zIndex: 50,
    transition: 'background 0.35s ease, border-color 0.35s ease, backdrop-filter 0.35s ease',
    background: scrolled ? 'rgba(5,6,5,0.94)' : 'transparent',
    backdropFilter: scrolled ? 'blur(18px)' : 'none',
    borderBottom: `1px solid ${scrolled ? 'var(--border)' : 'transparent'}`,
    animation: 'navDrop 0.6s cubic-bezier(0.25,0.1,0.25,1) both',
  };

  return (
    <header style={headerStyle}>
      <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '4.5rem' }}>

          <Logo size="sm" />

          {/* Desktop nav */}
          <nav className="hidden lg:flex" aria-label="Navigation principale">
            <div style={{ display: 'flex', alignItems: 'center', gap: '2.5rem' }}>
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.exact}
                  style={({ isActive }) => ({
                    fontFamily: 'Impact, Arial Black, sans-serif',
                    fontSize: '0.65rem',
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                    color: isActive ? 'var(--accent)' : 'rgba(237,242,237,0.55)',
                    transition: 'color 0.2s ease',
                    position: 'relative',
                    paddingBottom: '2px',
                  })}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    if (!el.classList.contains('active')) el.style.color = 'var(--text)';
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    if (!el.classList.contains('active')) el.style.color = 'rgba(237,242,237,0.55)';
                  }}
                >
                  {link.label}
                </NavLink>
              ))}
            </div>
          </nav>

          <div className="hidden lg:flex" style={{ alignItems: 'center', gap: '1rem' }}>
            {cartButton}
            <Link to="/contact" className="btn-primary" style={{ fontSize: '0.65rem', padding: '0.65rem 1.5rem' }}>
              Contactez-nous
            </Link>
          </div>

          {/* Mobile: cart + menu toggle */}
          <div className="lg:hidden flex" style={{ alignItems: 'center', gap: '0.5rem' }}>
          {cartButton}
          <button
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text)', padding: '0.5rem',
              alignItems: 'center', justifyContent: 'center',
            }}
            className="lg:hidden flex"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          style={{
            background: 'rgba(5,6,5,0.98)',
            borderTop: '1px solid var(--border)',
          }}
          className="lg:hidden"
        >
          <nav style={{ display: 'flex', flexDirection: 'column', padding: '1.5rem 2rem', gap: '0' }}>
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.exact}
                onClick={() => setMenuOpen(false)}
                style={({ isActive }) => ({
                  fontFamily: 'Impact, Arial Black, sans-serif',
                  fontSize: '0.7rem',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                  color: isActive ? 'var(--accent)' : 'rgba(237,242,237,0.6)',
                  padding: '0.9rem 0',
                  borderBottom: '1px solid var(--border)',
                  transition: 'color 0.2s ease',
                })}
              >
                {link.label}
              </NavLink>
            ))}
            <Link
              to="/contact"
              onClick={() => setMenuOpen(false)}
              className="btn-primary"
              style={{ marginTop: '1.25rem', justifyContent: 'center', fontSize: '0.65rem' }}
            >
              Contactez-nous
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
