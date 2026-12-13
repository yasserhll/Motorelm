import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Zap, ChevronLeft, ChevronRight, Package, Tag, Calendar, CheckCircle, XCircle, Download, ShoppingCart, Minus, Plus, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import { publicApi } from '../lib/api';
import type { Product } from '../types';
import { ORIGIN, setCanonical, setDescription } from '../lib/seo';

/** SEO: meta description, canonical URL and schema.org Product data for Google. */
function applyProductSeo(p: Product) {
  const brand = [p.brand, p.model, p.year].filter(Boolean).join(' ');
  const desc = (p.description ?? '').replace(/\s+/g, ' ').trim();
  setDescription(
    `${p.name}${brand ? ` (${brand})` : ''} à ${Math.round(p.price)} MAD chez MOTORELM Ben Guerir. ${desc}`.slice(0, 300).trim()
  );
  setCanonical(`/products/${p.slug}`);
  const image = p.image_url ?? p.image_urls?.[0];
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: desc || undefined,
    image: image ? [ORIGIN + image] : undefined,
    sku: String(p.id),
    brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
    model: p.model ?? undefined,
    category: p.category?.name,
    offers: {
      '@type': 'Offer',
      url: `${ORIGIN}/products/${p.slug}`,
      priceCurrency: 'MAD',
      price: Number(p.price).toFixed(2),
      availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${ORIGIN}/#business` },
    },
  };
  let el = document.getElementById('product-jsonld');
  if (!el) {
    el = document.createElement('script');
    el.id = 'product-jsonld';
    el.setAttribute('type', 'application/ld+json');
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

function formatPrice(price: number) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(price);
}

export default function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { add, items } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!slug) return;
    publicApi.getProduct(slug)
      .then(r => {
        setProduct(r.data);
        setActiveImage(r.data.image_url ?? r.data.image_urls?.[0] ?? null);
        document.title = `${r.data.name} · MOTORELM Ben Guerir`;
        applyProductSeo(r.data);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => () => { document.getElementById('product-jsonld')?.remove(); }, []);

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
      <div className="max-w-[1600px] mx-auto" style={{ padding: '8rem clamp(1rem, 4vw, 2rem) 4.5rem' }}>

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
                <img src={activeImage} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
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
                    <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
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

            {/* Order */}
            {(() => {
              const canOrder = product.is_available && product.stock > 0;
              const inCart = items.find(i => i.product_id === product.id)?.quantity ?? 0;
              const maxQty = Math.max(0, Math.min(product.stock - inCart, 99));
              const addToCart = (goToCart: boolean) => {
                if (maxQty < 1) { navigate('/cart'); return; }
                add(product, Math.min(qty, maxQty));
                setQty(1);
                if (goToCart) navigate('/cart');
                else { setAdded(true); setTimeout(() => setAdded(false), 2500); }
              };
              return (
                <div style={{ marginTop: '2.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {canOrder ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.7rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>Quantité</span>
                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)' }}>
                          <button aria-label="Diminuer la quantité" className="icon-btn" disabled={qty <= 1} onClick={() => setQty(q => Math.max(1, q - 1))}
                            style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', opacity: qty <= 1 ? 0.35 : 1 }}><Minus size={15} /></button>
                          <span aria-live="polite" style={{ minWidth: '2.25rem', textAlign: 'center', color: 'var(--text)', fontWeight: 700 }}>{qty}</span>
                          <button aria-label="Augmenter la quantité" className="icon-btn" disabled={qty >= maxQty} onClick={() => setQty(q => Math.min(maxQty, q + 1))}
                            style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', opacity: qty >= maxQty ? 0.35 : 1 }}><Plus size={15} /></button>
                        </div>
                        {product.stock <= 3 && <span style={{ fontSize: '0.75rem', color: '#fbbf24' }}>Plus que {product.stock} en stock</span>}
                        {inCart > 0 && <span style={{ fontSize: '0.75rem', color: 'var(--dim)' }}>({inCart} déjà dans le panier)</span>}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '0.85rem' }}>
                        <button onClick={() => addToCart(true)} className="btn-primary" style={{ justifyContent: 'center' }}>
                          <ShoppingCart size={15} /> Commander
                        </button>
                        <button onClick={() => addToCart(false)} className="btn-outline" style={{ justifyContent: 'center', borderColor: added ? 'var(--accent)' : undefined, color: added ? 'var(--accent)' : undefined }}>
                          {added ? <><Check size={15} /> Ajouté au panier</> : <><Plus size={15} /> Ajouter au panier</>}
                        </button>
                      </div>
                    </>
                  ) : (
                    <p style={{ fontSize: '0.85rem', color: '#f87171', padding: '0.85rem 1rem', border: '1px solid rgba(248,113,113,0.3)', background: 'rgba(248,113,113,0.06)' }}>
                      Ce produit est actuellement en rupture de stock. Téléchargez le devis ou contactez-nous pour connaître la date de disponibilité.
                    </p>
                  )}
                  <a href={`/api/v1/products/${product.slug}/devis`} className="btn-outline" style={{ justifyContent: 'center' }}>
                    <Download size={15} /> Télécharger le devis
                  </a>
                  {added && (
                    <Link to="/cart" style={{ fontSize: '0.82rem', color: 'var(--accent)', textAlign: 'center' }}>Voir mon panier →</Link>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
          );
        })()}
      </div>
    </div>
  );
}
