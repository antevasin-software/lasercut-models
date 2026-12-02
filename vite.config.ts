/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { claudeFromKey, handleChangeRequest, handleSketchRequest, jsonRoute } from './server/sketchRoute.ts'

/**
 * Adds the Claude routes to the dev and preview servers: POST /api/read-sketch
 * and POST /api/describe-change. The Anthropic API key is read here, on the
 * server, from ANTHROPIC_API_KEY (put it in .env.local, which is not committed).
 * It is never sent to the browser: only VITE_-prefixed variables reach the app.
 */
function claudeRoutes(apiKey: string | undefined): Plugin {
  const create = claudeFromKey(apiKey)
  const sketch = jsonRoute((body) => handleSketchRequest(body, create))
  const change = jsonRoute((body) => handleChangeRequest(body, create))
  return {
    name: 'claude-routes',
    configureServer(server) {
      server.middlewares.use('/api/read-sketch', sketch)
      server.middlewares.use('/api/describe-change', change)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/read-sketch', sketch)
      server.middlewares.use('/api/describe-change', change)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), claudeRoutes(env.ANTHROPIC_API_KEY)],
    server: { port: 5180, strictPort: true },
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  }
})
