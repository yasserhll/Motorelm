import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, ArrowRight, ChevronRight, Shield, Wrench, ShoppingBag, Star } from 'lucide-react';
import { publicApi } from '../lib/api';
import type { Product, Category, Service } from '../types';
import storeImg from '../assets/store-1536.webp';
import storeImgSmall from '../assets/store-800.webp';
import { useScrollReveal } from '../hooks/useScrollReveal';

/* ─── Static data ─────────────────────────────────── */
const CATEGORY_LABELS: Record<string, string> = {
  electric_motor: 'Moto Électrique',
  regular_motor: 'Moto Classique',
  electric_scooter: 'Trottinette Électrique',
  accessory: 'Accessoire',
  spare_part: 'Pièce Détachée',
};

// Each category gets a distinct dark gradient fill
const CATEGORY_GRADIENTS = [
  'linear-gradient(145deg, #0d2212 0%, #071209 100%)',
  'linear-gradient(145deg, #1a1408 0%, #0c0b05 100%)',
  'linear-gradient(145deg, #080e1a 0%, #05080e 100%)',
  'linear-gradient(145deg, #150d0a 0%, #0a0806 100%)',
  'linear-gradient(145deg, #0c100c 0%, #070907 100%)',
];

const SERVICE_ICONS: Record<string, React.ElementType> = {
  ShoppingCart: ShoppingBag,
  Wrench: Wrench,
  Shield: Shield,
  HeadphonesIcon: Star,
  Settings: Star,
  Truck: ArrowRight,
};

function formatPrice(price: number) {
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    maximumFractionDigits: 0,
  }).format(price);
}

