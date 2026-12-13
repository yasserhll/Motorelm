import { defineConfig, type Plugin } from 'vite'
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

// Unique id of each build. The app compares it with /version.json to detect
// that a new version was deployed and show the "update available" banner.
const BUILD_ID = process.env.MOTORELM_BUILD_ID || Date.now().toString(36)

function versionFile(): Plugin {
  return {
    name: 'motorelm-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  server: { proxy },
  preview: { proxy },
})
