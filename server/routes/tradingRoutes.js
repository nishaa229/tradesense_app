const express = require('express');
const mongoose = require('mongoose');
const TradingAccount = require('../models/TradingAccount');
const User = require('../models/User');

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

function normalizeAccountId(raw) {
  return decodeURIComponent(String(raw || '')).trim();
}

function normalizePositionRecord(pos) {
  const sym = String(pos.symbol || '').trim().toUpperCase();
  const company = String(pos.companyName || pos.stockName || sym).trim();
  const qty = Number(pos.quantity ?? pos.qty ?? 0);
  const avgPrice = Number(pos.averagePrice ?? pos.avgPrice ?? 0);
  const currentPrice = Number(pos.currentPrice ?? avgPrice);
  const investedAmount = Number(pos.investedAmount ?? parseFloat((qty * avgPrice).toFixed(2)));
  const currentValue = Number(pos.currentValue ?? parseFloat((qty * currentPrice).toFixed(2)));
  const unrealizedPnL = Number(pos.unrealizedPnL ?? parseFloat((currentValue - investedAmount).toFixed(2)));
  const unrealizedPnLPercent = Number(
    pos.unrealizedPnLPercent ?? (investedAmount > 0 ? parseFloat(((unrealizedPnL / investedAmount) * 100).toFixed(2)) : 0)
  );

  return {
    symbol: sym,
    companyName: company,
    stockName: company,
    qty,
    quantity: qty,
    avgPrice,
    averagePrice: avgPrice,
    currentPrice,
    investedAmount,
    currentValue,
    unrealizedPnL,
    unrealizedPnLPercent,
  };
}

function normalizeOrderRecord(ord) {
  const sym = String(ord.symbol || '').trim().toUpperCase();
  const company = String(ord.companyName || ord.stockName || sym).trim();
  const side = ord.side === 'SELL' || ord.type === 'SELL' ? 'SELL' : 'BUY';
  const qty = Number(ord.quantity ?? ord.qty ?? 1);
  const price = Number(ord.price || 0);
  const totalAmount = Number(ord.totalAmount ?? parseFloat((qty * price).toFixed(2)));
  const timestamp = Number(ord.timestamp || Date.now());

  return {
    id: String(ord.id || `ord-${timestamp}`),
    symbol: sym,
    companyName: company,
    stockName: company,
    side,
    type: side,
    mode: ord.mode === 'LIMIT' ? 'LIMIT' : 'MARKET',
    qty,
    quantity: qty,
    price,
    totalAmount,
    timestamp,
    ...(ord.realizedPnL !== undefined ? { realizedPnL: Number(ord.realizedPnL) } : {}),
    source: ['TradeSense', 'Angel One', 'Groww', 'Zerodha'].includes(ord.source) ? ord.source : 'TradeSense',
  };
}

async function resolveUserIdentity(accountId, userMeta) {
  let name = String(userMeta?.name || '').trim();
  let email = String(userMeta?.email || '').trim().toLowerCase();
  let isGuest = Boolean(userMeta?.isGuest);

  if (!name || !email) {
    const userDoc = await User.findOne({ accountId }).lean();
    if (userDoc) {
      name = name || userDoc.name || '';
      email = email || userDoc.email || '';
      isGuest = Boolean(userDoc.isGuest);
    }
  }

  return { name, email, isGuest };
}

async function getOrCreateAccount(accountId, userMeta) {
  let doc = await TradingAccount.findOne({ accountId });
  if (!doc) {
    const identity = await resolveUserIdentity(accountId, userMeta);
    doc = await TradingAccount.create({
      accountId,
      name: identity.name,
      email: identity.email,
      userMeta: identity,
      cashBalance: DEFAULT_INITIAL_BALANCE,
      initialBalance: DEFAULT_INITIAL_BALANCE,
      resetCount: 0,
      positions: [],
      orders: [],
      watchlist: [],
    });
  }
  return doc;
}

