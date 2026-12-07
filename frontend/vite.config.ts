import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Same-origin proxy to the Laravel API — used by `npm run dev` AND by
// `npm run preview` (production build, needed to test the PWA / offline mode).
const proxy = {
  '/api': {
    target: 'http://localhost:8000',
    changeOrigin: true,
  },
  '/storage': {
    target: 'http://localhost:8000',
    changeOrigin: true,
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
})
