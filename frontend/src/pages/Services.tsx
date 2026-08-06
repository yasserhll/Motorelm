import { useEffect, useState } from 'react';
import { ShoppingBag, Wrench, Shield, Star, Settings, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicApi } from '../lib/api';
import type { Service } from '../types';
import { useScrollReveal } from '../hooks/useScrollReveal';

const ICON_MAP: Record<string, React.ElementType> = {
  ShoppingCart: ShoppingBag,
  Wrench,
  Shield,
  HeadphonesIcon: Star,
  Settings,
  Truck: ArrowRight,
};

export default function Services() {
  const [services, setServices] = useState<Service[]>([]);

  useScrollReveal();

  useEffect(() => {
    publicApi.getServices().then(r => setServices(r.data)).catch(() => {});
  }, []);

  return (
    <div style={{ background: 'var(--deep)', minHeight: '100vh' }}>

      {/* ── Header ── */}
      <div style={{ padding: '9.5rem 2rem 4rem', textAlign: 'center', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto">
          <span className="eyebrow" style={{ display: 'block', textAlign: 'center' }}>Ce que nous faisons</span>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Nos Services</h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--dim)', maxWidth: '30rem', margin: '0.75rem auto 0', lineHeight: 1.7 }}>
            De la vente à l'entretien, nous vous accompagnons à chaque étape de votre expérience biker.
          </p>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto" style={{ padding: '5rem 2rem' }}>
        <div data-stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3" style={{ gap: '1px' }}>
          {services.map((service, i) => {
            const Icon = ICON_MAP[service.icon ?? ''] ?? Wrench;
            return (
              <div key={service.id} className="card group" style={{ padding: '2.25rem', position: 'relative', overflow: 'hidden' }}>
                <div
                  className="font-display"
                  style={{
                    position: 'absolute', right: '1.25rem', top: '0.75rem',
                    fontSize: '3.5rem', color: 'var(--border)', userSelect: 'none', lineHeight: 1,
                  }}
                >
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div style={{ position: 'relative', zIndex: 1 }}>
                  <div style={{
                    width: '3rem', height: '3rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginBottom: '1.25rem', background: 'rgba(46,221,14,0.08)', border: '1px solid var(--border)',
                  }}>
                    <Icon size={20} color="var(--accent)" />
                  </div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.65rem' }}>{service.title}</h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--dim)', lineHeight: 1.65 }}>{service.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div data-reveal style={{ textAlign: 'center', marginTop: '4.5rem' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginBottom: '1.25rem' }}>
            Besoin d'un service sur mesure ?
          </p>
          <Link to="/contact" className="btn-primary">
            Contactez-nous
          </Link>
        </div>
      </div>
    </div>
  );
}