function serializeAccount(doc) {
  return {
    accountId: doc.accountId,
    name: doc.name || doc.userMeta?.name || '',
    email: doc.email || doc.userMeta?.email || '',
    userMeta: {
      name: doc.name || doc.userMeta?.name || '',
      email: doc.email || doc.userMeta?.email || '',
      isGuest: Boolean(doc.userMeta?.isGuest),
    },
    cashBalance: doc.cashBalance,
    initialBalance: doc.initialBalance,
    resetCount: doc.resetCount,
    positions: (doc.positions || []).map(normalizePositionRecord),
    orders: (doc.orders || []).map(normalizeOrderRecord),
    watchlist: doc.watchlist || [],
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// GET /api/trading/:accountId — Fetch full persisted trading state for an account
router.get('/:accountId', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    if (!accountId) {
      return res.status(400).json({ success: false, message: 'accountId is required' });
    }
    const account = await getOrCreateAccount(accountId);
    return res.json({ success: true, account: serializeAccount(account) });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/trading/:accountId — Real-time sync/upsert full account trading state
router.put('/:accountId', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    if (!accountId) {
      return res.status(400).json({ success: false, message: 'accountId is required' });
    }

    const { cashBalance, positions, orders, resetCount, watchlist, userMeta } = req.body || {};
    const updateDoc = {};

    if (typeof cashBalance === 'number' && Number.isFinite(cashBalance) && cashBalance >= 0) {
      updateDoc.cashBalance = parseFloat(cashBalance.toFixed(2));
    }
    if (Array.isArray(positions)) {
      updateDoc.positions = positions.map(normalizePositionRecord);
    }
    if (Array.isArray(orders)) {
      updateDoc.orders = orders.map(normalizeOrderRecord);
    }
    if (typeof resetCount === 'number' && Number.isInteger(resetCount) && resetCount >= 0) {
      updateDoc.resetCount = resetCount;
    }
    if (Array.isArray(watchlist)) {
      updateDoc.watchlist = Array.from(
        new Set(watchlist.map(s => String(s).trim().toUpperCase()).filter(Boolean))
      );
    }

    const identity = await resolveUserIdentity(accountId, userMeta);
    if (identity.name) updateDoc.name = identity.name;
    if (identity.email) updateDoc.email = identity.email;
    if (identity.name || identity.email || userMeta) {
      updateDoc.userMeta = identity;
    }

    const account = await TradingAccount.findOneAndUpdate(
      { accountId },
      {
        $set: updateDoc,
        $setOnInsert: {
          accountId,
          initialBalance: DEFAULT_INITIAL_BALANCE,
        },
      },
      { new: true, upsert: true, runValidators: true }
    );

    return res.json({ success: true, account: serializeAccount(account) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/trading/:accountId/trades — Execute & persist a BUY/SELL trade atomically
router.post('/:accountId/trades', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    if (!accountId) {
      return res.status(400).json({ success: false, message: 'accountId is required' });
    }

    const {
      orderId,
      symbol,
      stockName,
      companyName,
      type,
      side,
      mode = 'MARKET',
      quantity,
      qty,
      price,
      timestamp,
      source = 'TradeSense',
      userMeta,
    } = req.body || {};

    const cleanSym = String(symbol || '').trim().toUpperCase();
    const resolvedSide = side || type;
    const resolvedCompany = String(companyName || stockName || cleanSym).trim();
    const cleanQty = Number(quantity ?? qty);
    const cleanPrice = Number(price);

    if (
      !cleanSym ||
      !['BUY', 'SELL'].includes(resolvedSide) ||
      !Number.isFinite(cleanQty) ||
      cleanQty <= 0 ||
      !Number.isFinite(cleanPrice) ||
      cleanPrice <= 0
    ) {
      return res.status(400).json({ success: false, message: 'Invalid trade payload' });
    }

    const account = await getOrCreateAccount(accountId, userMeta);
    const identity = await resolveUserIdentity(accountId, userMeta);
    if (identity.name && !account.name) account.name = identity.name;
    if (identity.email && !account.email) account.email = identity.email;
    if (identity.name || identity.email) account.userMeta = identity;

    const orderTotal = parseFloat((cleanQty * cleanPrice).toFixed(2));
    const execTimestamp = typeof timestamp === 'number' ? timestamp : Date.now();
    const finalOrderId = orderId || `ord-${execTimestamp}-${Math.floor(Math.random() * 1000)}`;

    if (account.orders.some(o => o.id === finalOrderId)) {
      return res.json({ success: true, account: serializeAccount(account) });
    }

    if (resolvedSide === 'BUY') {
      if (orderTotal > account.cashBalance) {
        return res.status(400).json({
          success: false,
          message: `Insufficient funds. Required ₹${orderTotal}, Available ₹${account.cashBalance}`,
        });
      }

      account.cashBalance = parseFloat((account.cashBalance - orderTotal).toFixed(2));
      const existingIdx = account.positions.findIndex(p => p.symbol === cleanSym);

      if (existingIdx >= 0) {
        const existing = account.positions[existingIdx];
        const newQty = existing.quantity + cleanQty;
        const newInvested = existing.investedAmount + orderTotal;
        const newAvg = parseFloat((newInvested / newQty).toFixed(2));
        const newVal = parseFloat((newQty * cleanPrice).toFixed(2));
        const unPnL = parseFloat((newVal - newInvested).toFixed(2));

        account.positions[existingIdx] = normalizePositionRecord({
          symbol: cleanSym,
          companyName: resolvedCompany || existing.companyName || existing.stockName,
          quantity: newQty,
          averagePrice: newAvg,
          currentPrice: cleanPrice,
          investedAmount: parseFloat(newInvested.toFixed(2)),
          currentValue: newVal,
          unrealizedPnL: unPnL,
          unrealizedPnLPercent: parseFloat(((unPnL / newInvested) * 100).toFixed(2)),
        });
      } else {
        account.positions.push(
          normalizePositionRecord({
            symbol: cleanSym,
            companyName: resolvedCompany,
            quantity: cleanQty,
            averagePrice: cleanPrice,
            currentPrice: cleanPrice,
            investedAmount: orderTotal,
            currentValue: orderTotal,
            unrealizedPnL: 0,
            unrealizedPnLPercent: 0,
          })
        );
      }

      const newOrder = normalizeOrderRecord({
        id: finalOrderId,
        symbol: cleanSym,
        companyName: resolvedCompany,
        side: 'BUY',
        mode,
        quantity: cleanQty,
        price: cleanPrice,
        totalAmount: orderTotal,
        timestamp: execTimestamp,
        source,
      });
      account.orders.unshift(newOrder);
      await account.save();

      return res.status(201).json({ success: true, order: newOrder, account: serializeAccount(account) });
    }

    // SELL flow
    const idx = account.positions.findIndex(p => p.symbol === cleanSym);
    if (idx === -1 || account.positions[idx].quantity < cleanQty) {
      const held = idx >= 0 ? account.positions[idx].quantity : 0;
      return res.status(400).json({
        success: false,
        message: `Insufficient shares of ${cleanSym}. Held: ${held}`,
      });
    }

    const pos = account.positions[idx];
    const costBasis = pos.averagePrice * cleanQty;
    const realizedGainLoss = parseFloat((orderTotal - costBasis).toFixed(2));
    account.cashBalance = parseFloat((account.cashBalance + orderTotal).toFixed(2));

    const remainingQty = pos.quantity - cleanQty;
    if (remainingQty <= 0) {
      account.positions.splice(idx, 1);
    } else {
      const remainingInvested = Math.max(0.01, pos.investedAmount - costBasis);
      const currentVal = parseFloat((remainingQty * cleanPrice).toFixed(2));
      const unPnL = parseFloat((currentVal - remainingInvested).toFixed(2));
      account.positions[idx] = normalizePositionRecord({
        symbol: cleanSym,
        companyName: pos.companyName || pos.stockName,
        quantity: remainingQty,
        averagePrice: pos.averagePrice,
        currentPrice: cleanPrice,
        investedAmount: parseFloat(remainingInvested.toFixed(2)),
        currentValue: currentVal,
        unrealizedPnL: unPnL,
        unrealizedPnLPercent: parseFloat(((unPnL / remainingInvested) * 100).toFixed(2)),
      });
    }

    const newOrder = normalizeOrderRecord({
      id: finalOrderId,
      symbol: cleanSym,
      companyName: resolvedCompany || pos.companyName || pos.stockName,
      side: 'SELL',
      mode,
      quantity: cleanQty,
      price: cleanPrice,
      totalAmount: orderTotal,
      timestamp: execTimestamp,
      realizedPnL: realizedGainLoss,
      source,
    });
    account.orders.unshift(newOrder);
    await account.save();

    return res.status(201).json({ success: true, order: newOrder, account: serializeAccount(account) });
  } catch (err) {
    return next(err);
  }
});

// GET /api/trading/:accountId/positions
router.get('/:accountId/positions', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    const account = await getOrCreateAccount(accountId);
    return res.json({ success: true, positions: serializeAccount(account).positions });
  } catch (err) {
    return next(err);
  }
});

// GET /api/trading/:accountId/orders
router.get('/:accountId/orders', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    const account = await getOrCreateAccount(accountId);
    return res.json({ success: true, orders: serializeAccount(account).orders });
  } catch (err) {
    return next(err);
  }
});

