import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Zap, ChevronLeft, ChevronRight, Package, Tag, Calendar, CheckCircle, XCircle, Download } from 'lucide-react';
import { publicApi } from '../lib/api';
import type { Product } from '../types';

function formatPrice(price: number) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(price);
}

export default function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    publicApi.getProduct(slug)
      .then(r => {
        setProduct(r.data);
        setActiveImage(r.data.image_url ?? r.data.image_urls?.[0] ?? null);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--deep)' }}>
        <div style={{
          width: '2rem', height: '2rem', borderRadius: '50%',
          border: '2px solid var(--border)', borderTopColor: 'var(--accent)',
          animation: 'spin 0.8s linear infinite',
        }} />
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--deep)' }}>
        <h1 className="display-lg" style={{ color: 'var(--text)' }}>Produit introuvable</h1>
        <Link to="/products" className="btn-primary" style={{ marginTop: '1.5rem' }}>Retour aux produits</Link>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--deep)', minHeight: '100vh' }}>
      <div className="max-w-[1600px] mx-auto" style={{ padding: '9.5rem 2rem 4.5rem' }}>

        <Link
          to="/products"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem',
            color: 'var(--dim)', textDecoration: 'none', marginBottom: '2.5rem', transition: 'color 0.2s ease',
          }}
          onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
          onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}
        >
          <ChevronLeft size={14} /> Retour aux produits
        </Link>

        {(() => {
          const gallery = Array.from(new Set([
            ...(product.image_url ? [product.image_url] : []),
            ...(product.image_urls ?? []),
          ]));

          return (
        <div className="grid grid-cols-1 lg:grid-cols-2" style={{ gap: '3.5rem' }}>

          {/* Image */}
          <div>
            <div style={{
              position: 'relative',
              aspectRatio: '4/3', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--surface)', border: '1px solid var(--border)',
            }}>
              {activeImage ? (
                <img src={activeImage} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div style={{ color: 'var(--border)', textAlign: 'center' }}>
                  <Package size={64} />
                  <p style={{ fontSize: '0.85rem', marginTop: '0.75rem' }}>Pas d'image disponible</p>
                </div>
              )}

              {gallery.length > 1 && activeImage && (
                <>
                  <button
                    aria-label="Photo précédente"
                    onClick={() => {
                      const i = gallery.indexOf(activeImage);
                      setActiveImage(gallery[(i - 1 + gallery.length) % gallery.length]);
                    }}
                    style={{
                      position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                      width: '2.25rem', height: '2.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: 'rgba(5,6,5,0.7)', border: '1px solid var(--border)', color: 'var(--text)', cursor: 'pointer',
                    }}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    aria-label="Photo suivante"
                    onClick={() => {
                      const i = gallery.indexOf(activeImage);
                      setActiveImage(gallery[(i + 1) % gallery.length]);
                    }}
                    style={{
                      position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                      width: '2.25rem', height: '2.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: 'rgba(5,6,5,0.7)', border: '1px solid var(--border)', color: 'var(--text)', cursor: 'pointer',
                    }}
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>

            {gallery.length > 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.85rem' }}>
                {gallery.map(url => (
                  <button
                    key={url}
                    onClick={() => setActiveImage(url)}
                    style={{
                      width: '4.25rem', height: '4.25rem', padding: 0, cursor: 'pointer', overflow: 'hidden',
                      background: 'var(--surface)',
                      border: activeImage === url ? '2px solid var(--accent)' : '1px solid var(--border)',
                    }}
                  >
                    <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div>
            {product.category && (
              <span className="eyebrow">{product.category.name}</span>
            )}
            <h1 className="display-lg" style={{ color: 'var(--text)', marginTop: '0.5rem', lineHeight: 1.1 }}>
              {product.name}
            </h1>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginTop: '1.25rem' }}>
              <span style={{ fontFamily: 'Impact, Arial Black, sans-serif', fontSize: '1.8rem', color: 'var(--accent)' }}>
                {formatPrice(product.price)}
              </span>
              {product.original_price && (
                <>
                  <span style={{ fontSize: '1.05rem', color: 'var(--muted)', textDecoration: 'line-through' }}>
                    {formatPrice(product.original_price)}
                  </span>
                  {product.discount_percent && (
                    <span style={{
                      fontSize: '0.7rem', fontWeight: 700, padding: '0.3rem 0.6rem',
                      background: 'var(--accent)', color: 'var(--deep)',
                    }}>
                      -{product.discount_percent}%
                    </span>
                  )}
                </>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '1.25rem' }}>
              {product.is_electric && (
                <span style={{
                  display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem',
                  padding: '0.4rem 0.75rem', background: 'rgba(46,221,14,0.08)', border: '1px solid var(--border)', color: 'var(--accent)',
                }}>
                  <Zap size={11} /> Électrique
                </span>
              )}
              <span style={{
                display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem',
                padding: '0.4rem 0.75rem', background: 'var(--surface)', border: '1px solid var(--border)',
                color: product.is_available ? 'var(--text)' : 'var(--dim)', opacity: product.is_available ? 1 : 0.7,
              }}>
                {product.is_available ? <CheckCircle size={11} /> : <XCircle size={11} />}
                {product.is_available ? 'En stock' : 'Hors stock'}
              </span>
            </div>

            {product.description && (
              <p style={{ marginTop: '1.75rem', fontSize: '0.9rem', color: 'var(--dim)', lineHeight: 1.75 }}>
                {product.description}
              </p>
            )}

            {/* Quick info */}
            <div className="grid grid-cols-2" style={{ gap: '1rem', marginTop: '1.75rem' }}>
              {product.brand && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Tag size={14} color="var(--accent)" />
                  <div>
                    <p style={{ fontSize: '0.62rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>Marque</p>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{product.brand}</p>
                  </div>
                </div>
              )}
              {product.model && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Package size={14} color="var(--accent)" />
                  <div>
                    <p style={{ fontSize: '0.62rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>Modèle</p>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{product.model}</p>
                  </div>
                </div>
              )}
              {product.year && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Calendar size={14} color="var(--accent)" />
                  <div>
                    <p style={{ fontSize: '0.62rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>Année</p>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{product.year}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Specifications */}
            {product.specifications && Object.keys(product.specifications).length > 0 && (
              <div style={{ marginTop: '2rem', border: '1px solid var(--border)' }}>
                <div style={{ padding: '0.85rem 1.1rem', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                  <span className="eyebrow" style={{ marginBottom: 0 }}>Spécifications techniques</span>
                </div>
                <div>
                  {Object.entries(product.specifications).map(([key, val]) => (
                    <div key={key} style={{ display: 'flex', padding: '0.65rem 1.1rem', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--dim)', width: '50%' }}>{key}</span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text)', width: '50%' }}>{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.85rem', marginTop: '2.25rem' }}>
              <a
                href={`/api/v1/products/${product.slug}/devis`}
                className="btn-primary"
                style={{ flex: 1, justifyContent: 'center' }}
              >
                <Download size={15} /> Télécharger le devis
              </a>
              <Link to="/contact" className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>
                Nous contacter
              </Link>
            </div>
          </div>
        </div>
          );
        })()}
      </div>
    </div>
  );
}
