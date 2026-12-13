import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../lib/errorReporter';

/** Catches a crash while rendering: logs it to errors.log and offers a reload instead of a blank page. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError('affichage', error.message, { stack: error.stack, detail: info.componentStack?.slice(0, 1000) ?? undefined });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: '#050605', color: '#e8ede8', textAlign: 'center' }}>
        <div>
          <h1 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>Une erreur est survenue</h1>
          <p style={{ fontSize: '0.9rem', color: '#9aa39a', marginBottom: '1.5rem' }}>Le problème a été enregistré. Rechargez la page pour continuer.</p>
          <button type="button" onClick={() => window.location.reload()} style={{ padding: '0.7rem 1.4rem', background: '#2edd0e', color: '#050605', border: 'none', fontWeight: 700, cursor: 'pointer' }}>
            Recharger la page
          </button>
        </div>
      </div>
    );
  }
}
