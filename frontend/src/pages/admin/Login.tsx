import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { isNetworkError } from '../../lib/http';
import { useAuth } from '../../contexts/AuthContext';
import Logo from '../../components/Logo';
import InstallApp from '../../components/admin/InstallApp';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [offline, setOffline] = useState(() => navigator.onLine === false);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      navigate('/admin/dashboard');
    } catch (err: unknown) {
      if (isNetworkError(err)) {
        setError("Impossible de joindre le serveur. Vérifiez votre connexion internet puis réessayez.");
        return;
      }
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      if (axiosErr.response?.status === 429) {
        const retryAfter = (err as { response?: { headers?: Record<string, string> } }).response?.headers?.['retry-after'];
        const seconds = retryAfter ? parseInt(retryAfter, 10) : null;
        setError(seconds ? `Trop de tentatives. Réessayez dans ${seconds}s.` : 'Trop de tentatives. Veuillez réessayer dans un instant.');
      } else {
        setError(axiosErr.response?.data?.message ?? 'Email ou mot de passe incorrect.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Already logged in (session kept on this device) → straight to work
  if (user) return <Navigate to="/admin/dashboard" replace />;

  const inputStyle: React.CSSProperties = {
    background: 'var(--deep)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    outline: 'none',
    padding: '0.7rem 0.9rem',
    fontSize: '0.85rem',
    width: '100%',
    transition: 'border-color 0.2s ease',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase',
    color: 'var(--dim)', marginBottom: '0.5rem',
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'var(--deep)' }}>
      <div style={{ width: '100%', maxWidth: '23rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Logo size="md" />
          </div>
          <p style={{ marginTop: '0.85rem', fontSize: '0.75rem', color: 'var(--dim)' }}>Espace Administration</p>
        </div>

        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: 'clamp(1.5rem, 5vw, 2.25rem)' }}>
          <h2 className="display-lg" style={{ fontSize: '1.3rem', color: 'var(--text)', marginBottom: '1.75rem' }}>Connexion</h2>

          {searchParams.get('expired') === '1' && !error && (
            <p style={{ fontSize: '0.78rem', color: '#fbbf24', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              Votre session a expiré. Reconnectez-vous — les modifications faites hors ligne sont conservées et seront envoyées après la connexion.
            </p>
          )}
          {offline && (
            <p style={{ fontSize: '0.78rem', color: '#fbbf24', marginBottom: '1.25rem', lineHeight: 1.5, display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
              <WifiOff size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              Pas de connexion internet. La première connexion nécessite internet ; ensuite, l'application reste connectée et fonctionne même hors ligne.
            </p>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div>
              <label style={labelStyle}>Email</label>
              <input
                type="email"
                autoComplete="username"
                inputMode="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border)')}
              />
            </div>
            <div>
              <label style={labelStyle}>Mot de passe</label>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border)')}
              />
            </div>

            {error && <p style={{ fontSize: '0.8rem', color: '#f87171' }}>{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary" style={{ justifyContent: 'center', marginTop: '0.5rem', opacity: loading ? 0.6 : 1 }}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
          <InstallApp variant="card" />
        </div>
      </div>
    </div>
  );
}
