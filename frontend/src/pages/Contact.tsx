import { useState } from 'react';
import { Phone, MapPin, Send, CheckCircle } from 'lucide-react';
import { publicApi } from '../lib/api';
import { isNetworkError } from '../lib/http';
import { useScrollReveal } from '../hooks/useScrollReveal';

function FacebookIcon({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function InstagramIcon({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function WhatsAppIcon({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M17.6 6.32A8.86 8.86 0 0 0 12.05 4C7.4 4 3.62 7.72 3.62 12.3c0 1.48.4 2.92 1.15 4.2L3.5 20.5l4.1-1.26a8.94 8.94 0 0 0 4.44 1.13h.01c4.64 0 8.42-3.72 8.43-8.3 0-2.22-.87-4.3-2.44-5.86l-.44.11zm-5.55 12.77h-.01a7.4 7.4 0 0 1-3.78-1.03l-.27-.16-2.83.87.88-2.76-.18-.28a7.29 7.29 0 0 1-1.14-3.9c0-3.83 3.15-6.95 7.04-6.95 1.88 0 3.65.73 4.98 2.05a6.87 6.87 0 0 1 2.06 4.9c0 3.83-3.16 6.95-7.05 6.95zm3.86-5.2c-.21-.1-1.25-.62-1.44-.69-.19-.07-.34-.1-.48.1-.14.21-.55.7-.68.84-.12.14-.25.16-.46.05-.21-.1-.9-.33-1.71-1.05-.63-.56-1.06-1.26-1.18-1.47-.12-.21-.01-.33.09-.43.1-.1.21-.25.32-.38.1-.12.14-.21.21-.35.07-.14.04-.26-.02-.36-.07-.1-.48-1.16-.66-1.6-.17-.4-.35-.35-.48-.36l-.41-.01c-.14 0-.36.05-.55.26-.19.21-.72.7-.72 1.7s.74 1.98.84 2.11c.1.14 1.45 2.21 3.5 3.1.49.21.87.34 1.17.43.49.16.94.13 1.29.08.4-.06 1.25-.51 1.42-1 .18-.5.18-.92.12-1.01-.05-.09-.19-.14-.4-.24z" />
    </svg>
  );
}

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useScrollReveal();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await publicApi.sendContact(form);
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      if (isNetworkError(err)) {
        setError('Connexion impossible. Vérifiez votre connexion internet puis réessayez — votre message est toujours dans le formulaire.');
      } else if (axiosErr.response?.status === 429) {
        setError('Trop de messages envoyés. Veuillez réessayer dans quelques minutes.');
      } else {
        setError(axiosErr.response?.data?.message ?? 'Une erreur est survenue. Veuillez réessayer.');
      }
    } finally {
      setSending(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    outline: 'none',
    padding: '0.7rem 0.9rem',
    fontSize: '0.85rem',
    width: '100%',
    transition: 'border-color 0.2s ease',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase',
    color: 'var(--dim)', marginBottom: '0.5rem',
  };

  return (
    <div style={{ background: 'var(--deep)', minHeight: '100vh' }}>

      {/* ── Header ── */}
      <div style={{ padding: '9.5rem 2rem 4rem', textAlign: 'center', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto">
          <span className="eyebrow" style={{ display: 'block', textAlign: 'center' }}>Parlons-nous</span>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Contact</h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--dim)', maxWidth: '26rem', margin: '0.75rem auto 0', lineHeight: 1.7 }}>
            Notre équipe est disponible pour répondre à toutes vos questions.
          </p>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto" style={{ padding: '5rem 2rem' }}>
        <div className="grid grid-cols-1 lg:grid-cols-3" style={{ gap: '2.5rem' }}>

          {/* Info */}
          <div data-stagger style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {[
              { icon: Phone,   title: 'Téléphone', value: '+212 617 001 149', sub: 'Appelez-nous directement', href: 'tel:+212617001149' },
              { icon: WhatsAppIcon, title: 'WhatsApp', value: '+212 617 001 149', sub: 'Écrivez-nous sur WhatsApp', href: 'https://wa.me/212617001149' },
              { icon: MapPin,  title: 'Adresse',    value: 'N17, Av. Bir Anzarane, Hay Riad 1, Ben Guerir 43150, Maroc', sub: 'Venez nous rendre visite', href: 'https://maps.app.goo.gl/N3hSRSqR4rpjLiwa9' },
              { icon: InstagramIcon, title: 'Instagram', value: '@motor.elm', sub: 'Suivez notre actualité', href: 'https://instagram.com/motor.elm' },
              { icon: FacebookIcon, title: 'Facebook', value: 'Motorelm', sub: 'Rejoignez la communauté', href: 'https://facebook.com/Motorelm' },
            ].map(({ icon: Icon, title, value, sub, href }) => {
              const content = (
                <>
                  <div style={{
                    width: '2.5rem', height: '2.5rem', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'rgba(46,221,14,0.08)', border: '1px solid var(--border)',
                  }}>
                    <Icon size={16} color="var(--accent)" />
                  </div>
                  <div>
                    <p className="eyebrow" style={{ fontSize: '0.6rem', marginBottom: '0.3rem' }}>{title}</p>
                    <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)' }}>{value}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--dim)', marginTop: '0.15rem' }}>{sub}</p>
                  </div>
                </>
              );
              const style: React.CSSProperties = { padding: '1.4rem', display: 'flex', alignItems: 'flex-start', gap: '1rem' };
              return href ? (
                <a key={title} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="card" style={{ ...style, textDecoration: 'none' }}>
                  {content}
                </a>
              ) : (
                <div key={title} className="card" style={style}>{content}</div>
              );
            })}

            <div className="card" style={{ padding: '1.4rem' }}>
              <p className="eyebrow" style={{ fontSize: '0.6rem', marginBottom: '0.9rem' }}>Horaires d'ouverture</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--dim)' }}>Lundi – Dimanche</span>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text)' }}>10:00 – 13:30</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--dim)' }}>&nbsp;</span>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text)' }}>15:00 – 20:00</span>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-2" data-reveal>
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '2.5rem' }}>
              {sent ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '2.5rem 0' }}>
                  <CheckCircle size={44} color="var(--accent)" />
                  <h3 className="display-lg" style={{ fontSize: '1.5rem', color: 'var(--text)', marginTop: '1.25rem' }}>Message envoyé !</h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.6rem', maxWidth: '24rem' }}>
                    Nous avons bien reçu votre message et vous répondrons dans les plus brefs délais.
                  </p>
                  <button onClick={() => setSent(false)} className="btn-outline" style={{ marginTop: '1.75rem' }}>
                    Envoyer un autre message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <h3 className="display-lg" style={{ fontSize: '1.3rem', color: 'var(--text)', marginBottom: '0.5rem' }}>Envoyer un message</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={labelStyle}>Nom complet *</label>
                      <input
                        required
                        autoComplete="name"
                        maxLength={100}
                        style={inputStyle}
                        value={form.name}
                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                        onBlur={e => (e.target.style.borderColor = 'var(--border)')}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Email *</label>
                      <input
                        required
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        maxLength={150}
                        style={inputStyle}
                        value={form.email}
                        onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                        onBlur={e => (e.target.style.borderColor = 'var(--border)')}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={labelStyle}>Téléphone</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={20}
                        pattern="[0-9+\s\-\(\)\.]*"
                        title="Chiffres, espaces, +, -, ( ) uniquement"
                        style={inputStyle}
                        value={form.phone}
                        onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                        onBlur={e => (e.target.style.borderColor = 'var(--border)')}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Sujet *</label>
                      <input
                        required
                        maxLength={200}
                        style={inputStyle}
                        value={form.subject}
                        onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                        onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                        onBlur={e => (e.target.style.borderColor = 'var(--border)')}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Message *</label>
                    <textarea
                      required
                      rows={5}
                      minLength={10}
                      maxLength={2000}
                      placeholder="Votre message (10 caractères minimum)"
                      style={{ ...inputStyle, resize: 'vertical' }}
                      value={form.message}
                      onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                      onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                      onBlur={e => (e.target.style.borderColor = 'var(--border)')}
                    />
                  </div>

                  {error && (
                    <p style={{ fontSize: '0.8rem', color: '#f87171' }}>{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    className="btn-primary"
                    style={{ alignSelf: 'flex-start', opacity: sending ? 0.6 : 1 }}
                  >
                    {sending ? 'Envoi en cours...' : (<><Send size={14} /> Envoyer le message</>)}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Map */}
        <div data-reveal style={{ marginTop: '2.5rem', border: '1px solid var(--border)' }}>
          <iframe
            title="MOTORELM — Localisation"
            src="https://www.google.com/maps?q=MOTORELM,32.2308723,-7.9494677&z=17&output=embed"
            width="100%"
            height="380"
            style={{ border: 0, display: 'block', filter: 'grayscale(0.4) invert(0.92) contrast(0.9)' }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </div>
  );
}
