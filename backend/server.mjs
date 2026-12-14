import http from 'node:http';
import { createAuthService } from './authService.mjs';

const MAX_BODY_BYTES = 64 * 1024;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON request body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  if (res.headersSent) return;
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

export function createAuthMiddleware(options) {
  const authService = createAuthService(options);

  return async function authApiMiddleware(req, res, next) {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    if (!reqUrl.pathname.startsWith('/api/auth/')) {
      if (next) next();
      return false;
    }

    try {
      if (req.method === 'GET' && reqUrl.pathname === '/api/auth/check-gmail') {
        const username = reqUrl.searchParams.get('username') || '';
        const result = authService.checkGmailAvailability(username);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const result = authService.registerUser(body);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/send-otp') {
        const body = await readJsonBody(req);
        const result = await authService.sendRegistrationOtp(body);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/verify-otp') {
        const body = await readJsonBody(req);
        const result = authService.verifyRegistrationOtp(body);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const result = authService.loginUser(body);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/verify-password') {
        const body = await readJsonBody(req);
        const result = authService.verifyPassword(body);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/reset-password') {
        const body = await readJsonBody(req);
        const result = authService.resetPassword(body);
        sendJson(res, result.status, result.body);
        return true;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/auth/sync-legacy') {
        const body = await readJsonBody(req);
        const result = authService.syncExistingAccounts(body?.accounts || []);
        sendJson(res, result.status, result.body);
        return true;
      }

      sendJson(res, 404, { success: false, message: 'Auth endpoint not found' });
      return true;
    } catch (err) {
      sendJson(res, 400, {
        success: false,
        message: err instanceof Error ? err.message : 'Bad request',
      });
      return true;
    }
  };
}

// Allow starting standalone backend HTTP server (`node backend/server.mjs`)
const isDirectRun = process.argv[1] && process.argv[1].endsWith('server.mjs');
if (isDirectRun) {
  const port = Number(process.env.AUTH_PORT || 4000);
  const middleware = createAuthMiddleware();
  const server = http.createServer(async (req, res) => {
    const handled = await middleware(req, res);
    if (!handled && !res.headersSent) {
      sendJson(res, 404, { error: 'Not found' });
    }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`TradeSense Pro Auth & OTP Server listening on http://127.0.0.1:${port}`);
  });
}
