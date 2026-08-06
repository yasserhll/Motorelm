import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Zap, Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { publicApi } from '../lib/api';
import type { Product, Category, PaginatedResponse } from '../types';
import { useScrollReveal } from '../hooks/useScrollReveal';

const CATEGORY_LABELS: Record<string, string> = {
  electric_motor: 'Motos Électriques',
  regular_motor: 'Motos Classiques',
  electric_scooter: 'Trottinettes Électriques',
  accessory: 'Accessoires',
  spare_part: 'Pièces Détachées',
};

function formatPrice(price: number) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(price);
}

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<PaginatedResponse<Product> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useScrollReveal();

  const type = searchParams.get('type') ?? '';
  const search = searchParams.get('search') ?? '';
  const page = parseInt(searchParams.get('page') ?? '1');

  const fetchProducts = useCallback(() => {
    setLoading(true);
    const params: Record<string, unknown> = { page };
    if (type) params.category_type = type;
    if (search) params.search = search;

    publicApi.getProducts(params)
      .then(r => setProducts(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [type, search, page]);

  useEffect(() => {
    publicApi.getCategories().then(r => setCategories(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setSearchParams(next);
  };

  return (
    <div style={{ background: 'var(--deep)', minHeight: '100vh' }}>

      {/* ── Header ── */}
      <div style={{ padding: '9.5rem 2rem 3.5rem', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto">
          <span className="eyebrow">Catalogue</span>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Nos Produits</h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--dim)', marginTop: '0.6rem' }}>
            Motos, trottinettes, accessoires et pièces détachées
          </p>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto" style={{ padding: '3rem 2rem' }}>

        {/* Filters */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '3rem' }} className="sm:flex-row">
          <div style={{ position: 'relative', flex: 1, maxWidth: '22rem' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input
              type="text"
              placeholder="Rechercher..."
              defaultValue={search}
              onKeyDown={e => {
                if (e.key === 'Enter') setFilter('search', (e.target as HTMLInputElement).value);
              }}
              style={{
                width: '100%', padding: '0.7rem 1rem 0.7rem 2.4rem', fontSize: '0.85rem',
                background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Filter size={14} color="var(--muted)" />
            <button
              onClick={() => setFilter('type', '')}
              style={{
                fontSize: '0.7rem', letterSpacing: '0.06em', padding: '0.5rem 0.9rem', border: '1px solid',
                background: !type ? 'var(--accent)' : 'transparent',
                color: !type ? 'var(--deep)' : 'var(--dim)',
                borderColor: !type ? 'var(--accent)' : 'var(--border)',
                cursor: 'pointer', transition: 'all 0.2s ease',
              }}
            >
              Tous
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setFilter('type', type === cat.type ? '' : cat.type)}
                style={{
                  fontSize: '0.7rem', letterSpacing: '0.06em', padding: '0.5rem 0.9rem', border: '1px solid',
                  background: type === cat.type ? 'var(--accent)' : 'transparent',
                  color: type === cat.type ? 'var(--deep)' : 'var(--dim)',
                  borderColor: type === cat.type ? 'var(--accent)' : 'var(--border)',
                  cursor: 'pointer', transition: 'all 0.2s ease',
                }}
              >
                {CATEGORY_LABELS[cat.type] ?? cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style={{ gap: '1px' }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} style={{ background: 'var(--surface)' }}>
                <div style={{ aspectRatio: '4/3', background: 'var(--lift)' }} />
                <div style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ height: '0.6rem', width: '60%', background: 'var(--border)' }} />
                  <div style={{ height: '0.8rem', background: 'var(--border)' }} />
                  <div style={{ height: '1rem', width: '40%', background: 'var(--border)' }} />
                </div>
              </div>
            ))}
          </div>
        ) : products?.data.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '5rem 0' }}>
            <p className="display-lg" style={{ fontSize: '1.5rem', color: 'var(--text)' }}>Aucun produit trouvé</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.5rem' }}>Essayez de modifier vos filtres</p>
          </div>
        ) : (
          <>
            <div data-stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style={{ gap: '1px' }}>
              {products?.data.map(product => (
                <Link
                  key={product.id}
                  to={`/products/${product.slug}`}
                  className="card"
                  style={{ textDecoration: 'none', display: 'block' }}
                >
                  <div style={{ aspectRatio: '4/3', position: 'relative', overflow: 'hidden', background: 'var(--lift)' }}>
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.7s cubic-bezier(0.25,0.1,0.25,1)' }}
                        onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                        onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="44" height="36" viewBox="0 0 48 40" fill="none" style={{ opacity: 0.15 }}>
                          <circle cx="11" cy="32" r="6" stroke="white" strokeWidth="2" />
                          <circle cx="37" cy="32" r="6" stroke="white" strokeWidth="2" />
                          <path d="M17 32h14M11 26V20l5-5h10l6 6v5" stroke="white" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}
                    {product.is_electric && (
                      <span style={{
                        position: 'absolute', top: '0.75rem', left: '0.75rem',
                        background: 'var(--accent)', color: 'var(--deep)',
                        fontFamily: 'Impact, Arial Black, sans-serif', fontSize: '0.58rem', letterSpacing: '0.1em', textTransform: 'uppercase',
                        padding: '0.3rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.25rem',
                      }}>
                        <Zap size={8} /> Électrique
                      </span>
                    )}
                    {product.discount_percent && (
                      <span style={{
                        position: 'absolute', top: '0.75rem', right: '0.75rem',
                        background: 'var(--deep)', color: 'var(--accent)', border: '1px solid var(--accent)',
                        fontFamily: 'Impact, Arial Black, sans-serif', fontSize: '0.58rem', letterSpacing: '0.1em',
                        padding: '0.3rem 0.6rem',
                      }}>
                        -{product.discount_percent}%
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '1.2rem 1.3rem' }}>
                    {product.category && (
                      <span style={{
                        fontFamily: 'Impact, Arial Black, sans-serif', fontSize: '0.58rem', letterSpacing: '0.16em',
                        textTransform: 'uppercase', color: 'var(--accent)', display: 'block', marginBottom: '0.45rem',
                      }}>
                        {CATEGORY_LABELS[product.category.type] ?? product.category.name}
                      </span>
                    )}
                    <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', lineHeight: 1.35 }} className="line-clamp-2">
                      {product.name}
                    </h3>
                    {product.brand && <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.25rem' }}>{product.brand}</p>}
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', marginTop: '0.75rem' }}>
                      <span style={{ fontFamily: 'Impact, Arial Black, sans-serif', fontSize: '1.1rem', color: 'var(--accent)' }}>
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

            {/* Pagination */}
            {products && products.data.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '3rem' }}>
                <button
                  disabled={page <= 1}
                  onClick={() => setFilter('page', String(page - 1))}
                  style={{
                    padding: '0.6rem', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)',
                    cursor: page <= 1 ? 'default' : 'pointer', opacity: page <= 1 ? 0.3 : 1,
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <span style={{ fontSize: '0.85rem', color: 'var(--dim)', padding: '0 1rem' }}>
                  Page {products.current_page} / {products.last_page}
                </span>
                <button
                  disabled={page >= products.last_page}
                  onClick={() => setFilter('page', String(page + 1))}
                  style={{
                    padding: '0.6rem', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)',
                    cursor: page >= products.last_page ? 'default' : 'pointer', opacity: page >= products.last_page ? 0.3 : 1,
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
