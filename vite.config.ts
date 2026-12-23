import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { handleNotesRequest } from './server/notes-api.mjs'
import { handleCommunityRequest } from './server/community-api.mjs'
import { handleContactRequest } from './server/contact-api.mjs'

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
        const path = req.url?.split('?')[0]
        if (path === '/api/community') return void handleCommunityRequest(req, res, { development: true, env })
        if (path === '/api/contact') return void handleContactRequest(req, res, { env })
        if (path === '/api/notes') return void handleNotesRequest(req, res, { development: true, env })
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path === '/api/community') return void handleCommunityRequest(req, res, { development: true, env })
        if (path === '/api/contact') return void handleContactRequest(req, res, { env })
        if (path === '/api/notes') return void handleNotesRequest(req, res, { development: true, env })
        next()
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env } as Record<string, string>
  return { plugins: [react(), tailwindcss(), notesApi(env), spaFallback()] }
})
