import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package, FolderOpen, Settings, MessageSquare, TrendingUp, Mail, ShieldCheck, ShieldAlert,
  PackageX, AlertTriangle, EyeOff, Users, ChevronRight, Plus, ShoppingBag, Truck, ClipboardList,
} from 'lucide-react';
import { orderStatusMeta, formatMAD } from '../../lib/orders';
import { adminApi } from '../../lib/api';
import type { DashboardStats } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import PendingBadge from '../../components/admin/PendingBadge';

interface StatCard {
  label: string;
  hint: string;
  value: number;
  icon: typeof Package;
  to: string;
  /** Highlight in amber/red when the value is > 0 (something needs attention). */
  alert?: 'warn' | 'danger';
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const load = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.stats().then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useDataRefresh(load);

  const sections: { title: string; cards: StatCard[] }[] = stats ? [
    {
      title: 'Ventes',
      cards: [
        { label: 'Nouvelles commandes', hint: 'À confirmer par téléphone', value: stats.orders_pending, icon: ShoppingBag, to: '/admin/orders?status=pending', alert: 'warn' },
        { label: 'En cours', hint: 'Confirmées / en livraison', value: stats.orders_in_progress, icon: Truck, to: '/admin/orders?status=confirmed' },
        { label: 'Toutes les commandes', hint: 'Historique complet', value: stats.orders, icon: ClipboardList, to: '/admin/orders' },
      ],
    },
    {
      title: 'Catalogue',
      cards: [
        { label: 'Produits', hint: 'Voir tous les produits', value: stats.products, icon: Package, to: '/admin/products' },
        { label: 'En vedette', hint: 'Produits mis en avant', value: stats.featured_products, icon: TrendingUp, to: '/admin/products?featured=1' },
        { label: 'Rupture de stock', hint: 'Stock à 0', value: stats.out_of_stock, icon: PackageX, to: '/admin/products?stock=out', alert: 'danger' },
        { label: 'Stock faible', hint: 'Bientôt épuisés', value: stats.low_stock, icon: AlertTriangle, to: '/admin/products?stock=low', alert: 'warn' },
        { label: 'Indisponibles', hint: 'Masqués du site', value: stats.unavailable_products, icon: EyeOff, to: '/admin/products?status=unavailable' },
        { label: 'Catégories', hint: 'Gérer les catégories', value: stats.categories, icon: FolderOpen, to: '/admin/categories' },
      ],
    },
    {
      title: 'Clients & activité',
      cards: [
        { label: 'Garanties actives', hint: 'Sous garantie', value: stats.warranties_active, icon: ShieldCheck, to: '/admin/warranties?status=active' },
        { label: 'Expirent bientôt', hint: 'Dans les 30 jours', value: stats.warranties_expiring, icon: ShieldAlert, to: '/admin/warranties?status=expiring', alert: 'warn' },
        { label: 'Messages', hint: 'Tous les messages', value: stats.messages, icon: MessageSquare, to: '/admin/messages' },
        { label: 'Non lus', hint: 'À traiter', value: stats.unread_messages, icon: Mail, to: '/admin/messages?filter=unread', alert: 'warn' },
        { label: 'Services', hint: 'Gérer les services', value: stats.services, icon: Settings, to: '/admin/services' },
        ...(user?.role === 'admin' && stats.users != null
          ? [{ label: 'Comptes', hint: "Accès de l'équipe", value: stats.users, icon: Users, to: '/admin/users' }]
          : []),
      ],
    },
  ] : [];

