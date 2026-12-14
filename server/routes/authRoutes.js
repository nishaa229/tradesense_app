const express = require('express');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const TradingAccount = require('../models/TradingAccount');
const {
  hashPassword,
  verifyPasswordHash,
  signAuthToken,
  verifyAuthToken,
  canonicalGmailEmail,
  validateGmailUsername,
  validateLoginEmail,
  validateMobileNumber,
} = require('../utils/authCrypto');

const router = express.Router();
const DEFAULT_INITIAL_BALANCE = 100000;

function requireDbConnection(_req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'MongoDB database is not connected yet. Please try again shortly.',
    });
  }
  return next();
}

router.use(requireDbConnection);

function serializeUser(doc) {
  return {
    id: doc.accountId,
    accountId: doc.accountId,
    name: doc.name,
    email: doc.email,
    phone: doc.phone || '',
    isGuest: Boolean(doc.isGuest),
    emailVerified: doc.emailVerified !== false,
    joinedAt: doc.createdAt ? new Date(doc.createdAt).getTime() : Date.now(),
    createdAt: doc.createdAt || new Date(),
    notificationsEnabled: doc.notificationsEnabled !== false,
  };
}

// GET /api/auth/check-gmail?username=...
router.get('/check-gmail', async (req, res, next) => {
  try {
    const username = String(req.query.username || '');
    const check = validateGmailUsername(username);
    if (!check.valid) {
      return res.status(400).json({ valid: false, available: false, email: check.email, error: check.error });
    }

    const canon = canonicalGmailEmail(check.email);
    const existing = await User.findOne({ $or: [{ email: check.email }, { canonicalEmail: canon }] }).lean();
    if (existing) {
      return res.json({
        valid: true,
        available: false,
        email: check.email,
        error: 'This Gmail address is already registered! Please Sign In instead.',
      });
    }

    return res.json({ valid: true, available: true, email: check.email, error: null });
  } catch (err) {
    return next(err);
  }
});

