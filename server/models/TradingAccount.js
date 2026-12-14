const mongoose = require('mongoose');

const PositionSchema = new mongoose.Schema(
  {
    symbol: { type: String, required: true, trim: true, uppercase: true },
    companyName: { type: String, default: '', trim: true },
    stockName: { type: String, required: true, trim: true },
    qty: { type: Number, default: 0, min: 0 },
    quantity: { type: Number, required: true, min: 0 },
    avgPrice: { type: Number, default: 0, min: 0 },
    averagePrice: { type: Number, required: true, min: 0 },
    currentPrice: { type: Number, required: true, min: 0 },
    investedAmount: { type: Number, required: true, min: 0 },
    currentValue: { type: Number, required: true, min: 0 },
    unrealizedPnL: { type: Number, required: true, default: 0 },
    unrealizedPnLPercent: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    symbol: { type: String, required: true, trim: true, uppercase: true },
    companyName: { type: String, default: '', trim: true },
    stockName: { type: String, required: true, trim: true },
    side: { type: String, enum: ['BUY', 'SELL'] },
    type: { type: String, enum: ['BUY', 'SELL'], required: true },
    mode: { type: String, enum: ['MARKET', 'LIMIT'], default: 'MARKET' },
    qty: { type: Number, default: 1, min: 1 },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0.01 },
    totalAmount: { type: Number, required: true, min: 0 },
    timestamp: { type: Number, required: true },
    realizedPnL: { type: Number },
    source: {
      type: String,
      enum: ['TradeSense', 'Angel One', 'Groww', 'Zerodha'],
      default: 'TradeSense',
    },
  },
  { _id: false }
);

const TradingAccountSchema = new mongoose.Schema(
  {
    accountId: { type: String, required: true, unique: true, index: true, trim: true },
    name: { type: String, default: '', trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    userMeta: {
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      isGuest: { type: Boolean, default: false },
    },
    cashBalance: { type: Number, required: true, default: 100000, min: 0 },
    initialBalance: { type: Number, required: true, default: 100000 },
    resetCount: { type: Number, required: true, default: 0, min: 0 },
    positions: { type: [PositionSchema], default: [] },
    orders: { type: [OrderSchema], default: [] },
    watchlist: { type: [String], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TradingAccount', TradingAccountSchema);
