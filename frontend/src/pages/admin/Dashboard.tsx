import { useEffect, useState } from 'react';
import { Package, FolderOpen, Settings, MessageSquare, TrendingUp, Mail } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { DashboardStats } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    adminApi.stats().then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const statCards = stats ? [
    { label: 'Produits',    value: stats.products,          icon: Package,      warn: false },
    { label: 'Catégories',  value: stats.categories,        icon: FolderOpen,   warn: false },
    { label: 'Services',    value: stats.services,          icon: Settings,     warn: false },
    { label: 'Messages',    value: stats.messages,          icon: MessageSquare,warn: false },
    { label: 'Non lus',     value: stats.unread_messages,   icon: Mail,         warn: stats.unread_messages > 0 },
    { label: 'En vedette',  value: stats.featured_products, icon: TrendingUp,   warn: false },
  ] : [];

  return (
    <div>
      <div style={{ marginBottom: '2.25rem' }}>
        <h1 className="display-lg" style={{ color: 'var(--text)' }}>Tableau de bord</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>
          Bonjour, {user?.name} — Voici un aperçu de votre site MOTORELM
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6" style={{ gap: '1px', marginBottom: '2.25rem' }}>
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card" style={{ padding: '1.1rem' }}>
              <div style={{ width: '1rem', height: '1rem', background: 'var(--border)', marginBottom: '0.6rem' }} />
              <div style={{ height: '1.5rem', width: '2.5rem', background: 'var(--border)', marginBottom: '0.3rem' }} />
              <div style={{ height: '0.7rem', width: '4rem', background: 'var(--border)' }} />
            </div>
          ))
        ) : statCards.map(({ label, value, icon: Icon, warn }) => (
          <div key={label} className="card" style={{ padding: '1.1rem' }}>
            <Icon size={16} color={warn ? '#fbbf24' : 'var(--accent)'} style={{ marginBottom: '0.6rem' }} />
            <div className="font-display" style={{ fontSize: '1.5rem', color: 'var(--text)' }}>{value}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--dim)', marginTop: '0.15rem' }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Recent messages */}
      {stats?.recent_messages && stats.recent_messages.length > 0 && (
        <div>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)', marginBottom: '1rem' }}>Messages récents</h2>
          <div style={{ border: '1px solid var(--border)' }}>
            {stats.recent_messages.map((msg, i) => (
              <div
                key={msg.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1.1rem',
                  background: 'var(--surface)',
                  borderBottom: i < stats.recent_messages.length - 1 ? '1px solid var(--border)' : 'none',
                }}
              >
                <div style={{
                  width: '0.4rem', height: '0.4rem', borderRadius: '50%', flexShrink: 0,
                  background: msg.is_read ? 'transparent' : 'var(--accent)',
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.name}</p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.subject}</p>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--muted)', flexShrink: 0 }}>
                  {new Date(msg.created_at).toLocaleDateString('fr-FR')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