// Shared handler for POST /api/auth/signup and POST /api/auth/register
async function handleSignup(req, res, next) {
  try {
    const { name, username, email, phone, password } = req.body || {};
    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        field: 'name',
        message: 'Please enter your full name (at least 2 characters).',
      });
    }

    // Accept Gmail username directly or extract local-part if full @gmail.com email was passed
    let rawUsername = typeof username === 'string' ? username : '';
    if (!rawUsername && typeof email === 'string' && email.toLowerCase().endsWith('@gmail.com')) {
      rawUsername = email.slice(0, -'@gmail.com'.length);
    }

    const gmailCheck = validateGmailUsername(rawUsername);
    if (!gmailCheck.valid) {
      return res.status(400).json({
        success: false,
        field: 'username',
        message: gmailCheck.error,
      });
    }

    const mobileCheck = validateMobileNumber(phone);
    if (!mobileCheck.valid) {
      return res.status(400).json({
        success: false,
        field: 'phone',
        message: mobileCheck.error,
      });
    }

    const passStr = String(password || '');
    if (passStr.length < 4) {
      return res.status(400).json({
        success: false,
        field: 'password',
        message: 'Password must be at least 4 characters.',
      });
    }

    const canonEmail = canonicalGmailEmail(gmailCheck.email);
    const dupEmail = await User.findOne({ $or: [{ email: gmailCheck.email }, { canonicalEmail: canonEmail }] }).lean();
    if (dupEmail) {
      return res.status(409).json({
        success: false,
        field: 'email',
        message: 'This Gmail address is already registered! Please Sign In instead.',
      });
    }

    const dupPhone = await User.findOne({ phone: mobileCheck.normalized }).lean();
    if (dupPhone) {
      return res.status(409).json({
        success: false,
        field: 'phone',
        message: 'An account with this mobile number already exists! Please Sign In.',
      });
    }

    const accountId = `usr-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const userDoc = await User.create({
      accountId,
      name: cleanName,
      email: gmailCheck.email,
      canonicalEmail: canonEmail,
      phone: mobileCheck.normalized,
      passwordHash: hashPassword(passStr),
      isGuest: false,
      emailVerified: true,
      notificationsEnabled: true,
    });

    // Initialize clean empty TradingAccount for the new user right inside MongoDB Atlas
    await TradingAccount.findOneAndUpdate(
      { accountId },
      {
        $setOnInsert: {
          accountId,
          name: userDoc.name,
          email: userDoc.email,
          userMeta: {
            name: userDoc.name,
            email: userDoc.email,
            isGuest: false,
          },
          cashBalance: DEFAULT_INITIAL_BALANCE,
          initialBalance: DEFAULT_INITIAL_BALANCE,
          resetCount: 0,
          positions: [],
          orders: [],
          watchlist: [],
        },
      },
      { upsert: true, new: true }
    );

    const token = signAuthToken({ accountId: userDoc.accountId, email: userDoc.email });
    const user = serializeUser(userDoc);

    return res.status(201).json({
      success: true,
      token,
      user,
      message: `Account created successfully! Welcome, ${user.name}!`,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        success: false,
        field: 'email',
        message: 'An account with these credentials already exists.',
      });
    }
    return next(err);
  }
}

router.post('/signup', handleSignup);
router.post('/register', handleSignup);

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password, phone } = req.body || {};
    const emailCheck = validateLoginEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ success: false, message: emailCheck.error });
    }

    const passStr = String(password || '');
    if (!passStr) {
      return res.status(400).json({ success: false, message: 'Please enter both email and password.' });
    }

    const userDoc = await User.findOne({ email: emailCheck.normalized });
    if (!userDoc) {
      return res.status(404).json({
        success: false,
        message: 'Account not found with this email. Please check credentials or Create Account.',
      });
    }

    if (!verifyPasswordHash(passStr, userDoc.passwordHash)) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password! Please re-check your password.',
      });
    }

    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (cleanPhone && userDoc.phone && String(userDoc.phone).replace(/\D/g, '') !== cleanPhone) {
      return res.status(401).json({
        success: false,
        message: 'Mobile number does not match registered account details.',
      });
    }

    // Ensure TradingAccount document carries clear name/email fields
    await TradingAccount.findOneAndUpdate(
      { accountId: userDoc.accountId },
      {
        $set: {
          name: userDoc.name,
          email: userDoc.email,
          userMeta: {
            name: userDoc.name,
            email: userDoc.email,
            isGuest: Boolean(userDoc.isGuest),
          },
        },
        $setOnInsert: {
          accountId: userDoc.accountId,
          cashBalance: DEFAULT_INITIAL_BALANCE,
          initialBalance: DEFAULT_INITIAL_BALANCE,
          resetCount: 0,
          positions: [],
          orders: [],
          watchlist: [],
        },
      },
      { upsert: true }
    );

    const token = signAuthToken({ accountId: userDoc.accountId, email: userDoc.email });
    const user = serializeUser(userDoc);

    return res.json({
      success: true,
      token,
      user,
      message: `Welcome back, ${user.name}!`,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me — Restore & verify authenticated user from Bearer token
router.get('/me', async (req, res, next) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = verifyAuthToken(token);
    if (!decoded || !decoded.accountId) {
      return res.status(401).json({ success: false, message: 'Invalid or expired auth session' });
    }

    const userDoc = await User.findOne({ accountId: decoded.accountId });
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'Authenticated user no longer exists' });
    }

    return res.json({ success: true, user: serializeUser(userDoc) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, newPassword } = req.body || {};
    const passStr = String(newPassword || '');
    if (passStr.length < 4) {
      return res.status(400).json({ success: false, message: 'New password must be at least 4 characters.' });
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    const updated = await User.findOneAndUpdate(
      { email: cleanEmail },
      { $set: { passwordHash: hashPassword(passStr) } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    return res.json({ success: true, message: 'Password reset successfully! You can now log in.' });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/auth/notifications
router.patch('/notifications', async (req, res, next) => {
  try {
    const { accountId, notificationsEnabled } = req.body || {};
    if (!accountId || typeof notificationsEnabled !== 'boolean') {
      return res.status(400).json({ success: false, message: 'accountId and notificationsEnabled boolean required' });
    }
    const updated = await User.findOneAndUpdate(
      { accountId: String(accountId).trim() },
      { $set: { notificationsEnabled } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    return res.json({ success: true, user: serializeUser(updated) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