// POST /api/trading/:accountId/balance/reset — Reset cashBalance to ₹1,00,000 & clear positions (preserve order history)
router.post('/:accountId/balance/reset', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    const account = await getOrCreateAccount(accountId);
    account.cashBalance = DEFAULT_INITIAL_BALANCE;
    account.positions = [];
    account.resetCount = (account.resetCount || 0) + 1;
    await account.save();
    return res.json({ success: true, account: serializeAccount(account) });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/trading/:accountId/orders — Clear trade book history for account
router.delete('/:accountId/orders', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    const account = await getOrCreateAccount(accountId);
    account.orders = [];
    await account.save();
    return res.json({ success: true, account: serializeAccount(account) });
  } catch (err) {
    return next(err);
  }
});

// GET & PUT /api/trading/:accountId/watchlist
router.get('/:accountId/watchlist', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    const account = await getOrCreateAccount(accountId);
    return res.json({ success: true, watchlist: account.watchlist || [] });
  } catch (err) {
    return next(err);
  }
});

router.put('/:accountId/watchlist', async (req, res, next) => {
  try {
    const accountId = normalizeAccountId(req.params.accountId);
    const list = Array.isArray(req.body?.watchlist)
      ? Array.from(new Set(req.body.watchlist.map(s => String(s).trim().toUpperCase()).filter(Boolean)))
      : [];
    const account = await TradingAccount.findOneAndUpdate(
      { accountId },
      { $set: { watchlist: list }, $setOnInsert: { accountId, initialBalance: DEFAULT_INITIAL_BALANCE } },
      { new: true, upsert: true }
    );
    return res.json({ success: true, watchlist: account.watchlist });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
