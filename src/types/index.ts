export type OrderType = 'BUY' | 'SELL';
export type OrderMode = 'MARKET' | 'LIMIT';
export type Language = 'en' | 'hi' | 'gu';

export interface Candle {
  time: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Stock {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE' | 'NASDAQ';
  sector: string;
  currentPrice: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  change: number;
  changePercent: number;
  marketCap: string;
  peRatio: number;
  week52High: number;
  week52Low: number;
  candles: Candle[];
}

export interface Position {
  symbol: string;
  stockName: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  investedAmount: number;
  currentValue: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
}

export interface Order {
  id: string;
  symbol: string;
  stockName: string;
  type: OrderType;
  mode: OrderMode;
  quantity: number;
  price: number;
  totalAmount: number;
  timestamp: number;
  realizedPnL?: number;
  source: 'TradeSense' | 'Angel One' | 'Groww' | 'Zerodha';
}

export interface UserPortfolio {
  cashBalance: number;
  initialBalance: number;
  totalInvested: number;
  totalCurrentValue: number;
  totalUnrealizedPnL: number;
  totalRealizedPnL: number;
  totalTradesCount: number;
  winningTrades: number;
  losingTrades: number;
  resetCount: number;
}

export interface AnnualReportSection {
  title: string;
  greenBullets: string[];
  redBullets: string[];
  summary: string;
}

export interface AnnualReportAnalysis {
  companyName: string;
  symbol: string;
  fiscalYear: string;
  sector: string;
  marketVerdict: 'STRONG BUY' | 'BUY / ACCUMULATE' | 'HOLD / WATCH' | 'AVOID / CAUTION';
  riskScore: number; // 1 to 10
  targetHorizon: string;
  financialMetrics: {
    revenueGrowth: string;
    netProfitMargin: string;
    debtToEquity: string;
    roe: string;
    peRatio: string;
    fiiDiiHolding: string;
  };
  languages: {
    en: AnnualReportSection;
    hi: AnnualReportSection;
    gu: AnnualReportSection;
  };
}

export interface OvertradingAlert {
  id: string;
  timestamp: number;
  level: 'INFO' | 'WARNING' | 'DANGER';
  tradeCount15m: number;
  message: string;
  brokerApp?: string;
  category?: 'OVERTRADING' | 'ENTRY_TIMER' | 'PRICE_TARGET' | 'BRACKET' | 'FLAT_BY_CLOSE' | 'SYSTEM';
  acknowledged: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: number;
  language?: Language;
  stockData?: {
    symbol: string;
    price: number;
    changePercent: number;
  };
}

export interface TradePostMortemResult {
  symbol: string;
  companyName: string;
  totalTrades: number;
  buyCount: number;
  sellCount: number;
  netPnL: number;
  winRate: number;
  avgHoldTime: string;
  bestTrade: number;
  worstTrade: number;
  emotionalScore: number; // 0 to 100
  mistakes: {
    title: string;
    detail: string;
    severity: 'High' | 'Medium' | 'Low';
  }[];
  actionableImprovements: {
    step: string;
    rationale: string;
  }[];
  aiVerdict: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  isGuest: boolean;
  emailVerified?: boolean;
  joinedAt: number;
  avatar?: string;
  notificationsEnabled?: boolean;
}

export interface AlertPreferences {
  priceAlertsEnabled: boolean;
  flatByCloseEnabled: boolean;
  squareOffMinutesBeforeClose: 15 | 10 | 5;
}

export interface PriceTargetAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  direction: 'ABOVE' | 'BELOW';
  triggered: boolean;
  createdAt: number;
}

export interface OrderBracket {
  symbol: string;
  entryPrice: number;
  stopLoss: number;
  targetPrice: number;
  updatedAt: number;
}

export type CatalystCategory = 'EARNINGS' | 'DEAL' | 'REGULATORY' | 'GUIDANCE';

export interface CatalystItem {
  id: string;
  symbol: string;
  title: string;
  summary: string;
  category: CatalystCategory;
  impact: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  publishedAt: number;
  source: string;
  isLiveFeed: boolean;
  url?: string;
}

export interface EarningsWarning {
  symbol: string;
  nextEarningsTimestamp: number;
  nextEarningsDateLabel: string;
  daysRemaining: number;
  isConfirmedDate: boolean;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  warningMessage: string;
}

