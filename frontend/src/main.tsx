import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initInstallPrompt } from './lib/install'
import { initErrorReporter } from './lib/errorReporter'
import ErrorBoundary from './components/ErrorBoundary'

initErrorReporter()
initInstallPrompt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

// PWA service worker (offline app shell + image cache). Production build only:
// in development it would serve stale source files, so any previously
// installed worker is removed instead.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* not supported here (e.g. plain http on LAN) */ });
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  } else {
    navigator.serviceWorker.getRegistrations()
      .then(regs => regs.forEach(r => r.unregister()))
      .catch(() => {});
  }
}
