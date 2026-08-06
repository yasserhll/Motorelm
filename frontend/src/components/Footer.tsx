import { Link } from 'react-router-dom';
import { Phone, MapPin, Mail } from 'lucide-react';
import Logo from './Logo';

const navLinks = [
  { to: '/', label: 'Accueil' },
  { to: '/about', label: 'À Propos' },
  { to: '/products', label: 'Nos Produits' },
  { to: '/services', label: 'Services' },
  { to: '/contact', label: 'Contact' },
];

const socialLinks = [
  {
    label: 'Facebook',
    href: 'https://facebook.com/Motorelm',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>,
  },
  {
    label: 'Instagram',
    href: 'https://instagram.com/motor.elm',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>,
  },
];

export default function Footer() {
  return (
    <footer style={{ background: 'var(--surface)', borderTop: '1px solid var(--border)' }}>
      <div className="max-w-[1600px] mx-auto" style={{ padding: '4.5rem 2rem 2.5rem' }}>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]" style={{ gap: '2.5rem' }}>

          {/* Brand */}
          <div>
            <div style={{ marginBottom: '1.25rem' }}>
              <Logo />
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--dim)', lineHeight: 1.75, maxWidth: '22rem', marginBottom: '1.75rem' }}>
              Votre destination premium pour les motos électriques, classiques, trottinettes et équipements de qualité au Maroc.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {socialLinks.map(({ label, href, icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  style={{
                    width: '2.25rem', height: '2.25rem',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px solid var(--border)',
                    color: 'var(--muted)',
                    transition: 'border-color 0.25s ease, color 0.25s ease',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.borderColor = 'var(--accent)';
                    el.style.color = 'var(--accent)';
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.borderColor = 'var(--border)';
                    el.style.color = 'var(--muted)';
                  }}
                >
                  {icon}
                </a>
              ))}
            </div>
          </div>

          {/* Navigation */}
          <div>
            <p style={{
              fontFamily: 'Impact, Arial Black, sans-serif',
              fontSize: '0.6rem', letterSpacing: '0.2em', textTransform: 'uppercase',
              color: 'var(--accent)', marginBottom: '1.25rem',
            }}>
              Navigation
            </p>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', listStyle: 'none' }}>
              {navLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    style={{ fontSize: '0.85rem', color: 'var(--dim)', textDecoration: 'none', transition: 'color 0.2s ease' }}
                    onMouseEnter={e => ((e.target as HTMLElement).style.color = 'var(--text)')}
                    onMouseLeave={e => ((e.target as HTMLElement).style.color = 'var(--dim)')}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <p style={{
              fontFamily: 'Impact, Arial Black, sans-serif',
              fontSize: '0.6rem', letterSpacing: '0.2em', textTransform: 'uppercase',
              color: 'var(--accent)', marginBottom: '1.25rem',
            }}>
              Contact
            </p>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', listStyle: 'none' }}>
              {[
                { icon: <Phone size={13} />, text: '+212 617 001 149' },
                { icon: <MapPin size={13} />, text: 'N17, Av. Bir Anzarane, Hay Riad 1, Ben Guerir 43150' },
                { icon: <Mail size={13} />, text: 'contact@motorelm.ma' },
              ].map(({ icon, text }) => (
                <li key={text} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--accent)', marginTop: '0.1rem', flexShrink: 0 }}>{icon}</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--dim)' }}>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div style={{
          marginTop: '3.5rem',
          paddingTop: '1.5rem',
          borderTop: '1px solid var(--border)',
        }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
            © {new Date().getFullYear()} MOTORELM. Tous droits réservés.
          </p>
        </div>
      </div>
    </footer>
  );
}
