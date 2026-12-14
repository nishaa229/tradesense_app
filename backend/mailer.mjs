import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Loads .env variables lazily (without overriding process.env values or logging secrets).
 */
function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  const vars = {};
  if (!fs.existsSync(envPath)) return vars;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      vars[key] = val;
    }
  } catch {
    // Ignore malformed optional .env file
  }
  return vars;
}

function getSmtpConfig() {
  const fileEnv = loadDotEnv();
  const pick = (k) => process.env[k] || fileEnv[k] || '';
  const user = pick('GMAIL_USER') || pick('SMTP_USER');
  const pass = pick('GMAIL_APP_PASSWORD') || pick('SMTP_PASS');
  const host = pick('SMTP_HOST') || 'smtp.gmail.com';
  const port = Number(pick('SMTP_PORT') || 465);

  return { host, port, user, pass };
}

/**
 * Minimal RFC 5321 SMTP-over-TLS client with zero external package dependencies.
 */
function sendRawSmtpTls({ host, port, user, pass, to, subject, text, html }) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port, servername: host, timeout: 10000 });
    let buffer = '';
    let settled = false;
    let step = 0;

    const finish = (err, info) => {
      if (settled) return;
      settled = true;
      try {
        socket.end();
      } catch {}
      if (err) reject(err);
      else resolve(info);
    };

    const boundary = `ts_${Date.now().toString(16)}`;
    const messageBody = [
      `From: "TradeSense Pro Security" <${user}>`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      text,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      '',
      html,
      '',
      `--${boundary}--`,
      '.',
    ].join('\r\n');

    const commands = [
      () => `EHLO localhost\r\n`,
      () => `AUTH LOGIN\r\n`,
      () => `${Buffer.from(user).toString('base64')}\r\n`,
      () => `${Buffer.from(pass).toString('base64')}\r\n`,
      () => `MAIL FROM:<${user}>\r\n`,
      () => `RCPT TO:<${to}>\r\n`,
      () => `DATA\r\n`,
      () => `${messageBody}\r\n`,
      () => `QUIT\r\n`,
    ];

    socket.on('timeout', () => finish(new Error('SMTP connection timed out')));
    socket.on('error', (err) => finish(err));

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line || /^\d{3}-/.test(line)) continue; // multi-line response continuation
        const code = Number(line.slice(0, 3));
        if (Number.isNaN(code) || code >= 400) {
          finish(new Error(`SMTP rejected step ${step} (${code}): ${line}`));
          return;
        }
        if (step < commands.length) {
          socket.write(commands[step]());
          step++;
        } else {
          finish(null, { accepted: to });
          return;
        }
      }
    });
  });
}

export async function sendVerificationOtpEmail({ toEmail, recipientName, otp, expiresMinutes }) {
  const cfg = getSmtpConfig();

  const subject = `${otp} is your TradeSense Pro verification code`;
  const text = [
    `Hello ${recipientName},`,
    '',
    `Your TradeSense Pro Gmail verification OTP is: ${otp}`,
    `This code expires in ${expiresMinutes} minutes.`,
    '',
    'If you did not initiate this sign up, please ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px;">
      <h2 style="margin: 0 0 8px; color: #111827;">TradeSense Pro Verification</h2>
      <p style="color: #4b5563; font-size: 14px; line-height: 1.5;">
        Hi ${recipientName.replace(/[<>]/g, '')}, enter the 6-digit code below to verify <strong>${toEmail}</strong> and activate your trading account:
      </p>
      <div style="margin: 20px 0; padding: 16px; background: #111827; color: #ffffff; font-size: 28px; font-weight: 800; letter-spacing: 6px; text-align: center; border-radius: 12px; font-family: monospace;">
        ${otp}
      </div>
      <p style="color: #6b7280; font-size: 12px;">
        Expires in ${expiresMinutes} minutes. Never share this OTP with anyone.
      </p>
    </div>
  `;

  if (cfg.user && cfg.pass) {
    await sendRawSmtpTls({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      pass: cfg.pass,
      to: toEmail,
      subject,
      text,
      html,
    });
    return { delivered: true, mode: 'smtp' };
  }

  // Local development fallback when SMTP credentials are not set in .env
  console.info(`[TradeSense Auth] Verification OTP generated for ${toEmail} (expires in ${expiresMinutes}m). Configure GMAIL_USER & GMAIL_APP_PASSWORD in .env for live SMTP email delivery.`);
  return { delivered: false, mode: 'dev_preview' };
}
