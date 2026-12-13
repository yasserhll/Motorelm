import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Zap, Search, Filter, ChevronLeft, ChevronRight, X, ArrowUpDown } from 'lucide-react';
import { publicApi } from '../lib/api';
import type { Product, Category, PaginatedResponse } from '../types';
import { useScrollReveal } from '../hooks/useScrollReveal';

function formatPrice(price: number) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(price);
}

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<PaginatedResponse<Product> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useScrollReveal();

  // `category` = category id (buttons below); `type` kept for older links (home page tiles)
  const category = searchParams.get('category') ?? '';
  const type = searchParams.get('type') ?? '';
  const search = searchParams.get('search') ?? '';
  const sort = searchParams.get('sort') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => { setSearchInput(search); }, [search]);

  useEffect(() => {
    publicApi.getCategories().then(r => setCategories(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    // Responses can arrive out of order (slow network, quick filter clicks):
    // ignore any answer to a request whose filters are no longer current,
    // otherwise an older unfiltered list could overwrite the filtered one.
    let stale = false;
    setLoading(true);
    const params: Record<string, unknown> = { page };
    if (category) params.category = category;
    else if (type) params.category_type = type;
    if (search) params.search = search;
    if (sort) params.sort = sort;

    publicApi.getProducts(params)
      .then(r => { if (!stale) setProducts(r.data); })
      .catch(() => {})
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [category, type, search, sort, page]);

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (key !== 'page') next.delete('page');
    if (key === 'category') next.delete('type');
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next);
    if (key === 'page') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const hasFilters = !!(category || type || search || sort);
  const isActiveCat = (c: Category) => category ? String(c.id) === category : !!type && c.type === type;

  return (
    <div style={{ background: 'var(--deep)', minHeight: '100vh' }}>

      {/* ── Header ── */}
      <div style={{ padding: '8.5rem clamp(1rem, 4vw, 2rem) 3rem', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-[1600px] mx-auto">
          <span className="eyebrow">Catalogue</span>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Nos Produits</h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--dim)', marginTop: '0.6rem' }}>
            Motos, trottinettes, accessoires et pièces détachées
          </p>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto" style={{ padding: '3rem clamp(1rem, 4vw, 2rem)' }}>

        {/* Filters */}
        <div style={{ gap: '0.85rem', marginBottom: '3rem' }} className="flex flex-col lg:flex-row lg:items-center">
          <form
            role="search"
            onSubmit={e => { e.preventDefault(); setFilter('search', searchInput.trim()); }}
            style={{ position: 'relative', flex: 1, maxWidth: '26rem', display: 'flex' }}
          >
            <Search size={14} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input
              type="search"
              enterKeyHint="search"
              aria-label="Rechercher un produit"
              placeholder="Rechercher une moto, une marque..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              style={{
                width: '100%', padding: '0.7rem 2.2rem 0.7rem 2.4rem', fontSize: '0.85rem', minHeight: '2.75rem',
                background: 'var(--surface)', border: '1px solid var(--border)', borderRight: 'none', color: 'var(--text)', outline: 'none',
              }}
            />
            {searchInput && (
              <button type="button" aria-label="Effacer la recherche" onClick={() => { setSearchInput(''); setFilter('search', ''); }}
                style={{ position: 'absolute', right: '3.2rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '0.3rem', display: 'flex' }}>
                <X size={14} />
              </button>
            )}
            <button type="submit" aria-label="Lancer la recherche" style={{ flexShrink: 0, width: '2.9rem', background: 'var(--accent)', border: 'none', color: 'var(--deep)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Search size={16} />
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Filter size={14} color="var(--muted)" />
            <button
              onClick={() => { const n = new URLSearchParams(searchParams); n.delete('category'); n.delete('type'); n.delete('page'); setSearchParams(n); }}
              style={{
                fontSize: '0.7rem', letterSpacing: '0.06em', padding: '0.5rem 0.9rem', border: '1px solid', minHeight: '2.4rem',
                background: !category && !type ? 'var(--accent)' : 'transparent',
                color: !category && !type ? 'var(--deep)' : 'var(--dim)',
                borderColor: !category && !type ? 'var(--accent)' : 'var(--border)',
                cursor: 'pointer', transition: 'all 0.2s ease',
              }}
            >
              Tous
            </button>
            {/* Empty categories are hidden (they would lead to an empty page) */}
            {categories.filter(cat => cat.products_count !== 0 || isActiveCat(cat)).map(cat => (
              <button
                key={cat.id}
                onClick={() => setFilter('category', isActiveCat(cat) ? '' : String(cat.id))}
                aria-pressed={isActiveCat(cat)}
                style={{
                  fontSize: '0.7rem', letterSpacing: '0.06em', padding: '0.5rem 0.9rem', border: '1px solid', minHeight: '2.4rem',
                  background: isActiveCat(cat) ? 'var(--accent)' : 'transparent',
                  color: isActiveCat(cat) ? 'var(--deep)' : 'var(--dim)',
                  borderColor: isActiveCat(cat) ? 'var(--accent)' : 'var(--border)',
                  cursor: 'pointer', transition: 'all 0.2s ease',
                }}
              >
                {cat.name}{typeof cat.products_count === 'number' ? ` (${cat.products_count})` : ''}
              </button>
            ))}
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginLeft: 'auto' }}>
              <ArrowUpDown size={14} color="var(--muted)" />
              <select aria-label="Trier les produits" value={sort} onChange={e => setFilter('sort', e.target.value)}
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', padding: '0.5rem 0.7rem', fontSize: '0.75rem', minHeight: '2.4rem', cursor: 'pointer' }}>
                <option value="">Recommandés</option>
                <option value="recent">Nouveautés</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
                <option value="name">Nom (A → Z)</option>
              </select>
            </label>
          </div>
        </div>

        {!loading && products && products.total > 0 && (
          <p style={{ fontSize: '0.8rem', color: 'var(--dim)', marginTop: '-1.75rem', marginBottom: '1.25rem' }}>
            {products.total} produit{products.total > 1 ? 's' : ''}{search ? ` pour « ${search} »` : ''}
          </p>
        )}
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
            {hasFilters && (
              <button onClick={() => setSearchParams(new URLSearchParams())} className="btn-outline" style={{ marginTop: '1.25rem' }}>
                Voir tous les produits
              </button>
            )}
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
                        style={{ width: '100%', height: '100%', objectFit: 'contain', transition: 'transform 0.7s cubic-bezier(0.25,0.1,0.25,1)' }}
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
                        {product.category.name}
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
            {products && products.last_page > 1 && (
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
