import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { handleNotesRequest } from './server/notes-api.mjs'

/** GitHub Pages: serve the SPA for /work, /about, etc. on refresh/direct links */
function spaFallback(): Plugin {
  return {
    name: 'spa-fallback',
    closeBundle() {
      const index = resolve('dist/index.html')
      const fallback = resolve('dist/404.html')
      if (existsSync(index)) copyFileSync(index, fallback)
    },
  }
}

function notesApi(env: Record<string, string>): Plugin {
  return {
    name: 'portfolio-notes-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/api/notes') return next()
        void handleNotesRequest(req, res, { development: true, env })
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/api/notes') return next()
        void handleNotesRequest(req, res, { development: true, env })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env } as Record<string, string>
  return { plugins: [react(), tailwindcss(), notesApi(env), spaFallback()] }
})
