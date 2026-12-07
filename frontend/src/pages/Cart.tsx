import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingCart, ChevronLeft, CheckCircle2, Package, Truck, AlertTriangle, Phone } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { publicApi } from '../lib/api';
import { isNetworkError } from '../lib/http';
import { formatMAD } from '../lib/orders';
import type { Product } from '../types';

type Step = 'cart' | 'checkout' | 'done';

interface Confirmation {
  reference: string;
  total: string | number;
  items: { product_name: string; unit_price: string | number; quantity: number; line_total: string | number }[];
  customer_name: string;
  customer_phone: string;
}

const emptyForm = { customer_name: '', customer_phone: '', customer_email: '', customer_address: '', customer_city: '', notes: '', website: '' };

const inputStyle: React.CSSProperties = {
  background: 'var(--deep)', border: '1px solid var(--border)', color: 'var(--text)', outline: 'none',
  padding: '0.75rem 0.9rem', fontSize: '0.9rem', width: '100%', minHeight: '2.85rem', transition: 'border-color 0.2s ease',
};
const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--dim)', marginBottom: '0.45rem',
};

function newKey() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return 'order-' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

export default function Cart() {
  const { items, count, total, setQuantity, remove, clear, refresh } = useCart();
  const [step, setStep] = useState<Step>('cart');
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // Same key for every retry of this checkout → the server never creates 2 orders
  const idempotencyKey = useRef(newKey());

  // Refresh prices / stock / availability from the server when the cart opens
  const ids = items.map(i => i.slug).join(',');
  useEffect(() => {
    if (!ids) return;
    const slugs = ids.split(',');
    Promise.allSettled(slugs.map(slug => publicApi.getProduct(slug))).then(results => {
      const fresh: Product[] = [];
      const missing: number[] = [];
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') fresh.push(r.value.data);
        else if ((r.reason as { response?: { status?: number } })?.response?.status === 404) {
          const item = items.find(x => x.slug === slugs[i]);
          if (item) missing.push(item.product_id);
        }
      });
      refresh(fresh, missing);
    });
    // Only on open / when the set of products changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, refresh]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);

  const unavailable = items.filter(i => !i.available);
  const orderable = items.filter(i => i.available);

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(f => ({ ...f, [k]: e.target.value }));
    setErrors(er => ({ ...er, [k]: '' }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setGlobalError('');
    setErrors({});
    try {
      const res = await publicApi.createOrder({
        ...form,
        customer_city: form.customer_city || null,
        notes: form.notes || null,
        website: form.website || undefined,
        items: orderable.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
      }, idempotencyKey.current);
      setConfirmation({ ...res.data, customer_name: form.customer_name, customer_phone: form.customer_phone });
      clear();
      idempotencyKey.current = newKey();
      setStep('done');
    } catch (err) {
      if (isNetworkError(err)) {
        setGlobalError("Connexion impossible. Vérifiez votre connexion internet puis cliquez à nouveau sur « Confirmer » : votre commande ne sera pas enregistrée deux fois.");
      } else {
        const data = (err as { response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } } }).response;
        if (data?.status === 429) {
          setGlobalError('Trop de commandes envoyées. Réessayez dans quelques minutes.');
        } else if (data?.data?.errors) {
          const fieldErrors: Record<string, string> = {};
          Object.entries(data.data.errors).forEach(([k, v]) => { fieldErrors[k.startsWith('items') ? 'items' : k] = v.join(' '); });
          setErrors(fieldErrors);
          if (fieldErrors.items) {
            setGlobalError(fieldErrors.items);
            // Stock/availability changed: refresh the cart and go back to it
            setStep('cart');
          }
        } else {
          setGlobalError(data?.data?.message ?? 'Une erreur est survenue. Réessayez.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const field = (k: keyof typeof emptyForm, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label style={labelStyle} htmlFor={`f-${k}`}>{label}</label>
      <input id={`f-${k}`} style={{ ...inputStyle, borderColor: errors[k] ? '#f87171' : 'var(--border)' }} value={form[k]} onChange={set(k)} {...props} />
      {errors[k] && <p style={{ fontSize: '0.75rem', color: '#f87171', marginTop: '0.35rem' }}>{errors[k]}</p>}
    </div>
  );

  const page: React.CSSProperties = { background: 'var(--deep)', minHeight: '100vh' };
  const wrap = 'max-w-[1200px] mx-auto';
  const wrapStyle: React.CSSProperties = { padding: '8.5rem clamp(1rem, 4vw, 2rem) 4.5rem' };

  // ── Step 3: confirmation ──────────────────────────────────
  if (step === 'done' && confirmation) {
    return (
      <div style={page}>
        <div className={wrap} style={{ ...wrapStyle, maxWidth: '44rem' }}>
          <div style={{ textAlign: 'center' }}>
            <CheckCircle2 size={56} color="var(--accent)" style={{ margin: '0 auto' }} />
            <h1 className="display-lg" style={{ color: 'var(--text)', marginTop: '1.25rem' }}>Merci pour votre commande !</h1>
            <p style={{ color: 'var(--dim)', marginTop: '0.75rem', lineHeight: 1.7 }}>
              {confirmation.customer_name}, votre commande est enregistrée. Nous vous appellerons au{' '}
              <strong style={{ color: 'var(--text)' }}>{confirmation.customer_phone}</strong> pour confirmer la livraison.
            </p>
          </div>
          <div style={{ marginTop: '2rem', background: 'var(--surface)', border: '1px solid var(--border)', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', paddingBottom: '1rem', borderBottom: '1px solid var(--border)' }}>
              <div>
                <p style={labelStyle}>N° de commande</p>
                <p className="font-display" style={{ fontSize: '1.35rem', color: 'var(--accent)', letterSpacing: '0.04em' }}>{confirmation.reference}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={labelStyle}>Total à payer à la livraison</p>
                <p className="font-display" style={{ fontSize: '1.35rem', color: 'var(--text)' }}>{formatMAD(confirmation.total)}</p>
              </div>
            </div>
            {confirmation.items.map((it, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '0.7rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text)' }}>{it.quantity} × {it.product_name}</span>
                <span style={{ color: 'var(--dim)', whiteSpace: 'nowrap' }}>{formatMAD(it.line_total)}</span>
              </div>
            ))}
            <p style={{ fontSize: '0.78rem', color: 'var(--dim)', marginTop: '1rem', lineHeight: 1.6 }}>
              Conservez votre numéro de commande. Pour toute question, contactez-nous en le mentionnant.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '2rem' }}>
            <Link to="/products" className="btn-primary">Continuer mes achats</Link>
            <Link to="/contact" className="btn-outline">Nous contacter</Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Empty cart ────────────────────────────────────────────
  if (count === 0) {
    return (
      <div style={page}>
        <div className={wrap} style={{ ...wrapStyle, textAlign: 'center' }}>
          <ShoppingCart size={56} color="var(--muted)" style={{ margin: '0 auto' }} />
          <h1 className="display-lg" style={{ color: 'var(--text)', marginTop: '1.25rem' }}>Votre panier est vide</h1>
          <p style={{ color: 'var(--dim)', marginTop: '0.75rem' }}>Parcourez nos produits et ajoutez-les à votre panier.</p>
          <Link to="/products" className="btn-primary" style={{ marginTop: '2rem' }}>Voir les produits</Link>
        </div>
      </div>
    );
  }

  const summary = (
    <aside style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '1.5rem', position: 'sticky', top: '6rem' }}>
      <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)', marginBottom: '1rem' }}>Récapitulatif</h2>
      {orderable.map(i => (
        <div key={i.product_id} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', fontSize: '0.82rem', padding: '0.4rem 0' }}>
          <span style={{ color: 'var(--dim)' }}>{i.quantity} × {i.name}</span>
          <span style={{ color: 'var(--text)', whiteSpace: 'nowrap' }}>{formatMAD(i.price * i.quantity)}</span>
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--border)', marginTop: '0.75rem', paddingTop: '0.9rem' }}>
        <span style={{ color: 'var(--text)', fontWeight: 600 }}>Total</span>
        <span className="font-display" style={{ fontSize: '1.5rem', color: 'var(--accent)' }}>{formatMAD(total)}</span>
      </div>
      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', marginTop: '1rem', fontSize: '0.75rem', color: 'var(--dim)', lineHeight: 1.6 }}>
        <Truck size={15} color="var(--accent)" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
        Paiement à la livraison. Nous vous appelons pour confirmer la commande et la date de livraison.
      </div>
      {step === 'cart' && (
        <button
          className="btn-primary"
          disabled={orderable.length === 0}
          onClick={() => { setGlobalError(''); setStep('checkout'); }}
          style={{ width: '100%', justifyContent: 'center', marginTop: '1.25rem', opacity: orderable.length ? 1 : 0.5 }}
        >
          Passer la commande
        </button>
      )}
    </aside>
  );

  return (
    <div style={page}>
      <div className={wrap} style={wrapStyle}>
        {/* Steps */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.72rem', color: 'var(--dim)', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
          <span style={{ color: step === 'cart' ? 'var(--accent)' : 'var(--dim)', fontWeight: 700 }}>1. Panier</span>
          <span>›</span>
          <span style={{ color: step === 'checkout' ? 'var(--accent)' : 'var(--dim)', fontWeight: 700 }}>2. Vos coordonnées</span>
          <span>›</span>
          <span>3. Confirmation</span>
        </div>
        <h1 className="display-lg" style={{ color: 'var(--text)', marginBottom: '1.75rem' }}>
          {step === 'cart' ? 'Mon panier' : 'Finaliser la commande'}
        </h1>

        {globalError && (
          <div role="alert" style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', padding: '0.85rem 1rem', fontSize: '0.85rem', color: '#f87171', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.2rem' }} /> {globalError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3" style={{ gap: '1.5rem', alignItems: 'start' }}>
          <div className="lg:col-span-2">
            {step === 'cart' ? (
              <>
                {unavailable.length > 0 && (
                  <p style={{ fontSize: '0.8rem', color: '#fbbf24', marginBottom: '1rem', lineHeight: 1.6 }}>
                    Certains produits ne sont plus disponibles : ils ne seront pas commandés. Vous pouvez les retirer du panier.
                  </p>
                )}
                <div style={{ border: '1px solid var(--border)' }}>
                  {items.map(i => (
                    <div key={i.product_id} style={{ display: 'flex', gap: '1rem', padding: '1rem', background: 'var(--surface)', borderBottom: '1px solid var(--border)', alignItems: 'center', flexWrap: 'wrap', opacity: i.available ? 1 : 0.55 }}>
                      <Link to={`/products/${i.slug}`} style={{ flexShrink: 0, width: '5.5rem', height: '5.5rem', background: 'var(--lift)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {i.image_url
                          ? <img src={i.image_url} alt={i.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                          : <Package size={24} color="var(--muted)" />}
                      </Link>
                      <div style={{ flex: '1 1 10rem', minWidth: 0 }}>
                        <Link to={`/products/${i.slug}`} style={{ color: 'var(--text)', fontWeight: 600, fontSize: '0.9rem', textDecoration: 'none' }}>{i.name}</Link>
                        <p style={{ color: 'var(--accent)', fontSize: '0.85rem', marginTop: '0.25rem' }}>{formatMAD(i.price)}</p>
                        {!i.available && <p style={{ color: '#f87171', fontSize: '0.75rem', marginTop: '0.25rem' }}>Plus disponible</p>}
                        {i.available && i.stock > 0 && i.stock <= 3 && <p style={{ color: '#fbbf24', fontSize: '0.72rem', marginTop: '0.25rem' }}>Plus que {i.stock} en stock</p>}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
                        {i.available && (
                          <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)' }}>
                            <button aria-label="Diminuer la quantité" className="icon-btn" disabled={i.quantity <= 1} onClick={() => setQuantity(i.product_id, i.quantity - 1)}
                              style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', opacity: i.quantity <= 1 ? 0.35 : 1 }}><Minus size={14} /></button>
                            <span aria-live="polite" style={{ minWidth: '2rem', textAlign: 'center', color: 'var(--text)', fontWeight: 600 }}>{i.quantity}</span>
                            <button aria-label="Augmenter la quantité" className="icon-btn" disabled={i.quantity >= i.stock} onClick={() => setQuantity(i.product_id, i.quantity + 1)}
                              style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', opacity: i.quantity >= i.stock ? 0.35 : 1 }}><Plus size={14} /></button>
                          </div>
                        )}
                        <span style={{ minWidth: '6rem', textAlign: 'right', color: 'var(--text)', fontWeight: 600, fontSize: '0.9rem' }}>
                          {i.available ? formatMAD(i.price * i.quantity) : '—'}
                        </span>
                        <button aria-label={`Retirer ${i.name} du panier`} className="icon-btn" onClick={() => remove(i.product_id)}
                          style={{ background: 'none', border: 'none', color: 'var(--dim)', cursor: 'pointer' }}><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
                <Link to="/products" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginTop: '1.25rem', color: 'var(--dim)', fontSize: '0.85rem', textDecoration: 'none' }}>
                  <ChevronLeft size={15} /> Continuer mes achats
                </Link>
              </>
            ) : (
              <form onSubmit={submit} style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: 'clamp(1.25rem, 4vw, 2rem)', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1.1rem' }}>
                  <div className="sm:col-span-2">
                    {field('customer_name', 'Nom complet *', { required: true, minLength: 3, autoComplete: 'name', placeholder: 'Prénom et nom' })}
                  </div>
                  {field('customer_phone', 'Téléphone *', { required: true, type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '06 12 34 56 78', pattern: '[0-9+\\s\\-\\(\\)\\.]{8,20}', title: 'Chiffres, espaces, +, -, ( ) uniquement' })}
                  {field('customer_email', 'Email *', { required: true, type: 'email', inputMode: 'email', autoComplete: 'email', placeholder: 'vous@exemple.com' })}
                  <div className="sm:col-span-2">
                    {field('customer_address', 'Adresse de livraison *', { required: true, minLength: 5, autoComplete: 'street-address', placeholder: 'N°, rue, quartier' })}
                  </div>
                  {field('customer_city', 'Ville', { autoComplete: 'address-level2', placeholder: 'Ben Guerir' })}
                  <div className="sm:col-span-2">
                    <label style={labelStyle} htmlFor="f-notes">Remarque (facultatif)</label>
                    <textarea id="f-notes" rows={3} style={{ ...inputStyle, resize: 'vertical' }} value={form.notes} onChange={set('notes')} placeholder="Horaire de livraison préféré, couleur souhaitée…" />
                  </div>
                </div>
                {/* Honeypot — hidden from humans */}
                <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')}
                  style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} name="website" />
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.5rem' }}>
                  <button type="button" onClick={() => setStep('cart')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: 'none', border: 'none', color: 'var(--dim)', cursor: 'pointer', fontSize: '0.85rem', minHeight: '2.5rem' }}>
                    <ChevronLeft size={15} /> Retour au panier
                  </button>
                  <button type="submit" disabled={submitting} className="btn-primary" style={{ opacity: submitting ? 0.6 : 1 }}>
                    <CheckCircle2 size={15} /> {submitting ? 'Envoi en cours…' : `Confirmer la commande · ${formatMAD(total)}`}
                  </button>
                </div>
                <p style={{ display: 'flex', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--dim)', lineHeight: 1.6 }}>
                  <Phone size={14} style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                  Aucun paiement en ligne : vous payez à la livraison, après notre appel de confirmation.
                </p>
              </form>
            )}
          </div>
          {summary}
        </div>
      </div>
    </div>
  );
}
