import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createAuthMiddleware } from './backend/server.mjs';

function tradeSenseAuthPlugin(): Plugin {
  const authMiddleware = createAuthMiddleware();
  return {
    name: 'tradesense-auth-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await authMiddleware(req, res, next);
        if (!handled) {
          // next() already invoked when route did not match /api/auth/
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        await authMiddleware(req, res, next);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tradeSenseAuthPlugin()],
  server: {
    port: 3000,
    open: false,
    host: true,
    proxy: {
      '/api/yfinance': {
        target: 'https://query1.finance.yahoo.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/yfinance/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        configure: (proxy) => {
          proxy.on('error', (err, _req, res) => {
            // Gracefully handle network/DNS drops without flooding red error stack traces in terminal
            if (res && !res.headersSent) {
              res.writeHead(502, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Proxy unreachable, using fallback data', code: err.message }));
            }
          });
        }
      }
    }
  }
});
