/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { claudeFromKey, handleChangeRequest, handleSketchRequest, jsonRoute } from './server/sketchRoute.ts'
import { guarded, guardSettings, makeGuard } from './server/guard.ts'

/**
 * Adds the Claude routes to the dev and preview servers: POST /api/read-sketch
 * and POST /api/describe-change. The Anthropic API key is read here, on the
 * server, from ANTHROPIC_API_KEY (put it in .env.local, which is not committed).
 * It is never sent to the browser: only VITE_-prefixed variables reach the app.
 * The same passcode and limits as the production server (server/guard.ts), but
 * the passcode is optional here: set CLAUDE_PASSCODE in .env.local to try it.
 */
function claudeRoutes(env: Record<string, string>): Plugin {
  const create = claudeFromKey(env.ANTHROPIC_API_KEY)
  const guard = makeGuard(guardSettings(env, false))
  const sketch = guarded(guard, false, jsonRoute((body) => handleSketchRequest(body, create)))
  const change = guarded(guard, false, jsonRoute((body) => handleChangeRequest(body, create)))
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
    plugins: [react(), claudeRoutes(env)],
    server: { port: 5180, strictPort: true },
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  }
})
