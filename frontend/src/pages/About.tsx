import { Zap, Shield, Star, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import storeImg from '../assets/store-1536.webp';
import storeImgSmall from '../assets/store-800.webp';
import { useScrollReveal } from '../hooks/useScrollReveal';

const values = [
  { icon: Zap,    title: 'Qualité Premium',      desc: 'Nous sélectionnons rigoureusement chaque produit pour garantir les meilleures performances.' },
  { icon: Shield, title: 'Sécurité Avant Tout',   desc: 'Tous nos équipements et véhicules respectent les normes de sécurité les plus strictes.' },
  { icon: Star,   title: "Service d'Excellence",  desc: 'Notre équipe de passionnés est là pour vous conseiller et vous accompagner.' },
  { icon: Users,  title: 'Communauté Biker',      desc: 'Plus qu\'un magasin, nous sommes le point de rencontre des riders de notre région.' },
];

export default function About() {
  useScrollReveal();

  return (
    <div style={{ background: 'var(--deep)' }}>

      {/* ── Header ── */}
      <section style={{ padding: '9.5rem 2rem 4.5rem', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
        <div className="max-w-[1600px] mx-auto" style={{ textAlign: 'center' }}>
          <span className="eyebrow" style={{ display: 'block', textAlign: 'center' }}>Notre Histoire</span>
          <h1 className="display-xl" style={{ color: 'var(--text)' }}>
            À PROPOS DE<br /><span style={{ color: 'var(--accent)' }}>MOTORELM</span>
          </h1>
          <p style={{ fontSize: '0.95rem', color: 'var(--dim)', maxWidth: '32rem', margin: '1.5rem auto 0', lineHeight: 1.75 }}>
            MOTORELM est votre destination incontournable pour les deux-roues au Maroc. Fondé par des passionnés,
            notre magasin propose une sélection premium de motos électriques, classiques, trottinettes et tous les
            équipements nécessaires pour une conduite sûre et confortable.
          </p>
        </div>
      </section>

      {/* ── Story + Image ── */}
      <section style={{ padding: '7rem 0' }}>
        <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>
          <div className="grid grid-cols-1 lg:grid-cols-2" style={{ gap: '4rem', alignItems: 'center' }}>
            <div data-reveal style={{ aspectRatio: '4/3', overflow: 'hidden', border: '1px solid var(--border)' }}>
              <img src={storeImg} srcSet={`${storeImgSmall} 800w, ${storeImg} 1536w`} sizes="(max-width: 1023px) 100vw, 50vw" loading="lazy" decoding="async" alt="Notre magasin" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div data-reveal>
              <span className="eyebrow">Notre Mission</span>
              <h2 className="display-lg" style={{ color: 'var(--text)', marginBottom: '1.5rem' }}>
                Join the<br /><span style={{ color: 'var(--accent)' }}>Bikers Realm</span>
              </h2>
              <div style={{ fontSize: '0.9rem', color: 'var(--dim)', lineHeight: 1.8, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <p>
                  Chez MOTORELM, nous croyons que chaque trajet est une aventure. C'est pourquoi nous nous
                  engageons à vous fournir les meilleurs véhicules et équipements pour que chaque kilomètre
                  soit une expérience mémorable.
                </p>
                <p>
                  Notre équipe de techniciens certifiés et de conseillers passionnés est disponible pour vous
                  aider à choisir le véhicule parfait adapté à votre style de vie et à vos besoins.
                </p>
                <p>
                  Que vous soyez un débutant à la recherche de votre premier scooter ou un rider expérimenté
                  cherchant une moto haute performance, MOTORELM est votre partenaire de confiance.
                </p>
              </div>
              <div className="grid grid-cols-3" style={{ gap: '1rem', marginTop: '2.5rem' }}>
                {[
                  { value: '500+',  label: 'Produits' },
                  { value: '1000+', label: 'Clients satisfaits' },
                  { value: '5',     label: "Ans d'expérience" },
                ].map(s => (
                  <div key={s.label} style={{ textAlign: 'center', padding: '1rem 0.5rem', background: 'var(--surface)', border: '1px solid var(--border)' }}>
                    <div className="font-display" style={{ fontSize: '1.6rem', color: 'var(--accent)' }}>{s.value}</div>
                    <div style={{ fontSize: '0.65rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted)', marginTop: '0.3rem' }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Values ── */}
      <section style={{ padding: '6.5rem 0', background: 'var(--surface)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>
          <div data-reveal style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <span className="eyebrow" style={{ display: 'block', textAlign: 'center' }}>Ce qui nous définit</span>
            <h2 className="display-lg" style={{ color: 'var(--text)' }}>Nos Valeurs</h2>
          </div>
          <div data-stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style={{ gap: '1px' }}>
            {values.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card" style={{ padding: '2rem', textAlign: 'center' }}>
                <div style={{
                  width: '3rem', height: '3rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 1.25rem', background: 'rgba(46,221,14,0.08)', border: '1px solid var(--border)',
                }}>
                  <Icon size={20} color="var(--accent)" />
                </div>
                <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.6rem' }}>{title}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--dim)', lineHeight: 1.6 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ padding: '6rem 0', textAlign: 'center' }}>
        <div className="max-w-[1600px] mx-auto" style={{ padding: '0 2rem' }}>
          <div data-reveal>
            <h2 className="display-lg" style={{ color: 'var(--text)', marginBottom: '0.75rem' }}>Venez nous rendre visite</h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--dim)', marginBottom: '2rem' }}>Notre équipe est prête à vous accueillir</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <Link to="/contact" className="btn-primary">Nous contacter</Link>
              <Link to="/products" className="btn-outline">Voir nos produits</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
