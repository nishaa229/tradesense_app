import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  canonicalGmailEmail,
  validateGmailUsername,
  validateLoginEmail,
  validateMobileNumber,
} from './validation.mjs';
import { sendVerificationOtpEmail } from './mailer.mjs';

const DEFAULT_STORE_PATH = path.resolve(process.cwd(), 'backend', 'data', 'authStore.json');

export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const MAX_OTP_ATTEMPTS = 5;

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(String(password), salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashOtp(secret, email, otp, expiresAt) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}|${otp}|${expiresAt}`)
    .digest('hex');
}

function verifyOtpHash(secret, email, otp, expiresAt, expectedHash) {
  const actualHex = hashOtp(secret, email, otp, expiresAt);
  const actualBuf = Buffer.from(actualHex, 'hex');
  const expectedBuf = Buffer.from(String(expectedHash || ''), 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function sanitizeUser(record) {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    phone: record.phone || '',
    isGuest: Boolean(record.isGuest),
    emailVerified: record.emailVerified !== false,
    joinedAt: record.joinedAt,
    notificationsEnabled: record.notificationsEnabled !== false,
  };
}

function createSeedUsers() {
  const now = Date.now();
  return [
    {
      id: 'usr-default',
      name: 'Nisha Parmar',
      email: 'nisha@tradesense.pro',
      phone: '9876543210',
      isGuest: false,
      emailVerified: true,
      joinedAt: now - 86400000,
      notificationsEnabled: true,
      passwordHash: hashPassword('123456'),
    },
    {
      id: 'usr-demo',
      name: 'Trader Alex',
      email: 'trader@tradesense.com',
      phone: '9123456780',
      isGuest: false,
      emailVerified: true,
      joinedAt: now - 172800000,
      notificationsEnabled: true,
      passwordHash: hashPassword('123456'),
    },
  ];
}

export function createAuthService({ storeFilePath = DEFAULT_STORE_PATH, sendMailFn = sendVerificationOtpEmail } = {}) {
  function loadStore() {
    fs.mkdirSync(path.dirname(storeFilePath), { recursive: true });
    if (fs.existsSync(storeFilePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(storeFilePath, 'utf8'));
        return {
          otpSecret: parsed.otpSecret || crypto.randomBytes(32).toString('hex'),
          users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : createSeedUsers(),
          pendingVerifications:
            parsed.pendingVerifications && typeof parsed.pendingVerifications === 'object'
              ? parsed.pendingVerifications
              : {},
        };
      } catch {
        // Recover with seeded store if file was corrupted
      }
    }
    const initial = {
      otpSecret: crypto.randomBytes(32).toString('hex'),
      users: createSeedUsers(),
      pendingVerifications: {},
    };
    saveStore(initial);
    return initial;
  }

  function saveStore(store) {
    fs.mkdirSync(path.dirname(storeFilePath), { recursive: true });
    const tmpPath = `${storeFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, storeFilePath);
  }

  function findDuplicateUser(store, { email, phone, name }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const canonEmail = canonicalGmailEmail(cleanEmail);
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    const cleanName = String(name || '').trim().toLowerCase();

    const byEmail = store.users.find((u) => {
      const uEmail = String(u.email || '').trim().toLowerCase();
      return uEmail === cleanEmail || (cleanEmail.endsWith('@gmail.com') && canonicalGmailEmail(uEmail) === canonEmail);
    });
    if (byEmail) {
      return {
        field: 'email',
        message: 'This Gmail address is already registered! Please Sign In instead.',
      };
    }

    if (cleanPhone) {
      const byPhone = store.users.find((u) => String(u.phone || '').replace(/\D/g, '') === cleanPhone);
      if (byPhone) {
        return {
          field: 'phone',
          message: 'An account with this mobile number already exists! Please Sign In.',
        };
      }
    }

    if (cleanName) {
      const byName = store.users.find((u) => String(u.name || '').trim().toLowerCase() === cleanName);
      if (byName) {
        return {
          field: 'name',
          message: 'A trader profile with this name already exists. Please choose a unique name.',
        };
      }
    }

    return null;
  }

  return {
    checkGmailAvailability(username) {
      const check = validateGmailUsername(username);
      if (!check.valid) {
        return {
          status: 400,
          body: { valid: false, available: false, email: check.email, error: check.error },
        };
      }

      const store = loadStore();
      const dup = findDuplicateUser(store, { email: check.email });
      if (dup) {
        return {
          status: 200,
          body: { valid: true, available: false, email: check.email, error: dup.message },
        };
      }

      return {
        status: 200,
        body: { valid: true, available: true, email: check.email, error: null },
      };
    },

    registerUser({ name, username, phone, password }) {
      const cleanName = String(name || '').trim();
      if (cleanName.length < 2) {
        return {
          status: 400,
          body: { success: false, field: 'name', message: 'Please enter your full name (at least 2 characters).' },
        };
      }

      const gmailCheck = validateGmailUsername(username);
      if (!gmailCheck.valid) {
        return {
          status: 400,
          body: { success: false, field: 'username', message: gmailCheck.error },
        };
      }

      const mobileCheck = validateMobileNumber(phone);
      if (!mobileCheck.valid) {
        return {
          status: 400,
          body: { success: false, field: 'phone', message: mobileCheck.error },
        };
      }

      const passStr = String(password || '');
      if (passStr.length < 4) {
        return {
          status: 400,
          body: { success: false, field: 'password', message: 'Password must be at least 4 characters.' },
        };
      }

      const store = loadStore();
      const duplicate = findDuplicateUser(store, {
        email: gmailCheck.email,
        phone: mobileCheck.normalized,
        name: cleanName,
      });

      if (duplicate) {
        return {
          status: 409,
          body: { success: false, field: duplicate.field, message: duplicate.message },
        };
      }

      const newUserRecord = {
        id: `usr-${Date.now()}-${crypto.randomInt(100, 999)}`,
        name: cleanName,
        email: gmailCheck.email,
        phone: mobileCheck.normalized,
        isGuest: false,
        emailVerified: true,
        joinedAt: Date.now(),
        notificationsEnabled: true,
        passwordHash: hashPassword(passStr),
      };

      store.users.push(newUserRecord);
      delete store.pendingVerifications[gmailCheck.email];
      saveStore(store);

      const safeUser = sanitizeUser(newUserRecord);
      return {
        status: 201,
        body: {
          success: true,
          user: safeUser,
          message: `Account created successfully! Welcome, ${safeUser.name}!`,
        },
      };
    },

    async sendRegistrationOtp({ name, username, phone, password }) {
      const cleanName = String(name || '').trim();
      if (cleanName.length < 2) {
        return {
          status: 400,
          body: { success: false, field: 'name', message: 'Please enter your full name (at least 2 characters).' },
        };
      }

      const gmailCheck = validateGmailUsername(username);
      if (!gmailCheck.valid) {
        return {
          status: 400,
          body: { success: false, field: 'username', message: gmailCheck.error },
        };
      }

      const mobileCheck = validateMobileNumber(phone);
      if (!mobileCheck.valid) {
        return {
          status: 400,
          body: { success: false, field: 'phone', message: mobileCheck.error },
        };
      }

      const passStr = String(password || '');
      if (passStr.length < 4) {
        return {
          status: 400,
          body: { success: false, field: 'password', message: 'Password must be at least 4 characters.' },
        };
      }

      const store = loadStore();
      const duplicate = findDuplicateUser(store, {
        email: gmailCheck.email,
        phone: mobileCheck.normalized,
        name: cleanName,
      });

      if (duplicate) {
        return {
          status: 409,
          body: { success: false, field: duplicate.field, message: duplicate.message },
        };
      }

      const now = Date.now();
      const existingPending = store.pendingVerifications[gmailCheck.email];
      if (existingPending && now < existingPending.resendAvailableAt) {
        const retryAfterSeconds = Math.ceil((existingPending.resendAvailableAt - now) / 1000);
        return {
          status: 429,
          body: {
            success: false,
            code: 'RESEND_COOLDOWN',
            retryAfterSeconds,
            message: `Please wait ${retryAfterSeconds}s before requesting another verification code.`,
          },
        };
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const expiresAt = now + OTP_EXPIRY_MS;
      const resendAvailableAt = now + RESEND_COOLDOWN_MS;

      store.pendingVerifications[gmailCheck.email] = {
        name: cleanName,
        username: gmailCheck.username,
        email: gmailCheck.email,
        phone: mobileCheck.normalized,
        passwordHash: hashPassword(passStr),
        otpHash: hashOtp(store.otpSecret, gmailCheck.email, otp, expiresAt),
        expiresAt,
        resendAvailableAt,
        attempts: 0,
        maxAttempts: MAX_OTP_ATTEMPTS,
        emailVerified: false,
        createdAt: now,
      };
      saveStore(store);

      let mailResult;
      try {
        mailResult = await sendMailFn({
          toEmail: gmailCheck.email,
          recipientName: cleanName,
          otp,
          expiresMinutes: Math.round(OTP_EXPIRY_MS / 60000),
        });
      } catch (err) {
        // Keep rate guard clear on actual SMTP transport failure so user isn't stuck
        delete store.pendingVerifications[gmailCheck.email];
        saveStore(store);
        return {
          status: 502,
          body: {
            success: false,
            message: `Failed to send verification email: ${err instanceof Error ? err.message : 'SMTP error'}`,
          },
        };
      }

      const isProd = process.env.NODE_ENV === 'production';
      return {
        status: 200,
        body: {
          success: true,
          email: gmailCheck.email,
          emailVerified: false,
          expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
          resendCooldownSeconds: Math.round(RESEND_COOLDOWN_MS / 1000),
          maxAttempts: MAX_OTP_ATTEMPTS,
          deliveryMode: mailResult.mode,
          ...(mailResult.mode === 'dev_preview' && !isProd ? { devOtpPreview: otp } : {}),
          message:
            mailResult.mode === 'smtp'
              ? `Verification OTP sent to ${gmailCheck.email}.`
              : `Verification code generated for ${gmailCheck.email} (SMTP not configured — showing localhost preview OTP).`,
        },
      };
    },

    verifyRegistrationOtp({ email, otp }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanOtp = String(otp || '').trim();

      if (!cleanEmail || !cleanEmail.endsWith('@gmail.com')) {
        return {
          status: 400,
          body: { success: false, message: 'Invalid Gmail address for OTP verification.' },
        };
      }

      if (!/^\d{6}$/.test(cleanOtp)) {
        return {
          status: 400,
          body: { success: false, message: 'Please enter the exact 6-digit numeric verification code.' },
        };
      }

      const store = loadStore();
      const pending = store.pendingVerifications[cleanEmail];
      if (!pending) {
        return {
          status: 404,
          body: { success: false, message: 'No pending OTP found for this Gmail address. Please request a new code.' },
        };
      }

      const now = Date.now();
      if (now > pending.expiresAt) {
        delete store.pendingVerifications[cleanEmail];
        saveStore(store);
        return {
          status: 400,
          body: {
            success: false,
            code: 'OTP_EXPIRED',
            message: 'Verification code has expired. Please request a new OTP.',
          },
        };
      }

      if (pending.attempts >= pending.maxAttempts) {
        return {
          status: 429,
          body: {
            success: false,
            code: 'MAX_ATTEMPTS',
            attemptsRemaining: 0,
            message: 'Maximum OTP attempts reached. Please resend a new verification code.',
          },
        };
      }

      const isMatch = verifyOtpHash(store.otpSecret, cleanEmail, cleanOtp, pending.expiresAt, pending.otpHash);
      if (!isMatch) {
        pending.attempts += 1;
        store.pendingVerifications[cleanEmail] = pending;
        saveStore(store);

        const attemptsRemaining = Math.max(0, pending.maxAttempts - pending.attempts);
        return {
          status: attemptsRemaining === 0 ? 429 : 400,
          body: {
            success: false,
            code: attemptsRemaining === 0 ? 'MAX_ATTEMPTS' : 'INVALID_OTP',
            attemptsRemaining,
            message:
              attemptsRemaining === 0
                ? 'Too many incorrect OTP attempts. Please request a fresh verification code.'
                : `Incorrect verification code. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`,
          },
        };
      }

      // Final server-side duplicate check before committing verified account
      const dup = findDuplicateUser(store, {
        email: pending.email,
        phone: pending.phone,
        name: pending.name,
      });
      if (dup) {
        delete store.pendingVerifications[cleanEmail];
        saveStore(store);
        return {
          status: 409,
          body: { success: false, message: dup.message },
        };
      }

      const newUserRecord = {
        id: `usr-${Date.now()}-${crypto.randomInt(100, 999)}`,
        name: pending.name,
        email: pending.email,
        phone: pending.phone,
        isGuest: false,
        emailVerified: true,
        joinedAt: Date.now(),
        notificationsEnabled: true,
        passwordHash: pending.passwordHash,
      };

      store.users.push(newUserRecord);
      delete store.pendingVerifications[cleanEmail];
      saveStore(store);

      const safeUser = sanitizeUser(newUserRecord);
      return {
        status: 201,
        body: {
          success: true,
          user: safeUser,
          message: `Gmail verified & account created! Welcome, ${safeUser.name}!`,
        },
      };
    },

    loginUser({ email, password, phone }) {
      const emailCheck = validateLoginEmail(email);
      if (!emailCheck.valid) {
        return {
          status: 400,
          body: { success: false, message: emailCheck.error },
        };
      }

      const passStr = String(password || '');
      if (!passStr) {
        return {
          status: 400,
          body: { success: false, message: 'Please enter both email and password.' },
        };
      }

      const store = loadStore();
      const account = store.users.find((u) => String(u.email || '').toLowerCase() === emailCheck.normalized);

      if (!account) {
        if (store.pendingVerifications[emailCheck.normalized]) {
          return {
            status: 403,
            body: {
              success: false,
              message: 'This Gmail account is not verified yet. Please complete OTP verification on Create Account.',
            },
          };
        }
        return {
          status: 404,
          body: {
            success: false,
            message: 'Account not found with this email. Please check credentials or Create Account.',
          },
        };
      }

      if (account.emailVerified === false) {
        return {
          status: 403,
          body: {
            success: false,
            message: 'Email address is unverified. Please complete OTP verification first.',
          },
        };
      }

      if (!verifyPasswordHash(passStr, account.passwordHash)) {
        return {
          status: 401,
          body: {
            success: false,
            message: 'Incorrect password! Please re-check your password.',
          },
        };
      }

      const cleanPhone = String(phone || '').replace(/\D/g, '');
      if (cleanPhone && account.phone && String(account.phone).replace(/\D/g, '') !== cleanPhone) {
        return {
          status: 401,
          body: {
            success: false,
            message: 'Mobile number does not match registered account details.',
          },
        };
      }

      const safeUser = sanitizeUser(account);
      return {
        status: 200,
        body: {
          success: true,
          user: safeUser,
          message: `Welcome back, ${safeUser.name}!`,
        },
      };
    },

    verifyPassword({ email, password }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const store = loadStore();
      const account = store.users.find((u) => String(u.email || '').toLowerCase() === cleanEmail);
      if (!account) {
        return { status: 404, body: { success: false, message: 'Account not found' } };
      }
      const valid = verifyPasswordHash(String(password || ''), account.passwordHash);
      return {
        status: valid ? 200 : 401,
        body: { success: valid, message: valid ? 'Password verified' : 'Incorrect password! Please try again.' },
      };
    },

    resetPassword({ email, newPassword }) {
      const passStr = String(newPassword || '');
      if (passStr.length < 4) {
        return { status: 400, body: { success: false, message: 'New password must be at least 4 characters.' } };
      }
      const cleanEmail = String(email || '').trim().toLowerCase();
      const store = loadStore();
      const idx = store.users.findIndex((u) => String(u.email || '').toLowerCase() === cleanEmail);
      if (idx === -1) {
        return { status: 404, body: { success: false, message: 'Account not found.' } };
      }
      store.users[idx].passwordHash = hashPassword(passStr);
      saveStore(store);
      return {
        status: 200,
        body: { success: true, message: 'Password reset successfully! You can now log in.' },
      };
    },

    syncExistingAccounts(accounts) {
      if (!Array.isArray(accounts) || accounts.length === 0) {
        return { status: 200, body: { success: true, synced: 0 } };
      }
      const store = loadStore();
      let synced = 0;
      for (const item of accounts) {
        const u = item?.user;
        const pass = item?.pass;
        if (!u?.email || !pass) continue;
        const cleanEmail = String(u.email).trim().toLowerCase();
        const exists = store.users.some((existing) => String(existing.email).toLowerCase() === cleanEmail);
        if (!exists) {
          store.users.push({
            id: u.id || `usr-${Date.now()}-${crypto.randomInt(100, 999)}`,
            name: u.name || 'Trader',
            email: cleanEmail,
            phone: u.phone || '',
            isGuest: Boolean(u.isGuest),
            emailVerified: u.emailVerified !== false,
            joinedAt: u.joinedAt || Date.now(),
            notificationsEnabled: u.notificationsEnabled !== false,
            passwordHash: hashPassword(String(pass)),
          });
          synced++;
        }
      }
      if (synced > 0) saveStore(store);
      return { status: 200, body: { success: true, synced } };
    },
  };
}