  const alertColor = (c: StatCard) =>
    c.alert && c.value > 0 ? (c.alert === 'danger' ? '#f87171' : '#fbbf24') : 'var(--accent)';

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Tableau de bord</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>
            Bonjour, {user?.name} — cliquez sur une carte pour ouvrir la liste correspondante
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/admin/products?new=1" className="btn-primary" style={{ padding: '0.75rem 1.1rem' }}>
            <Plus size={14} /> Produit
          </Link>
          <Link to="/admin/warranties?new=1" className="btn-outline" style={{ padding: '0.75rem 1.1rem' }}>
            <Plus size={14} /> Garantie
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" style={{ gap: '1px', marginBottom: '2.25rem' }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="card" style={{ padding: '1.1rem' }}>
              <div style={{ width: '1rem', height: '1rem', background: 'var(--border)', marginBottom: '0.6rem' }} />
              <div style={{ height: '1.5rem', width: '2.5rem', background: 'var(--border)', marginBottom: '0.3rem' }} />
              <div style={{ height: '0.7rem', width: '4rem', background: 'var(--border)' }} />
            </div>
          ))}
        </div>
      ) : !stats ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginBottom: '2rem' }}>
          Statistiques indisponibles pour le moment.
        </p>
      ) : sections.map(section => (
        <section key={section.title} style={{ marginBottom: '2rem' }}>
          <h2 className="eyebrow" style={{ marginBottom: '0.75rem' }}>{section.title}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" style={{ gap: '1px' }}>
            {section.cards.map(card => {
              const Icon = card.icon;
              const color = alertColor(card);
              return (
                <Link
                  key={card.label}
                  to={card.to}
                  className="card dash-card"
                  aria-label={`${card.label} : ${card.value} — ${card.hint}`}
                  style={{
                    padding: '1.1rem', textDecoration: 'none', display: 'flex', flexDirection: 'column',
                    borderTop: `2px solid ${card.alert && card.value > 0 ? color : 'transparent'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                    <Icon size={16} color={color} />
                    <ChevronRight size={14} className="dash-card-arrow" color="var(--muted)" />
                  </div>
                  <div className="font-display" style={{ fontSize: '1.6rem', color: 'var(--text)', lineHeight: 1.1 }}>{card.value}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text)', marginTop: '0.2rem', fontWeight: 600 }}>{card.label}</div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--dim)', marginTop: '0.1rem' }}>{card.hint}</div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      {/* Recent orders */}
      {stats?.recent_orders && stats.recent_orders.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Commandes récentes</h2>
            <Link to="/admin/orders" style={{ fontSize: '0.75rem', color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
              Tout voir <ChevronRight size={13} />
            </Link>
          </div>
          <div style={{ border: '1px solid var(--border)' }}>
            {stats.recent_orders.map((o, i) => {
              const m = orderStatusMeta(o.status);
              return (
                <Link
                  key={o.id}
                  to={`/admin/orders?id=${o.id}`}
                  className="dash-row"
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1.1rem', textDecoration: 'none',
                    background: 'var(--surface)', borderBottom: i < stats.recent_orders.length - 1 ? '1px solid var(--border)' : 'none',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {o.customer_name} <PendingBadge show={o._pending} />
                    </p>
                    <p style={{ fontSize: '0.72rem', color: 'var(--dim)' }}>{o.reference} · {new Date(o.created_at).toLocaleDateString('fr-FR')}</p>
                  </div>
                  <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem', background: m.bg, color: m.color, whiteSpace: 'nowrap' }}>{m.label}</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{formatMAD(o.total)}</span>
                  <ChevronRight size={14} color="var(--muted)" style={{ flexShrink: 0 }} />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent messages */}
      {stats?.recent_messages && stats.recent_messages.length > 0 && (
        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Messages récents</h2>
            <Link to="/admin/messages" style={{ fontSize: '0.75rem', color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
              Tout voir <ChevronRight size={13} />
            </Link>
          </div>
          <div style={{ border: '1px solid var(--border)' }}>
            {stats.recent_messages.map((msg, i) => (
              <Link
                key={msg.id}
                to={`/admin/messages?id=${msg.id}`}
                className="dash-row"
                style={{
                  display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1.1rem', textDecoration: 'none',
                  background: 'var(--surface)',
                  borderBottom: i < stats.recent_messages.length - 1 ? '1px solid var(--border)' : 'none',
                }}
              >
                <div style={{
                  width: '0.45rem', height: '0.45rem', borderRadius: '50%', flexShrink: 0,
                  background: msg.is_read ? 'transparent' : 'var(--accent)',
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {msg.name} <PendingBadge show={msg._pending} />
                  </p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.subject}</p>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--muted)', flexShrink: 0 }}>
                  {new Date(msg.created_at).toLocaleDateString('fr-FR')}
                </div>
                <ChevronRight size={14} color="var(--muted)" style={{ flexShrink: 0 }} />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