/* ─── Component ───────────────────────────────────── */
export default function Home() {
  const [featured, setFeatured]     = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices]     = useState<Service[]>([]);

  useScrollReveal();

  useEffect(() => {
    publicApi.getFeaturedProducts().then(r => setFeatured(r.data)).catch(() => {});
    publicApi.getCategories().then(r => setCategories(r.data)).catch(() => {});
    publicApi.getServices().then(r => setServices(r.data)).catch(() => {});
  }, []);

  return (
    <div style={{ background: 'var(--deep)' }}>

      {/* ════════════════════════════════════════════════
          HERO — Split layout: black text panel + image panel
          ════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden" style={{ background: '#050505', minHeight: '100svh' }}>

        {/* Decorative glow shapes */}
        <div style={{
          position: 'absolute', top: '-12%', left: '-10%', width: '34rem', height: '34rem',
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(50,255,90,0.18) 0%, transparent 68%)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: '-18%', left: '18%', width: '28rem', height: '28rem',
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(50,255,90,0.10) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        {/* Geometric accents */}
        <div style={{
          position: 'absolute', top: '14%', left: '6%', width: '1px', height: '20%',
          background: 'linear-gradient(to bottom, transparent, rgba(50,255,90,0.4), transparent)',
          pointerEvents: 'none',
        }} className="hidden lg:block" />
        <div style={{
          position: 'absolute', bottom: '16%', left: '3%', width: '54px', height: '54px',
          border: '1px solid rgba(50,255,90,0.16)', transform: 'rotate(45deg)',
          pointerEvents: 'none',
        }} className="hidden lg:block" />

        <div
          className="max-w-[1600px] mx-auto grid grid-cols-1 lg:grid-cols-[45%_55%]"
          style={{ minHeight: '100svh', alignItems: 'center', columnGap: '2.5rem', padding: '7.5rem 2rem 4rem' }}
        >

          {/* ── LEFT — text panel ── */}
          <div style={{ position: 'relative', zIndex: 2 }}>
            <p className="eyebrow h-e1" style={{ marginBottom: '1rem' }}>
              Maroc · Motos Électriques &amp; Classiques
            </p>

            <h1 className="display-xl h-e2" style={{ color: '#fff', marginBottom: '1.3rem' }}>
              JOIN THE<br />
              <span style={{ color: '#32FF5A' }}>BIKERS REALM</span>
            </h1>

            <p className="h-e3" style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.55)', maxWidth: '26rem', lineHeight: 1.75, marginBottom: '2.5rem' }}>
              Votre destination premium pour les motos électriques, classiques, trottinettes et équipements de qualité au Maroc.
            </p>

            <div className="h-e4" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', marginBottom: '3rem' }}>
              <Link to="/products" className="btn-primary">
                Découvrir nos produits <ChevronRight size={14} />
              </Link>
              <Link to="/contact" className="btn-outline">
                Nous contacter
              </Link>
            </div>

            {/* Service highlights */}
            <div className="h-e5 grid grid-cols-3" style={{
              gap: '0.75rem', columnGap: '1rem',
              paddingTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.08)',
            }}>
              {[
                { icon: Zap,    label: 'Performance' },
                { icon: Shield, label: 'Sécurité' },
                { icon: Wrench, label: 'Après-vente' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <Icon size={18} color="#32FF5A" />
                  <span style={{ fontSize: '0.66rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)' }}>
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* ── RIGHT — image panel ── */}
          <div className="h-e2" style={{ position: 'relative', marginTop: '3.5rem' }}>
            <div
              className="hero-image-wrap w-full lg:w-[calc(100%+3rem)]"
              style={{
                position: 'relative',
                aspectRatio: '1535 / 1024',
                maxHeight: '72vh',
                borderRadius: '28px', overflow: 'hidden',
                boxShadow: '0 40px 100px rgba(0,0,0,0.65), 0 0 0 1px rgba(50,255,90,0.12)',
              }}
            >
              <img
                src={storeImg}
                srcSet={`${storeImgSmall} 800w, ${storeImg} 1536w`}
                sizes="(max-width: 1023px) 100vw, 50vw"
                fetchPriority="high"
                decoding="async"
                alt="Showroom MOTORELM"
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
              />
              {/* Left-edge gradient — blends the image into the text panel */}
              <div style={{
                position: 'absolute', inset: 0,
                background: 'linear-gradient(to right, #050505 0%, rgba(5,5,5,0.5) 16%, transparent 40%)',
              }} />
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════
          BRAND STRIP — 3 pillars
          ════════════════════════════════════════════════ */}
      <div style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
        <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>
          <div className="grid grid-cols-1 sm:grid-cols-3">
            {[
              { icon: Zap,    title: 'Performance',   sub: 'Motos électriques & classiques de haute qualité' },
              { icon: Shield, title: 'Sécurité',       sub: 'Équipements certifiés et homologués' },
              { icon: Wrench, title: 'Après-vente',    sub: 'Entretien, réparation et suivi technique' },
            ].map(({ icon: Icon, title, sub }, i) => (
              <div
                key={title}
                className={i < 2 ? 'border-b sm:border-b-0 sm:border-r' : ''}
                style={{
                  display: 'flex', alignItems: 'center', gap: '1.1rem',
                  padding: '1.5rem 2rem',
                  borderColor: 'var(--border)',
                }}
              >
                <Icon size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <div>
                  <p style={{ fontFamily: 'Impact, Arial Black, sans-serif', fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text)', marginBottom: '0.2rem' }}>
                    {title}
                  </p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--dim)', lineHeight: 1.4 }}>{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════
          CATEGORIES — Editorial tall cards
          ════════════════════════════════════════════════ */}
      {categories.length > 0 && (
        <section style={{ padding: '7rem 0', background: 'var(--deep)' }}>
          <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>

            <div data-reveal style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '3rem' }}>
              <div>
                <span className="eyebrow">Nos univers</span>
                <h2 className="display-lg" style={{ color: 'var(--text)' }}>Explorez nos catégories</h2>
              </div>
              <Link
                to="/products"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--dim)', textDecoration: 'none', transition: 'color 0.2s ease', letterSpacing: '0.08em' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--dim)')}
              >
                Tout voir <ArrowRight size={13} />
              </Link>
            </div>

            <div
              data-stagger
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
              style={{ gap: '2px' }}
            >
              {categories.map((cat, i) => (
                <Link
                  key={cat.id}
                  to={`/products?type=${cat.type}`}
                  style={{
                    position: 'relative', overflow: 'hidden',
                    aspectRatio: '3 / 4',
                    background: CATEGORY_GRADIENTS[i % CATEGORY_GRADIENTS.length],
                    textDecoration: 'none', display: 'block',
                  }}
                  className="group"
                >
                  {cat.image_url && (
                    <img src={cat.image_url} alt={cat.name} loading="lazy" className="cat-img"
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.6s cubic-bezier(0.25,0.1,0.25,1)' }} />
                  )}

                  {/* Bottom gradient */}
                  <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(to top, rgba(5,6,5,0.88) 0%, transparent 55%)',
                    transition: 'opacity 0.4s ease',
                  }} />

                  {/* Top decorative line — visible on hover */}
                  <div style={{
                    position: 'absolute', top: 0, left: 0, right: 0,
                    height: '2px', background: 'var(--accent)',
                    transform: 'scaleX(0)', transformOrigin: 'left',
                    transition: 'transform 0.4s cubic-bezier(0.25,0.1,0.25,1)',
                  }} className="cat-top-line" />

                  {/* Category icon placeholder (when there is no image) */}
                  {!cat.image_url && <div style={{
                    position: 'absolute', top: '50%', left: '50%',
                    transform: 'translate(-50%, -50%)',
                    opacity: 0.06,
                  }}>
                    <Zap size={80} color="var(--accent)" />
                  </div>}

                  {/* Text */}
                  <div style={{ position: 'absolute', bottom: '1.5rem', left: '1.25rem', right: '1.25rem' }}>
                    <p style={{
                      fontFamily: 'Impact, Arial Black, sans-serif',
                      fontSize: '0.6rem', letterSpacing: '0.2em',
                      color: 'var(--accent)', textTransform: 'uppercase', marginBottom: '0.5rem',
                    }}>
                      {cat.products_count ?? 0} produit{(cat.products_count ?? 0) > 1 ? 's' : ''}
                    </p>
                    <h3 style={{
                      fontFamily: 'Impact, Arial Black, sans-serif',
                      fontSize: '1.05rem', lineHeight: 1.1,
                      color: 'var(--text)', textTransform: 'uppercase',
                    }}>
                      {cat.name}
                    </h3>
                  </div>

                  <style>{`
                    .group:hover .cat-top-line { transform: scaleX(1) !important; }
                    .group:hover .cat-img { transform: scale(1.05); }
                  `}</style>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ════════════════════════════════════════════════
          FEATURED PRODUCTS
          ════════════════════════════════════════════════ */}
      {featured.length > 0 && (
        <section style={{ padding: '6rem 0', background: 'var(--surface)' }}>
          <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>

            <div data-reveal style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '3rem' }}>
              <div>
                <span className="eyebrow">Sélection</span>
                <h2 className="display-lg" style={{ color: 'var(--text)' }}>Produits vedettes</h2>
              </div>
              <Link
                to="/products"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--dim)', textDecoration: 'none', transition: 'color 0.2s ease', letterSpacing: '0.08em' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--dim)')}
              >
                Voir tout <ArrowRight size={13} />
              </Link>
            </div>

            <div data-stagger className="grid grid-cols-2 lg:grid-cols-4" style={{ gap: '1px' }}>
              {featured.slice(0, 8).map((product) => (
                <Link
                  key={product.id}
                  to={`/products/${product.slug}`}
                  className="card"
                  style={{ textDecoration: 'none', display: 'block' }}
                >
                  {/* Image */}
                  <div style={{ aspectRatio: '4/3', overflow: 'hidden', position: 'relative', background: 'var(--lift)' }}>
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        style={{
                          width: '100%', height: '100%', objectFit: 'contain',
                          transition: 'transform 0.7s cubic-bezier(0.25,0.1,0.25,1)',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                        onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="44" height="36" viewBox="0 0 48 40" fill="none" style={{ opacity: 0.15 }}>
                          <circle cx="11" cy="32" r="6" stroke="white" strokeWidth="2" />
                          <circle cx="37" cy="32" r="6" stroke="white" strokeWidth="2" />
                          <path d="M17 32h14M11 26V20l5-5h10l6 6v5" stroke="white" strokeWidth="2" strokeLinecap="round" />
                          <path d="M24 15V8l4-4" stroke="white" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}
                    {product.is_electric && (
                      <span style={{
                        position: 'absolute', top: '0.75rem', left: '0.75rem',
                        background: 'var(--accent)', color: 'var(--deep)',
                        fontFamily: 'Impact, Arial Black, sans-serif',
                        fontSize: '0.58rem', letterSpacing: '0.12em', textTransform: 'uppercase',
                        padding: '0.3rem 0.65rem',
                        display: 'flex', alignItems: 'center', gap: '0.25rem',
                      }}>
                        <Zap size={8} /> Électrique
                      </span>
                    )}
                    {product.discount_percent && (
                      <span style={{
                        position: 'absolute', top: '0.75rem', right: '0.75rem',
                        background: 'var(--deep)', color: 'var(--accent)',
                        border: '1px solid var(--accent)',
                        fontFamily: 'Impact, Arial Black, sans-serif',
                        fontSize: '0.58rem', letterSpacing: '0.1em',
                        padding: '0.3rem 0.6rem',
                      }}>
                        -{product.discount_percent}%
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div style={{ padding: '1.2rem 1.3rem' }}>
                    {product.category && (
                      <p style={{
                        fontFamily: 'Impact, Arial Black, sans-serif',
                        fontSize: '0.58rem', letterSpacing: '0.18em', textTransform: 'uppercase',
                        color: 'var(--accent)', marginBottom: '0.45rem',
                      }}>
                        {CATEGORY_LABELS[product.category.type] ?? product.category.name}
                      </p>
                    )}
                    <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.25rem', lineHeight: 1.35 }} className="line-clamp-2">
                      {product.name}
                    </h3>
                    {product.brand && (
                      <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '0.75rem' }}>{product.brand}</p>
                    )}
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', marginTop: '0.5rem' }}>
                      <span style={{
                        fontFamily: 'Impact, Arial Black, sans-serif',
                        fontSize: '1.1rem', color: 'var(--accent)', letterSpacing: '-0.01em',
                      }}>
                        {formatPrice(product.price)}
                      </span>
                      {product.original_price && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--muted)', textDecoration: 'line-through' }}>
                          {formatPrice(product.original_price)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ════════════════════════════════════════════════
          SERVICES — Minimal editorial
          ════════════════════════════════════════════════ */}
      {services.length > 0 && (
        <section style={{ padding: '7rem 0', background: 'var(--deep)' }}>
          <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>

            <div data-reveal className="grid grid-cols-1 lg:grid-cols-[1fr_2fr]" style={{ gap: '3rem', alignItems: 'start' }}>
              <div>
                <span className="eyebrow">Ce que nous faisons</span>
                <h2 className="display-lg" style={{ color: 'var(--text)', marginBottom: '1.5rem' }}>Nos services</h2>
                <p style={{ fontSize: '0.9rem', color: 'var(--dim)', lineHeight: 1.75, marginBottom: '2rem' }}>
                  De la vente à l'entretien, notre équipe vous accompagne à chaque étape de votre expérience moto.
                </p>
                <Link to="/services" className="btn-primary" style={{ fontSize: '0.65rem' }}>
                  En savoir plus <ChevronRight size={13} />
                </Link>
              </div>

              <div data-stagger className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1px' }}>
                {services.map((service) => {
                  const Icon = SERVICE_ICONS[service.icon ?? ''] ?? Wrench;
                  return (
                    <div
                      key={service.id}
                      style={{
                        padding: '2rem',
                        background: 'var(--surface)',
                        borderBottom: '1px solid var(--border)',
                        transition: 'background 0.3s ease',
                      }}
                      onMouseEnter={e => ((e.currentTarget as HTMLDivElement).style.background = 'var(--lift)')}
                      onMouseLeave={e => ((e.currentTarget as HTMLDivElement).style.background = 'var(--surface)')}
                    >
                      <div style={{ marginBottom: '1rem' }}>
                        <Icon size={16} color="var(--accent)" />
                      </div>
                      <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.5rem' }}>
                        {service.title}
                      </h3>
                      <p style={{ fontSize: '0.8rem', color: 'var(--dim)', lineHeight: 1.6 }}>
                        {service.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ════════════════════════════════════════════════
          CTA — Confident, minimal
          ════════════════════════════════════════════════ */}
      <section style={{
        padding: '8rem 0',
        background: 'var(--surface)',
        borderTop: '1px solid var(--border)',
      }}>
        <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem', textAlign: 'center' }}>

          <div data-reveal>
            <span className="eyebrow" style={{ display: 'block', textAlign: 'center', marginBottom: '1.5rem' }}>
              Rejoignez la communauté
            </span>
            <h2 className="display-xl" style={{ color: 'var(--text)', marginBottom: '1rem' }}>
              PRÊT À REJOINDRE<br />
              <span style={{ color: 'var(--accent)' }}>LE ROYAUME ?</span>
            </h2>
          </div>

          <p data-reveal style={{ fontSize: '0.9rem', color: 'var(--dim)', maxWidth: '28rem', margin: '1.5rem auto 3rem', lineHeight: 1.75 }}>
            Contactez nos experts pour découvrir nos sélections exclusives, obtenir un devis personnalisé ou prendre rendez-vous en boutique.
          </p>

          <div data-reveal style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/contact" className="btn-primary">
              Prendre contact <ChevronRight size={14} />
            </Link>
            <Link to="/products" className="btn-outline">
              Voir les produits
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
