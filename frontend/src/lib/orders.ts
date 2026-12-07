import type { OrderStatus } from '../types';

/** Order lifecycle — mirrors App\Models\Order::STATUSES. */
export const ORDER_STATUSES: { key: OrderStatus; label: string; short: string; color: string; bg: string }[] = [
  { key: 'pending',   label: 'Nouvelle',      short: 'Nouvelles',    color: '#fbbf24',       bg: 'rgba(251,191,36,0.12)' },
  { key: 'confirmed', label: 'Confirmée',     short: 'Confirmées',   color: '#60a5fa',       bg: 'rgba(96,165,250,0.12)' },
  { key: 'shipped',   label: 'En livraison',  short: 'En livraison', color: '#c084fc',       bg: 'rgba(192,132,252,0.12)' },
  { key: 'delivered', label: 'Livrée',        short: 'Livrées',      color: 'var(--accent)', bg: 'rgba(46,221,14,0.1)' },
  { key: 'cancelled', label: 'Annulée',       short: 'Annulées',     color: '#f87171',       bg: 'rgba(248,113,113,0.12)' },
];

export function orderStatusMeta(status: OrderStatus) {
  return ORDER_STATUSES.find(s => s.key === status) ?? ORDER_STATUSES[0];
}

export function formatMAD(value: number | string) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(Number(value));
}
