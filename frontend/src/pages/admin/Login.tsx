import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Logo from '../../components/Logo';

export default function AdminLogin() {
  const [email, setEmail] = useState('admin@motorelm.ma');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      navigate('/admin/dashboard');
    } catch (err: unknown) {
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

        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '2.25rem' }}>
          <h2 className="display-lg" style={{ fontSize: '1.3rem', color: 'var(--text)', marginBottom: '1.75rem' }}>Connexion</h2>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div>
              <label style={labelStyle}>Email</label>
              <input
                type="email"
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
        </div>
      </div>
    </div>
  );
}
