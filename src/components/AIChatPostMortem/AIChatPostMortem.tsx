import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTrading } from '../../context/TradingContext';
import { useMarketData } from '../../context/MarketDataContext';
import { useSentinel } from '../../context/SentinelContext';
import { useAuth } from '../../context/AuthContext';
import { ChatMessage, TradePostMortemResult, Stock } from '../../types';
import {
  MessageSquare,
  Stethoscope,
  Send,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  HelpCircle,
  ArrowRight,
  Lightbulb,
  Search,
  Loader2,
  Globe,
  RefreshCw,
  Layers,
  ChevronRight,
  ShieldAlert,
  Brain,
  Compass
} from 'lucide-react';
import { searchAllIndianStocks, fetchStockAsEntity, YahooSearchResultItem } from '../../services/yfinanceService';

export const AIChatPostMortem: React.FC = () => {
  const { user } = useAuth();
  const { orders, positions, portfolio } = useTrading();
  const { stocks, selectedStock, addOrSelectDynamicStock, indices, isRealMarketHours } = useMarketData();
  const { disciplineScore, recentTradeCount15m, threatLevel, coolDownActive } = useSentinel();
  const [activeSubTab, setActiveSubTab] = useState<'CHAT' | 'POSTMORTEM'>('CHAT');

  const totalEquity = portfolio.cashBalance + portfolio.totalCurrentValue;
  const availableCash = portfolio.cashBalance;
  const chatStorageKey = user?.id ? `ts_acct_${user.id}_chat` : null;

  const createWelcomeMessage = (): ChatMessage => ({
    id: `m1-${user?.id || 'anon'}`,
    sender: 'ai',
    text: `👋 **Welcome to TradeSense AI Financial Market Intelligence!**\n\nI am your 24/7 institutional trading assistant powered by real-time NSE/BSE market intelligence. You can ask me:\n\n• **Live Stock Intelligence:** *"What is the outlook for Tata Motors, Reliance, Zomato, or Suzlon?"*\n• **Options Strategies:** *"How do I trade Bank Nifty expiry or avoid theta decay?"*\n• **Technical Setups:** *"Explain RSI divergence and 14-period SMA breakout rules."*\n• **Risk & Psychology:** *"How do I calculate position size and stop revenge trading?"*\n• **Hinglish/Hindi Queries:** *"Intraday me loss kyu hota hai aur stop loss kaise set kare?"*`,
    timestamp: Date.now() - 60000,
  });

  // --- AI Chat State (strictly isolated per account) ---
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (chatStorageKey) {
      try {
        const saved = localStorage.getItem(chatStorageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [createWelcomeMessage()];
  });

  useEffect(() => {
    if (!chatStorageKey) return;
    try {
      localStorage.setItem(chatStorageKey, JSON.stringify(messages.slice(-50)));
    } catch {}
  }, [messages, chatStorageKey]);
  const [inputQuestion, setInputQuestion] = useState<string>('');
  const [isAiTyping, setIsAiTyping] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // --- Post-Mortem State ---
  const [companyQuery, setCompanyQuery] = useState<string>(() => selectedStock?.symbol || 'TATAMOTORS');
  const [activePmSymbol, setActivePmSymbol] = useState<string>(() => selectedStock?.symbol || 'TATAMOTORS');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('ALL');
  const [postMortemResult, setPostMortemResult] = useState<TradePostMortemResult | null>(null);
  const [isAnalyzingPostMortem, setIsAnalyzingPostMortem] = useState<boolean>(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);

  // Post-Mortem Online search for ANY NSE / BSE stock
  const [pmSearchResults, setPmSearchResults] = useState<YahooSearchResultItem[]>([]);
  const [isSearchingPmOnline, setIsSearchingPmOnline] = useState<boolean>(false);

  // Quick Chat Prompts (contextualized dynamically to active stock & portfolio)
  const quickPrompts = useMemo(() => [
    `Analyze ${selectedStock.symbol} vs Reliance`,
    'Review my portfolio, open P&L & Sentinel discipline',
    `Calculate 1% risk position size for ${selectedStock.symbol}`,
    'Best options strategy for current market volatility',
    'RSI divergence & SMA setup on my active chart',
    'Trading me loss recover kaise kare?'
  ], [selectedStock.symbol]);

  // Auto scroll chat to bottom
  useEffect(() => {
    if (activeSubTab === 'CHAT') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isAiTyping, activeSubTab]);

  // Dynamic Online Search for Post-Mortem company
  useEffect(() => {
    const q = companyQuery.trim();
    if (q.length < 2) {
      setPmSearchResults([]);
      setIsSearchingPmOnline(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingPmOnline(true);
      try {
        const results = await searchAllIndianStocks(q);
        setPmSearchResults(results.slice(0, 8));
      } catch {
        setPmSearchResults([]);
      } finally {
        setIsSearchingPmOnline(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [companyQuery]);

  // Filtered local stocks for Post-Mortem selection
  const filteredLocalStocks = useMemo(() => {
    const q = companyQuery.toLowerCase().trim();
    return stocks.filter(s => {
      const matchesText = !q || s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
      const matchesSector = selectedSectorFilter === 'ALL' || s.sector.toLowerCase().includes(selectedSectorFilter.toLowerCase());
      return matchesText && matchesSector;
    });
  }, [stocks, companyQuery, selectedSectorFilter]);

  // --- Candle & Technical Analytics Helper ---
  const computeStockTechnicals = (s: Stock) => {
    const candles = s.candles || [];
    const closes = candles.map(c => c.close).filter(n => Number.isFinite(n) && n > 0);
    const recentSlice = closes.slice(-14);
    const sma14 = recentSlice.length > 0
      ? recentSlice.reduce((sum, val) => sum + val, 0) / recentSlice.length
      : s.currentPrice;

    // 14-period RSI calculation from real candle closes
    let rsi14 = 50 + Math.max(-25, Math.min(25, s.changePercent * 4));
    if (closes.length >= 6) {
      let gains = 0;
      let losses = 0;
      const period = Math.min(14, closes.length - 1);
      const startIdx = closes.length - 1 - period;
      for (let i = startIdx + 1; i < closes.length; i++) {
        const diff = closes[i] - closes[i - 1];
        if (diff >= 0) gains += diff;
        else losses += Math.abs(diff);
      }
      const avgGain = gains / period;
      const avgLoss = losses / period;
      if (avgLoss === 0 && avgGain === 0) rsi14 = 50;
      else if (avgLoss === 0) rsi14 = 82;
      else {
        const rs = avgGain / avgLoss;
        rsi14 = Math.round((100 - 100 / (1 + rs)) * 10) / 10;
      }
    }

    // ATR from real high-low ranges
    const recentCandles = candles.slice(-14);
    const atrValue = recentCandles.length >= 2
      ? recentCandles.reduce((sum, c) => sum + Math.max(0.05, c.high - c.low), 0) / recentCandles.length
      : Math.max(s.dayHigh - s.dayLow, s.currentPrice * 0.016);
    const atrPct = s.currentPrice > 0 ? (atrValue / s.currentPrice) * 100 : 1.8;

    const support = recentCandles.length >= 3
      ? Math.min(...recentCandles.map(c => c.low))
      : Math.min(s.dayLow || s.currentPrice * 0.98, s.currentPrice * 0.978);
    const resistance = recentCandles.length >= 3
      ? Math.max(...recentCandles.map(c => c.high))
      : Math.max(s.dayHigh || s.currentPrice * 1.02, s.currentPrice * 1.028);

    const trendPct = closes.length >= 2 && closes[0] > 0
      ? ((closes[closes.length - 1] - closes[0]) / closes[0]) * 100
      : s.changePercent;

    return {
      sma14: parseFloat(sma14.toFixed(2)),
      rsi14: parseFloat(rsi14.toFixed(1)),
      atrValue: parseFloat(atrValue.toFixed(2)),
      atrPct: parseFloat(atrPct.toFixed(2)),
      support: parseFloat(support.toFixed(2)),
      resistance: parseFloat(resistance.toFixed(2)),
      trendPct: parseFloat(trendPct.toFixed(2)),
      priceAboveSma: s.currentPrice >= sma14,
      candleCount: candles.length
    };
  };

  // --- Optional Runtime LLM Call (if VITE_GEMINI_API_KEY is configured) ---
  const tryExternalGeminiReply = async (
    query: string,
    historySnapshot: ChatMessage[],
    matchedStocks: Stock[]
  ): Promise<string | null> => {
    const apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY;
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) return null;

    try {
      const openPosSummary = positions.length > 0
        ? positions.map(p => {
            const live = stocks.find(st => st.symbol === p.symbol)?.currentPrice ?? p.averagePrice;
            const pnl = (live - p.averagePrice) * p.quantity;
            return `${p.symbol} (${p.quantity} qty @ ₹${p.averagePrice.toFixed(2)}, live ₹${live.toFixed(2)}, P&L ₹${pnl.toFixed(2)})`;
          }).join('; ')
        : 'None';

      const stockBriefs = (matchedStocks.length > 0 ? matchedStocks : [selectedStock]).map(s => {
        const tech = computeStockTechnicals(s);
        return `${s.symbol} (${s.name}): CMP ₹${s.currentPrice.toFixed(2)} (${s.changePercent >= 0 ? '+' : ''}${s.changePercent.toFixed(2)}%), P/E ${s.peRatio}x, SMA14 ₹${tech.sma14}, RSI14 ${tech.rsi14}, ATR ₹${tech.atrValue} (${tech.atrPct}%), Support ₹${tech.support}, Resistance ₹${tech.resistance}`;
      }).join('\n');

      const recentHistory = historySnapshot
        .slice(-6)
        .map(m => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text.slice(0, 350)}`)
        .join('\n');

      const systemContext =
        `You are TradeSense AI, an institutional Indian equity trading assistant. Respond concisely with actionable numbers from the live telemetry provided below. Never fabricate prices.\n` +
        `Market Session: ${isRealMarketHours ? 'LIVE NSE/BSE OPEN' : 'MARKET CLOSED / AFTER-HOURS'}\n` +
        `Indices: ${indices.map(i => `${i.symbol} ${i.price.toFixed(2)} (${i.changePercent >= 0 ? '+' : ''}${i.changePercent.toFixed(2)}%)`).join(' | ')}\n` +
        `User Portfolio: Total Equity ₹${totalEquity.toFixed(2)}, Available Cash ₹${availableCash.toFixed(2)}, Open Positions: ${openPosSummary}, Closed/All Orders: ${orders.length}\n` +
        `Overtrading Sentinel: Discipline ${disciplineScore}/100, 15m Trades ${recentTradeCount15m}, Threat ${threatLevel}, Cooldown ${coolDownActive ? 'ACTIVE' : 'OFF'}\n` +
        `Live Stocks Context:\n${stockBriefs}\n\n` +
        `Recent Conversation:\n${recentHistory}`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemContext}\n\nUser Question: ${query}` }] }],
            generationConfig: { temperature: 0.45, maxOutputTokens: 700 }
          })
        }
      );
      if (!resp.ok) return null;
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return typeof text === 'string' && text.trim().length > 20 ? text.trim() : null;
    } catch {
      return null;
    }
  };

  // --- Dynamic Context-Aware Financial AI Engine ---
  const generateDynamicChatReply = async (query: string, historySnapshot: ChatMessage[]): Promise<string> => {
    const q = query.toLowerCase().trim();
    const cleanedTokens = q.replace(/[?,.!'"]/g, ' ').split(/\s+/).filter(w => w.length >= 2);

    // 1. Resolve ALL mentioned stocks in query (handles single stock & "A vs B" comparisons)
    const matchedStocksMap = new Map<string, Stock>();
    for (const s of stocks) {
      const sym = s.symbol.toLowerCase();
      const firstWord = s.name.toLowerCase().split(' ')[0];
      const fullWords = s.name.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      if (
        q.includes(sym) ||
        (firstWord.length >= 3 && q.includes(firstWord)) ||
        (fullWords.length >= 4 && q.includes(fullWords))
      ) {
        matchedStocksMap.set(s.symbol.toUpperCase(), s);
      }
    }

    // Check online search if no local match found for entity-like words
    if (matchedStocksMap.size === 0) {
      const stopWords = new Set([
        'what', 'how', 'why', 'when', 'where', 'which', 'price', 'share', 'stock', 'stocks', 'today',
        'market', 'about', 'tell', 'outlook', 'analysis', 'analyze', 'compare', 'buy', 'sell', 'hold',
        'kisme', 'kare', 'kaise', 'hoga', 'mera', 'meri', 'portfolio', 'position', 'size', 'sizing',
        'risk', 'stop', 'loss', 'target', 'option', 'options', 'call', 'put', 'expiry', 'theta', 'rsi',
        'macd', 'sma', 'ema', 'candle', 'breakout', 'divergence', 'ratio', 'roe', 'debt', 'fundamental',
        'balance', 'sheet', 'valuation', 'swing', 'intraday', 'delivery', 'long', 'term', 'investing',
        'recover', 'paisa', 'kama', 'kaunsa', 'nifty', 'sensex', 'bank', 'best', 'strategy', 'high',
        'volatility', 'calculate', 'for', 'the', 'and', 'with', 'from', 'this', 'that', 'its', 'trade',
        'trades', 'sentinel', 'discipline', 'score', 'cash', 'equity', 'profit', 'pnl', 'gainer', 'loser'
      ]);
      for (const w of cleanedTokens) {
        if (w.length < 3 || stopWords.has(w)) continue;
        try {
          const results = await searchAllIndianStocks(w);
          if (results.length > 0) {
            const fetched = await fetchStockAsEntity(results[0]);
            addOrSelectDynamicStock(fetched);
            matchedStocksMap.set(fetched.symbol.toUpperCase(), fetched);
            if (matchedStocksMap.size >= 2) break;
          }
        } catch {}
      }
    }

    // Conversation-history & active-terminal fallback for follow-up questions ("what's its stop loss?", "should I buy it?")
    let contextInferredStock: Stock | null = null;
    if (matchedStocksMap.size === 0) {
      const recentCombined = historySnapshot
        .slice(-4)
        .reverse()
        .map(m => m.text.toLowerCase())
        .join(' ');
      const historyStock = stocks.find(s => recentCombined.includes(s.symbol.toLowerCase()));
      const isFollowUp = /\b(it|its|this|that|stock|sl|stop\s*loss|target|entry|buy|sell|hold|chart|position)\b/i.test(q);
      if (isFollowUp) {
        contextInferredStock = historyStock || selectedStock;
      }
    }

    const matchedStocks = Array.from(matchedStocksMap.values());
    const primaryStock = matchedStocks[0] || contextInferredStock || selectedStock;

    // 2. If user configured a Gemini API key in env, use true LLM with live context first
    const llmReply = await tryExternalGeminiReply(query, historySnapshot, matchedStocks);
    if (llmReply) return llmReply;

    // 3. Multi-Stock Comparison Mode (e.g. "Analyze Tata Motors vs Reliance")
    if (matchedStocks.length >= 2) {
      const [a, b] = matchedStocks;
      const techA = computeStockTechnicals(a);
      const techB = computeStockTechnicals(b);
      const momentumLeader = a.changePercent >= b.changePercent ? a : b;
      const valueLeader = a.peRatio <= b.peRatio ? a : b;
      const lowerVol = techA.atrPct <= techB.atrPct ? a : b;

      return `⚖️ **Live Side-by-Side Comparison: ${a.symbol} vs ${b.symbol}** (${isRealMarketHours ? 'Live Session' : 'Last Close'})\n\n` +
        `• **${a.name} (${a.symbol}):** ₹${a.currentPrice.toFixed(2)} (${a.changePercent >= 0 ? '+' : ''}${a.changePercent.toFixed(2)}%) | P/E ${a.peRatio}x | RSI(14): ${techA.rsi14} | SMA(14): ₹${techA.sma14} | ATR: ${techA.atrPct}%\n` +
        `• **${b.name} (${b.symbol}):** ₹${b.currentPrice.toFixed(2)} (${b.changePercent >= 0 ? '+' : ''}${b.changePercent.toFixed(2)}%) | P/E ${b.peRatio}x | RSI(14): ${techB.rsi14} | SMA(14): ₹${techB.sma14} | ATR: ${techB.atrPct}%\n\n` +
        `📊 **Quantitative Edge Breakdown:**\n` +
        `• **Short-Term Momentum Edge:** **${momentumLeader.symbol}** (${momentumLeader.changePercent >= 0 ? '+' : ''}${momentumLeader.changePercent.toFixed(2)}% today, ${momentumLeader.symbol === a.symbol ? (techA.priceAboveSma ? 'trading above' : 'below') : (techB.priceAboveSma ? 'trading above' : 'below')} 14-SMA).\n` +
        `• **Valuation Cushion:** **${valueLeader.symbol}** trades cheaper at **${valueLeader.peRatio}x P/E**.\n` +
        `• **Volatility / Risk Control:** **${lowerVol.symbol}** carries tighter average candle swings (**${lowerVol.symbol === a.symbol ? techA.atrPct : techB.atrPct}% ATR**), making stops less noisy.\n\n` +
        `🎯 **Key Levels:**\n` +
        `• **${a.symbol}:** Support ₹${techA.support} | Resistance ₹${techA.resistance}\n` +
        `• **${b.symbol}:** Support ₹${techB.support} | Resistance ₹${techB.resistance}`;
    }

    // 4. Portfolio, Open Positions, P&L & Sentinel Discipline Query
    if (
      q.includes('portfolio') || q.includes('holding') || q.includes('positions') ||
      q.includes('my trade') || q.includes('balance') || q.includes('cash') ||
      q.includes('sentinel') || q.includes('discipline') || q.includes('overtrading') ||
      q.includes('cooldown') || q.includes('pnl') || q.includes('p&l')
    ) {
      const unrealized = positions.reduce((sum, pos) => {
        const live = stocks.find(st => st.symbol === pos.symbol)?.currentPrice ?? pos.averagePrice;
        return sum + (live - pos.averagePrice) * pos.quantity;
      }, 0);
      const closedSells = orders.filter(o => o.type === 'SELL');
      const realized = closedSells.reduce((sum, o) => sum + (o.realizedPnL || 0), 0);
      const wins = closedSells.filter(o => (o.realizedPnL || 0) > 0).length;
      const winRate = closedSells.length > 0 ? Math.round((wins / closedSells.length) * 100) : 0;

      const posLines = positions.length > 0
        ? positions.map(p => {
            const live = stocks.find(st => st.symbol === p.symbol)?.currentPrice ?? p.averagePrice;
            const pPnl = (live - p.averagePrice) * p.quantity;
            const pPct = p.averagePrice > 0 ? ((live - p.averagePrice) / p.averagePrice) * 100 : 0;
            return `• **${p.symbol}:** ${p.quantity} shares @ avg ₹${p.averagePrice.toFixed(2)} → CMP ₹${live.toFixed(2)} (**${pPnl >= 0 ? '+' : ''}₹${pPnl.toFixed(2)} / ${pPct >= 0 ? '+' : ''}${pPct.toFixed(2)}%**)`;
          }).join('\n')
        : '• No active open stock holdings right now.';

      return `💼 **Live Portfolio & Sentinel Audit**\n\n` +
        `• **Total Account Equity:** ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 2 })} | **Available Cash:** ₹${availableCash.toLocaleString('en-IN', { maximumFractionDigits: 2 })}\n` +
        `• **Open Unrealized P&L:** ${unrealized >= 0 ? '+' : ''}₹${unrealized.toFixed(2)} (${positions.length} open positions)\n` +
        `• **Realized Ledger P&L:** ${realized >= 0 ? '+' : ''}₹${realized.toFixed(2)} across ${closedSells.length} closed trades (${closedSells.length > 0 ? `${winRate}% win rate` : 'no exits yet'})\n` +
        `• **Sentinel Watchdog:** Discipline **${disciplineScore}/100** | 15m Velocity: **${recentTradeCount15m} trades** | Threat: **${threatLevel}**${coolDownActive ? ' (COOL-DOWN LOCK ACTIVE)' : ''}\n\n` +
        `📌 **Active Holdings Breakdown:**\n${posLines}\n\n` +
        `💡 **Recommendation:** ${
          coolDownActive
            ? 'Cool-down lock is active — review your latest exits in the Trade Post-Mortem tab before placing another order.'
            : positions.length >= 4
            ? 'Capital is spread across multiple positions — verify stop-losses are active in History → Active Holdings.'
            : `Max suggested risk per fresh trade today (1.5% equity): ₹${(totalEquity * 0.015).toFixed(0)}.`
        }`;
    }

    // 5. Dynamic Position Sizing Query (computed with real portfolio equity + resolved stock CMP & ATR)
    if (
      q.includes('position siz') || q.includes('calculate') || q.includes('quantity') ||
      q.includes('how many share') || /\b(1%|2%|risk per trade)\b/.test(q)
    ) {
      const riskMatch = q.match(/(\d+(?:\.\d+)?)\s*%/);
      const riskPct = riskMatch ? Math.min(5, Math.max(0.25, parseFloat(riskMatch[1]))) : 1;
      const tech = computeStockTechnicals(primaryStock);
      const slPct = Math.max(1.2, Math.min(4.0, tech.atrPct));
      const stopDistance = Math.max(1, primaryStock.currentPrice * (slPct / 100));
      const maxRupeeRisk = totalEquity * (riskPct / 100);
      const idealQty = Math.max(1, Math.floor(maxRupeeRisk / stopDistance));
      const affordableQty = Math.floor(availableCash / Math.max(1, primaryStock.currentPrice));
      const finalQty = Math.min(idealQty, Math.max(1, affordableQty));
      const capitalUsed = finalQty * primaryStock.currentPrice;
      const slPrice = primaryStock.currentPrice - stopDistance;
      const targetPrice = primaryStock.currentPrice + stopDistance * 2.5;

      return `📐 **Dynamic Position Size Calculation: ${primaryStock.symbol} (₹${primaryStock.currentPrice.toFixed(2)})**\n\n` +
        `• **Account Equity:** ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 2 })} | **Available Cash:** ₹${availableCash.toLocaleString('en-IN', { maximumFractionDigits: 2 })}\n` +
        `• **Selected Risk Cap:** ${riskPct}% of equity = **₹${maxRupeeRisk.toFixed(0)} max loss**\n` +
        `• **ATR-Based Stop Distance:** ₹${stopDistance.toFixed(2)}/share (${slPct.toFixed(2)}% below CMP → SL at **₹${slPrice.toFixed(2)}**)\n\n` +
        `✅ **Recommended Execution Size:**\n` +
        `• **Exact Risk-Sized Qty:** **${finalQty} shares**${idealQty > affordableQty ? ` (capped from ${idealQty} by available cash)` : ''}\n` +
        `• **Capital Required:** ₹${capitalUsed.toLocaleString('en-IN', { maximumFractionDigits: 2 })}\n` +
        `• **2.5R Target Objective:** **₹${targetPrice.toFixed(2)}** (+₹${(finalQty * stopDistance * 2.5).toFixed(0)} potential gain vs -₹${(finalQty * stopDistance).toFixed(0)} max risk)`;
    }

    // 6. Specific Stock Intelligence (explicit stock mention OR follow-up context stock)
    if (matchedStocks.length === 1 || contextInferredStock) {
      const s = matchedStocks[0] || contextInferredStock!;
      const tech = computeStockTechnicals(s);
      const isPositive = s.change >= 0;
      const stopLoss = parseFloat(Math.max(0.5, s.currentPrice - Math.max(s.currentPrice * 0.018, tech.atrValue * 1.1)).toFixed(2));
      const riskPerShare = Math.max(0.5, s.currentPrice - stopLoss);
      const target = parseFloat((s.currentPrice + riskPerShare * 2.5).toFixed(2));
      const openPos = positions.find(p => p.symbol.toUpperCase() === s.symbol.toUpperCase());
      const stockOrders = orders.filter(o => o.symbol.toUpperCase() === s.symbol.toUpperCase());

      const userPosBlock = openPos
        ? `\n💼 **Your Active Position in ${s.symbol}:** Holding **${openPos.quantity} shares** @ avg ₹${openPos.averagePrice.toFixed(2)} (Live P&L: **${((s.currentPrice - openPos.averagePrice) * openPos.quantity) >= 0 ? '+' : ''}₹${((s.currentPrice - openPos.averagePrice) * openPos.quantity).toFixed(2)}**)`
        : stockOrders.length > 0
        ? `\n🧾 **Your ${s.symbol} Order History:** ${stockOrders.length} prior trades logged.`
        : '';

      const rsiInterpretation = tech.rsi14 >= 68
        ? 'Overbought zone — avoid chasing spikes; wait for pullback to SMA-14'
        : tech.rsi14 <= 34
        ? 'Oversold zone — watch for bullish reversal candle confirmation'
        : 'Balanced momentum zone';

      return `📊 **Live Equity Intelligence: ${s.name} (${s.symbol})**${!matchedStocks.length && contextInferredStock ? ' *(Active Context)*' : ''}\n\n` +
        `• **CMP:** ₹${s.currentPrice.toFixed(2)} (${isPositive ? '+' : ''}${s.change.toFixed(2)} / ${isPositive ? '+' : ''}${s.changePercent.toFixed(2)}%) • ${isRealMarketHours ? 'Live Session' : 'Market Closed'}\n` +
        `• **Sector & Valuation:** ${s.sector} (${s.exchange}) | P/E: **${s.peRatio}x** | MCap: ${s.marketCap}\n` +
        `• **Session / 52W Range:** Day ₹${s.dayLow.toFixed(2)}–₹${s.dayHigh.toFixed(2)} | 52W ₹${s.week52Low}–₹${s.week52High}\n` +
        `${userPosBlock}\n\n` +
        `📈 **Computed Chart Indicators (${tech.candleCount} candles):**\n` +
        `• **14-Period SMA:** ₹${tech.sma14} (${tech.priceAboveSma ? 'Price trading ABOVE SMA — bullish structure' : 'Price trading BELOW SMA — caution/pullback'})\n` +
        `• **14-Period RSI:** **${tech.rsi14}** (${rsiInterpretation})\n` +
        `• **Avg Volatility (ATR):** ₹${tech.atrValue} (${tech.atrPct}%) | **Candle Trend:** ${tech.trendPct >= 0 ? '+' : ''}${tech.trendPct}%\n` +
        `• **Support / Resistance:** Support **₹${tech.support}** | Resistance **₹${tech.resistance}**\n\n` +
        `🎯 **Risk-Managed Trade Plan (1:2.5 R:R):**\n` +
        `1. **Entry Zone:** Near ₹${s.currentPrice.toFixed(2)} or pullback toward ₹${Math.max(tech.support, tech.sma14).toFixed(2)}\n` +
        `2. **Volatility-Adjusted Stop-Loss:** **₹${stopLoss}** (-${((riskPerShare / s.currentPrice) * 100).toFixed(2)}%)\n` +
        `3. **Target Objective:** **₹${target}** (+${(((target - s.currentPrice) / s.currentPrice) * 100).toFixed(2)}%)`;
    }

    // 7. Market Indices / Nifty / Sensex / Gainers & Losers Overview
    if (
      q.includes('nifty') || q.includes('sensex') || q.includes('index') || q.includes('indices') ||
      q.includes('market today') || q.includes('gainer') || q.includes('loser') || q.includes('market outlook')
    ) {
      const sorted = [...stocks].sort((a, b) => b.changePercent - a.changePercent);
      const topGainers = sorted.slice(0, 3).map(s => `${s.symbol} (${s.changePercent >= 0 ? '+' : ''}${s.changePercent.toFixed(2)}%)`).join(', ');
      const topLosers = sorted.slice(-3).reverse().map(s => `${s.symbol} (${s.changePercent >= 0 ? '+' : ''}${s.changePercent.toFixed(2)}%)`).join(', ');
      const idxLines = indices.map(i => `• **${i.symbol}:** ${i.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })} (${i.change >= 0 ? '+' : ''}${i.changePercent.toFixed(2)}%)`).join('\n');

      return `🏛️ **Live Indian Market Pulse** (${isRealMarketHours ? 'NSE/BSE Live Open' : 'Market Closed — Last Close'})\n\n` +
        `${idxLines}\n\n` +
        `📈 **Watchlist Breadth (${stocks.length} tracked equities):**\n` +
        `• **Top Movers Up:** ${topGainers || 'Loading...'}\n` +
        `• **Under Pressure:** ${topLosers || 'Loading...'}\n` +
        `• **Your Readiness:** Cash ₹${availableCash.toLocaleString('en-IN', { maximumFractionDigits: 0 })} | Sentinel Discipline ${disciplineScore}/100`;
    }

    // 8. Hindi / Hinglish Query Handling
    if (
      (q.includes('loss') && (q.includes('recover') || q.includes('kaise') || q.includes('kare'))) ||
      (q.includes('paisa') && q.includes('kama')) ||
      q.includes('kaunsa') || q.includes('kharide') || q.includes('beche')
    ) {
      const safeRisk = (totalEquity * 0.015).toFixed(0);
      return `🧠 **ट्रेडिंग साइकोलॉजी और लॉस रिकवरी प्लान (Live Account Based):**\n\n` +
        `• **आपका मौजूदा Sentinel Discipline Score:** **${disciplineScore}/100** (${recentTradeCount15m} trades in 15m • Threat: ${threatLevel})\n\n` +
        `1. **Revenge Trading बंद करें:** लॉस होने पर तुरंत बड़ा ट्रेड न लें — ओवरट्रेडिंग से लॉस दोगुना होता है।\n` +
        `2. **1.5% कैपिटल नियम लागू करें:** आपकी कुल ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 0 })} इक्विटी के हिसाब से प्रति ट्रेड अधिकतम रिस्क **₹${safeRisk}** रखें।\n` +
        `3. **${selectedStock.symbol} पर उदाहरण (CMP ₹${selectedStock.currentPrice.toFixed(2)}):** ट्रेड से पहले ही -2% Stop-Loss (₹${(selectedStock.currentPrice * 0.98).toFixed(2)}) तय करें।\n` +
        `4. **3-Loss Stop Rule:** दिन में लगातार 3 लॉस होने पर टर्मिनल बंद करें और Trade Post-Mortem टैब में गलतियाँ रिव्यू करें।`;
    }

    // 9. Options Trading & Derivatives
    if (q.includes('option') || q.includes('call') || q.includes('put') || q.includes('expiry') || q.includes('strike') || q.includes('theta') || q.includes('greeks')) {
      const bankNifty = indices.find(i => i.symbol.toUpperCase().includes('BANK'));
      const nifty = indices.find(i => i.symbol.toUpperCase().includes('NIFTY') && !i.symbol.toUpperCase().includes('BANK'));
      return `⚡ **Options & Derivatives Playbook** (${nifty ? `${nifty.symbol} ${nifty.price.toFixed(0)} (${nifty.changePercent >= 0 ? '+' : ''}${nifty.changePercent.toFixed(2)}%)` : 'NSE Derivatives'}${bankNifty ? ` | ${bankNifty.symbol} ${bankNifty.price.toFixed(0)}` : ''})\n\n` +
        `1. **Theta Decay Control:** OTM weekly options lose 30–50% of time value in the final 48 hours before expiry. Avoid naked OTM buying during sideways index compression.\n` +
        `2. **Defined-Risk Spreads:** Prefer Bull Call Spread or Bear Put Spread instead of naked legs to cap theta bleed and IV crush.\n` +
        `3. **Capital Allocation Rule:** On your **₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 0 })}** equity, cap single speculative option exposure under **₹${(totalEquity * 0.03).toFixed(0)} (3%)**.`;
    }

    // 10. Technical Analysis & Indicators (computed live on selectedStock)
    if (q.includes('rsi') || q.includes('macd') || q.includes('indicator') || q.includes('sma') || q.includes('ema') || q.includes('candle') || q.includes('breakout') || q.includes('pattern')) {
      const tech = computeStockTechnicals(selectedStock);
      return `📈 **Technical Setup Guide — Live Applied to ${selectedStock.symbol} (₹${selectedStock.currentPrice.toFixed(2)})**\n\n` +
        `• **Live 14-SMA Check:** **₹${tech.sma14}** → ${selectedStock.symbol} is currently **${tech.priceAboveSma ? 'ABOVE' : 'BELOW'}** its 14-period mean.\n` +
        `• **Live 14-RSI Reading:** **${tech.rsi14}** (${tech.rsi14 > 65 ? 'Extended / watch for divergence' : tech.rsi14 < 35 ? 'Oversold bounce watch' : 'Neutral momentum band'}).\n` +
        `• **Breakout Zones:** Resistance **₹${tech.resistance}** | Support **₹${tech.support}** | ATR: ₹${tech.atrValue}.\n\n` +
        `✅ **Execution Rule:** Wait for a full candle close above resistance with volume confirmation rather than chasing mid-candle wicks.`;
    }

    // 11. Valuation & Fundamentals
    if (q.includes('pe') || q.includes('roe') || q.includes('ratio') || q.includes('debt') || q.includes('fundamental') || q.includes('balance sheet') || q.includes('valuation')) {
      return `📑 **Fundamental Valuation Framework** (Active Reference: ${selectedStock.symbol} @ **${selectedStock.peRatio}x P/E**)\n\n` +
        `• **P/E Multiple:** Compare against sector peers — **${selectedStock.symbol}** (${selectedStock.sector}) trades at **${selectedStock.peRatio}x P/E** (${selectedStock.peRatio > 35 ? 'growth premium' : 'moderate valuation'}).\n` +
        `• **ROE & Capital Efficiency:** Institutional compounders sustain >18% ROE alongside Debt/Equity < 0.5x.\n` +
        `• **Cash Conversion:** Check Operating Cash Flow vs Net Profit inside the **Reports & Audits** tab for any NSE/BSE company or uploaded PDF.`;
    }

    // 12. Context-Rich Synthesized Fallback (never generic boilerplate)
    const activeTech = computeStockTechnicals(selectedStock);
    const nifty = indices[0];
    return `🤖 **TradeSense Live Briefing for "${query}"**\n\n` +
      `• **Active Terminal Context:** **${selectedStock.name} (${selectedStock.symbol})** at ₹${selectedStock.currentPrice.toFixed(2)} (${selectedStock.changePercent >= 0 ? '+' : ''}${selectedStock.changePercent.toFixed(2)}%) • SMA(14): ₹${activeTech.sma14} • RSI(14): ${activeTech.rsi14}\n` +
      `• **Market Benchmark:** ${nifty ? `${nifty.symbol} ${nifty.price.toFixed(2)} (${nifty.changePercent >= 0 ? '+' : ''}${nifty.changePercent.toFixed(2)}%)` : 'NSE/BSE Feed Ready'} (${isRealMarketHours ? 'Open' : 'Closed'})\n` +
      `• **Your Account Status:** Equity ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 0 })} | Open Positions: ${positions.length} | Discipline: ${disciplineScore}/100\n\n` +
      `💡 *Try asking specifically about any NSE/BSE company name (e.g. "Analyze INFY vs TCS"), "Review my portfolio", "Calculate 1% risk size for ${selectedStock.symbol}", or "Market outlook today".*`;
  };

  const handleSendQuestion = async (questionText?: string) => {
    const textToSend = questionText || inputQuestion;
    if (!textToSend.trim()) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: Date.now()
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputQuestion('');
    setIsAiTyping(true);

    try {
      const replyText = await generateDynamicChatReply(textToSend, nextHistory);
      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: replyText,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch {
      const errorMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: 'Unable to compute live telemetry right now. Please try your question again.',
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsAiTyping(false);
    }
  };

  // --- Dynamic Trade Post-Mortem Generator ---
  const handleRunPostMortem = async (querySymbol?: string, onlineItem?: YahooSearchResultItem) => {
    let targetSymbol = (querySymbol || companyQuery).trim().toUpperCase();
    if (!targetSymbol) return;

    setActivePmSymbol(targetSymbol);
    setIsAnalyzingPostMortem(true);

    let stockMeta: Stock | null = stocks.find(s => s.symbol.toUpperCase() === targetSymbol) || null;

    if (!stockMeta && onlineItem) {
      try {
        stockMeta = await fetchStockAsEntity(onlineItem);
        addOrSelectDynamicStock(stockMeta);
      } catch {}
    } else if (!stockMeta) {
      try {
        const onlineSearch = await searchAllIndianStocks(targetSymbol);
        if (onlineSearch.length > 0) {
          stockMeta = await fetchStockAsEntity(onlineSearch[0]);
          addOrSelectDynamicStock(stockMeta);
        }
      } catch {}
    }

    const companyName = stockMeta?.name || `${targetSymbol} Ltd`;
    const price = stockMeta?.currentPrice || 500;
    const sector = stockMeta?.sector || 'NSE / BSE Equity';
    const tech = stockMeta ? computeStockTechnicals(stockMeta) : null;
    const atr = tech ? tech.atrValue : parseFloat((price * 0.022).toFixed(2));
    const recommendedSl = parseFloat((price - Math.max(price * 0.018, atr * 1.1)).toFixed(2));
    const recommendedTarget = parseFloat((price + Math.max(price * 0.045, atr * 2.5)).toFixed(2));

    // Find all trades & active holdings for this company
    const matchedOrders = orders
      .filter(o => o.symbol.toUpperCase() === targetSymbol || o.stockName.toUpperCase().includes(targetSymbol))
      .slice()
      .sort((a, b) => a.timestamp - b.timestamp);

    const openPos = positions.find(p => p.symbol.toUpperCase() === targetSymbol);

    if (matchedOrders.length > 0 || openPos) {
      const buyOrders = matchedOrders.filter(o => o.type === 'BUY');
      const sellOrders = matchedOrders.filter(o => o.type === 'SELL');

      const realizedPnL = sellOrders.reduce((acc, o) => acc + (o.realizedPnL || 0), 0);
      const unrealizedPnL = openPos ? (price - openPos.averagePrice) * openPos.quantity : 0;
      const netPnL = parseFloat((realizedPnL + unrealizedPnL).toFixed(2));

      const closedPnLs = sellOrders.map(o => o.realizedPnL || 0);
      if (openPos) closedPnLs.push(unrealizedPnL);

      const winCount = closedPnLs.filter(val => val > 0).length;
      const totalEvalTrades = closedPnLs.length || 1;
      const winRate = Math.round((winCount / totalEvalTrades) * 100);
      const hasLoss = netPnL < 0;

      // Compute true hold time / execution cadence from real order timestamps
      const holdDurationsMs: number[] = [];
      let lastBuyTs: number | null = null;
      for (const ord of matchedOrders) {
        if (ord.type === 'BUY') {
          if (lastBuyTs === null) lastBuyTs = ord.timestamp;
        } else if (ord.type === 'SELL' && lastBuyTs !== null) {
          holdDurationsMs.push(Math.max(1000, ord.timestamp - lastBuyTs));
          lastBuyTs = null;
        }
      }

      const formatDuration = (ms: number): string => {
        const mins = Math.round(ms / 60000);
        if (mins < 1) return `${Math.max(1, Math.round(ms / 1000))}s (Scalp)`;
        if (mins < 60) return `${mins}m (Intraday)`;
        const hrs = (ms / 3600000).toFixed(1);
        return `${hrs}h (Swing / Session)`;
      };

      const avgHoldTime = holdDurationsMs.length > 0
        ? formatDuration(holdDurationsMs.reduce((a, b) => a + b, 0) / holdDurationsMs.length)
        : openPos && buyOrders.length > 0
        ? `Open Holding (${formatDuration(Date.now() - buyOrders[buyOrders.length - 1].timestamp).replace(/ \(.*\)/, '')})`
        : matchedOrders.length > 0
        ? 'Single-Side Entry (No Exit Yet)'
        : 'Active Holding Tracked';

      // Inspect execution velocity (orders within 15 mins of each other)
      let rapidSuccessionCount = 0;
      for (let i = 1; i < matchedOrders.length; i++) {
        if (matchedOrders[i].timestamp - matchedOrders[i - 1].timestamp <= 15 * 60 * 1000) {
          rapidSuccessionCount++;
        }
      }

      const marketOrderBuys = buyOrders.filter(o => o.mode === 'MARKET').length;
      const avgBuyPrice = buyOrders.length > 0
        ? buyOrders.reduce((s, o) => s + o.price * o.quantity, 0) / Math.max(1, buyOrders.reduce((s, o) => s + o.quantity, 0))
        : (openPos?.averagePrice || price);
      const maxOrderCapital = matchedOrders.length > 0
        ? Math.max(...matchedOrders.map(o => o.totalAmount))
        : (openPos ? openPos.averagePrice * openPos.quantity : 0);
      const concentrationPct = totalEquity > 0 ? Math.round((maxOrderCapital / totalEquity) * 100) : 0;

      const mistakes: TradePostMortemResult['mistakes'] = [];

      if (marketOrderBuys > 0 && hasLoss) {
        mistakes.push({
          title: `Market-Order Chasing (${marketOrderBuys}/${buyOrders.length} Unbuffered Entries)`,
          detail: `Orders for ${targetSymbol} executed via MARKET fills near avg ₹${avgBuyPrice.toFixed(2)} without limit pullback patience against intraday swings (~₹${atr} ATR).`,
          severity: 'High'
        });
      }

      if (hasLoss) {
        mistakes.push({
          title: 'Negative Net Expectancy on Drawdown Exit',
          detail: `Combined ${targetSymbol} P&L sits at -₹${Math.abs(netPnL).toFixed(2)} (Realized ₹${realizedPnL.toFixed(2)}, Open ₹${unrealizedPnL.toFixed(2)}). Tightening stop-loss triggers prevents minor dips from compounding.`,
          severity: 'High'
        });
      } else if (sellOrders.length > 0 && winRate < 60) {
        mistakes.push({
          title: `Mixed Hit Rate (${winRate}% Wins Across ${sellOrders.length} Exits)`,
          detail: `Positive net P&L (+₹${netPnL.toFixed(2)}) relies on select winners; trimming early losing entries would raise consistency.`,
          severity: 'Medium'
        });
      }

      if (rapidSuccessionCount >= 2 || recentTradeCount15m >= 3) {
        mistakes.push({
          title: 'Elevated Execution Velocity / Churn Alert',
          detail: `Detected ${rapidSuccessionCount} rapid follow-on orders on ${targetSymbol} within 15-minute windows (Global Sentinel Velocity: ${recentTradeCount15m} trades). Wait for candle closes before re-entering.`,
          severity: 'Medium'
        });
      }

      if (concentrationPct >= 30) {
        mistakes.push({
          title: `High Single-Trade Capital Concentration (${concentrationPct}%)`,
          detail: `Largest ${targetSymbol} order used ₹${maxOrderCapital.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (~${concentrationPct}% of ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 0 })} equity). Sizing above 25% amplifies emotional stress.`,
          severity: 'Medium'
        });
      }

      if (mistakes.length === 0) {
        mistakes.push({
          title: 'Opportunity Cost: Profit Trailing Tightness',
          detail: `${targetSymbol} executions show healthy positive discipline (+₹${netPnL.toFixed(2)}). Consider scaling out 50% at 2R and trailing the rest below 14-SMA (₹${tech?.sma14 ?? recommendedSl}).`,
          severity: 'Low'
        });
      }

      const actionableImprovements: TradePostMortemResult['actionableImprovements'] = [
        {
          step: `Place ATR Stop-Loss at ₹${recommendedSl}`,
          rationale: `Calibrated to ${targetSymbol}'s current ₹${atr} candle ATR so normal volatility doesn't shake you out while capping equity risk.`
        },
        {
          step: `Aim for ₹${recommendedTarget} Target (1:2.5 R:R)`,
          rationale: `At CMP ₹${price.toFixed(2)}${tech ? ` (RSI ${tech.rsi14}, Resistance ₹${tech.resistance})` : ''}, trail stop-loss to breakeven once +2% in profit.`
        },
        {
          step: `Align Sizing with Sentinel Score (${disciplineScore}/100)`,
          rationale: `Risk at most ₹${(totalEquity * 0.015).toFixed(0)} (1.5% of ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 0 })} equity) on your next ${targetSymbol} setup.`
        }
      ];

      // Dynamic emotional score combining Sentinel score, win rate, churn, and P&L
      const rawEmotion = Math.round(
        disciplineScore * 0.55 +
        winRate * 0.30 +
        (hasLoss ? -10 : 12) -
        rapidSuccessionCount * 4 -
        (hasLoss ? marketOrderBuys * 2 : 0)
      );
      const emotionalScore = Math.max(18, Math.min(98, rawEmotion));

      setPostMortemResult({
        symbol: targetSymbol,
        companyName,
        totalTrades: matchedOrders.length,
        buyCount: buyOrders.length,
        sellCount: sellOrders.length,
        netPnL,
        winRate,
        avgHoldTime,
        bestTrade: closedPnLs.length > 0 ? Math.max(...closedPnLs) : 0,
        worstTrade: closedPnLs.length > 0 ? Math.min(...closedPnLs) : 0,
        emotionalScore,
        mistakes,
        actionableImprovements,
        aiVerdict: hasLoss
          ? `⚠️ ${targetSymbol} Autopsy: Net ${netPnL.toFixed(2)} across ${matchedOrders.length} orders${openPos ? ` + ${openPos.quantity} open qty` : ''} (Win Rate ${winRate}%, Avg Hold ${avgHoldTime}). Primary leak: ${mistakes[0].title}.`
          : `✅ ${targetSymbol} Autopsy: Net +₹${netPnL.toFixed(2)} across ${matchedOrders.length} orders${openPos ? ` (${openPos.quantity} open @ ₹${openPos.averagePrice.toFixed(2)})` : ''} • Win Rate ${winRate}% • Emotional Discipline ${emotionalScore}/100.`
      });
    } else {
      // Stock not traded yet - generate live Pre-Trade Technical & Portfolio Autopsy
      const entryLow = parseFloat(Math.max(tech?.support || price * 0.985, price - atr * 0.6).toFixed(2));
      const entryZone = `₹${entryLow.toFixed(2)} - ₹${price.toFixed(2)}`;
      const slLevel = `₹${recommendedSl}`;
      const targetLevel = `₹${recommendedTarget}`;
      const maxRiskAmt = (totalEquity * 0.015).toFixed(0);
      const suggestedQty = Math.max(1, Math.floor(Number(maxRiskAmt) / Math.max(1, price - recommendedSl)));

      setPostMortemResult({
        symbol: targetSymbol,
        companyName,
        totalTrades: 0,
        buyCount: 0,
        sellCount: 0,
        netPnL: 0,
        winRate: 0,
        avgHoldTime: 'Pre-Trade Mode (0 Executions)',
        bestTrade: 0,
        worstTrade: 0,
        emotionalScore: Math.max(40, Math.min(96, disciplineScore)),
        mistakes: [
          {
            title: `Zero Logged Executions for ${targetSymbol}`,
            detail: `No paper orders or holdings exist for ${targetSymbol} yet (Global Portfolio holds ${positions.length} active stocks & ${orders.length} total orders). Showing live pre-trade risk audit.`,
            severity: 'Low'
          },
          {
            title: `Live Volatility & Momentum Profile (${sector})`,
            detail: `${targetSymbol} is ${tech ? `at RSI ${tech.rsi14}, ${tech.priceAboveSma ? 'above' : 'below'} 14-SMA ₹${tech.sma14}, with ` : ''}ATR ₹${atr} (${((atr / Math.max(1, price)) * 100).toFixed(2)}%/candle). Unhedged oversized entries risk sharp drawdowns.`,
            severity: 'Medium'
          }
        ],
        actionableImprovements: [
          {
            step: `Recommended Size: ${suggestedQty} Shares (${entryZone})`,
            rationale: `Caps 1.5% risk of your ₹${totalEquity.toLocaleString('en-IN', { maximumFractionDigits: 0 })} equity (~₹${maxRiskAmt} max downside).`
          },
          {
            step: `Hard ATR Stop-Loss at ${slLevel}`,
            rationale: `Placed beneath local support${tech ? ` (₹${tech.support})` : ''} to avoid whipsaws while guarding capital.`
          },
          {
            step: `Target Objective ${targetLevel} (1:2.5 R:R)`,
            rationale: `Wait for pullback toward ${entryLow.toFixed(2)} or breakout close above ₹${tech?.resistance ?? (price * 1.02).toFixed(2)}.`
          }
        ],
        aiVerdict: `🔍 Pre-Trade Diagnosis for ${companyName} (${targetSymbol}) at ₹${price.toFixed(2)}: ${tech ? `RSI ${tech.rsi14}, 14-SMA ₹${tech.sma14}, ATR ₹${atr}.` : `Sector: ${sector}.`} Sentinel Discipline stands at ${disciplineScore}/100.`
      });
    }

    setIsAnalyzingPostMortem(false);
  };

  // Run initial post-mortem and refresh automatically when selectedStock or user orders change
  useEffect(() => {
    const sym = selectedStock?.symbol || 'TATAMOTORS';
    setCompanyQuery(sym);
    handleRunPostMortem(sym);
  }, [selectedStock?.symbol]);

  useEffect(() => {
    if (activePmSymbol) {
      handleRunPostMortem(activePmSymbol);
    }
  }, [orders.length, positions.length, disciplineScore]);

  return (
    <div className="space-y-4">
      {/* Swiss Header Row & Subtab Pill */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
            AI Studio &amp; Post-Mortem
          </h1>
          <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5 max-w-2xl">
            24/7 Indian equity market intelligence and psychological trade autopsies across NSE &amp; BSE equities.
          </p>
        </div>

        <div className="w-full sm:w-auto ts-nav-dock p-1 rounded-full flex items-center gap-1 shrink-0">
          <button
            onClick={() => setActiveSubTab('CHAT')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-full text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
              activeSubTab === 'CHAT'
                ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>AI Market Chat</span>
          </button>
          <button
            onClick={() => setActiveSubTab('POSTMORTEM')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-full text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
              activeSubTab === 'POSTMORTEM'
                ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>Trade Post-Mortem</span>
          </button>
        </div>
      </div>

      {/* --- SUB-TAB 1: AI MARKET CHAT --- */}
      {activeSubTab === 'CHAT' && (
        <div className="ts-card rounded-[20px] overflow-hidden flex flex-col h-[calc(100vh-210px)] min-h-[460px] sm:h-[620px]">
          {/* Chat Header */}
          <div className="p-4 border-b border-[var(--ts-border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center">
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[var(--ts-text-primary)] flex items-center gap-2">
                  <span>TradeSense AI Financial Advisor</span>
                  <span
                    className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold"
                    style={{ backgroundColor: 'var(--ts-profit-bg)', color: 'var(--ts-profit)' }}
                  >
                    Online 24/7
                  </span>
                </h3>
                <p className="text-[11px] text-[var(--ts-text-secondary)]">
                  Context: <span className="font-mono font-semibold text-[var(--ts-text-primary)]">{selectedStock.symbol} ₹{selectedStock.currentPrice.toFixed(2)}</span> • Cash ₹{availableCash.toLocaleString('en-IN', { maximumFractionDigits: 0 })} • Discipline {disciplineScore}/100
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setMessages([
                  {
                    id: `m-${Date.now()}`,
                    sender: 'ai',
                    text: 'Chat cleared. Ask me any question about Indian stocks, options, balance sheets, or trading psychology!',
                    timestamp: Date.now(),
                  },
                ]);
              }}
              className="text-xs px-3 py-1.5 rounded-full ts-btn-secondary flex items-center gap-1.5 font-semibold"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'ai' && (
                  <div className="w-8 h-8 rounded-full bg-[var(--ts-pill-bg)] flex items-center justify-center text-[var(--ts-text-primary)] shrink-0 mt-1">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] md:max-w-[75%] rounded-2xl p-3.5 sm:p-4 text-xs md:text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] rounded-tr-none shadow-sm'
                      : 'bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-[var(--ts-text-primary)] rounded-tl-none space-y-2'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.text}</div>
                  <div
                    className={`text-[10px] mt-1.5 font-mono ${
                      msg.sender === 'user' ? 'opacity-70 text-right' : 'text-[var(--ts-text-muted)]'
                    }`}
                  >
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}

            {isAiTyping && (
              <div className="flex gap-2.5 justify-start items-center">
                <div className="w-8 h-8 rounded-full bg-[var(--ts-pill-bg)] flex items-center justify-center text-[var(--ts-text-primary)] shrink-0">
                  <Sparkles className="w-4 h-4 animate-spin" />
                </div>
                <div className="p-3 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-xs text-[var(--ts-text-secondary)] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analyzing live market data...
                </div>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>

          {/* Quick Prompt Pills */}
          <div className="px-4 py-2 border-t border-[var(--ts-border-subtle)] bg-[var(--ts-bg-surface-muted)] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] uppercase font-bold text-[var(--ts-text-muted)] shrink-0 mr-1">
              Suggested:
            </span>
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => handleSendQuestion(p)}
                className="px-3 py-1 rounded-full ts-btn-secondary text-[11px] whitespace-nowrap font-medium"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <div className="p-3 sm:p-4 border-t border-[var(--ts-border-subtle)]">
            <form
              onSubmit={e => {
                e.preventDefault();
                handleSendQuestion();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Ask about Tata Motors outlook, option strategies, stop loss, or risk rules..."
                value={inputQuestion}
                onChange={e => setInputQuestion(e.target.value)}
                className="flex-1 ts-input rounded-full px-4 py-2.5 text-xs md:text-sm"
              />
              <button
                type="submit"
                disabled={!inputQuestion.trim() || isAiTyping}
                className="w-10 h-10 rounded-full ts-btn-primary flex items-center justify-center disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- SUB-TAB 2: TRADE POST-MORTEM --- */}
      {activeSubTab === 'POSTMORTEM' && (
        <div className="space-y-4">
          {/* Search & Stock Selection */}
          <div className="ts-card rounded-[20px] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search NSE / BSE stock (Tata Motors, Reliance, Suzlon, Zomato)..."
                  value={companyQuery}
                  onChange={e => setCompanyQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleRunPostMortem()}
                  className="w-full ts-input rounded-full pl-10 pr-10 py-2.5 text-xs sm:text-sm uppercase font-mono"
                />
                {isSearchingPmOnline && (
                  <Loader2 className="w-4 h-4 text-[var(--ts-text-secondary)] absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin" />
                )}
              </div>

              <button
                onClick={() => handleRunPostMortem()}
                disabled={!companyQuery.trim() || isAnalyzingPostMortem}
                className="py-2.5 px-5 rounded-full ts-btn-primary font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
              >
                <Stethoscope className="w-4 h-4" />
                <span>{isAnalyzingPostMortem ? 'Analyzing...' : 'Run Trade Post-Mortem'}</span>
              </button>

              <button
                onClick={() => setIsSearchModalOpen(true)}
                className="py-2.5 px-4 rounded-full ts-btn-secondary font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0"
              >
                <Layers className="w-4 h-4" />
                <span>Browse All ({stocks.length})</span>
              </button>
            </div>

            {pmSearchResults.length > 0 && (
              <div className="p-3 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] space-y-2">
                <div className="text-[10px] font-bold text-[var(--ts-text-secondary)] uppercase tracking-wider flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  <span>Discovered Companies ({pmSearchResults.length}):</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {pmSearchResults.map(item => (
                    <button
                      key={item.rawSymbol}
                      onClick={() => {
                        setCompanyQuery(item.symbol);
                        handleRunPostMortem(item.symbol, item);
                      }}
                      className="px-3 py-1.5 rounded-full ts-btn-secondary text-left flex items-center gap-2 text-xs"
                    >
                      <span className="font-bold font-mono">{item.symbol}</span>
                      <span className="text-[11px] text-[var(--ts-text-secondary)] truncate max-w-[140px]">
                        {item.name}
                      </span>
                      <span className="text-[9px] bg-[var(--ts-pill-bg)] px-1.5 py-0.5 rounded-full font-mono">
                        {item.exchange}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Sector Filter */}
            <div className="flex items-center gap-1.5 pt-1 overflow-x-auto scrollbar-none">
              <span className="text-[10px] uppercase font-bold text-[var(--ts-text-muted)] mr-1 shrink-0">
                Sector:
              </span>
              {['ALL', 'Automobile', 'Energy & Oil', 'Banking & Financial', 'Information Tech', 'FMCG', 'Renewable Energy'].map(
                sec => (
                  <button
                    key={sec}
                    onClick={() => setSelectedSectorFilter(sec)}
                    className={`px-3 py-1 rounded-full text-[10px] font-semibold transition shrink-0 ${
                      selectedSectorFilter === sec
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
                        : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                    }`}
                  >
                    {sec}
                  </button>
                )
              )}
            </div>

            {/* Popular Stocks */}
            <div className="flex items-center gap-1.5 pt-1 text-xs overflow-x-auto scrollbar-none">
              <span className="text-[var(--ts-text-muted)] text-[11px] shrink-0">Popular:</span>
              {filteredLocalStocks.slice(0, 12).map(s => (
                <button
                  key={s.symbol}
                  onClick={() => {
                    setCompanyQuery(s.symbol);
                    handleRunPostMortem(s.symbol);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-mono transition shrink-0 ${
                    companyQuery.toUpperCase() === s.symbol
                      ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] font-bold'
                      : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                  }`}
                >
                  {s.symbol}
                </button>
              ))}
            </div>
          </div>

          {/* Post-Mortem Results */}
          {postMortemResult && (
            <div className="space-y-4 ts-enter">
              <div className="ts-card rounded-[20px] p-5">
                <div className="flex flex-wrap items-center justify-between pb-4 border-b border-[var(--ts-border-subtle)] gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg sm:text-xl font-bold text-[var(--ts-text-primary)]">
                        {postMortemResult.companyName}
                      </h3>
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-bold">
                        {postMortemResult.symbol}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ts-text-secondary)] mt-0.5">
                      Automated Trade Post-Mortem &amp; Behavioral Autopsy Report
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase font-semibold">
                        Net Realized P&amp;L
                      </div>
                      <div
                        className="text-xl font-bold font-mono"
                        style={{ color: postMortemResult.netPnL >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                      >
                        {postMortemResult.netPnL >= 0 ? '+' : ''}₹{postMortemResult.netPnL.toFixed(2)}
                      </div>
                    </div>

                    <div className="ts-hero-card px-3.5 py-2 rounded-2xl text-center">
                      <div className="text-[10px] text-[var(--ts-text-on-hero-muted)] uppercase font-semibold">
                        Emotional Score
                      </div>
                      <div
                        className="text-lg font-bold font-mono"
                        style={{ color: postMortemResult.emotionalScore >= 70 ? '#4ADE80' : '#F87171' }}
                      >
                        {postMortemResult.emotionalScore} / 100
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-4">
                  <div className="bg-[var(--ts-bg-surface-muted)] p-3 rounded-2xl border border-[var(--ts-border-subtle)]">
                    <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase block">Total Orders</span>
                    <span className="text-sm font-bold text-[var(--ts-text-primary)] font-mono">
                      {postMortemResult.totalTrades}
                    </span>
                  </div>
                  <div className="bg-[var(--ts-bg-surface-muted)] p-3 rounded-2xl border border-[var(--ts-border-subtle)]">
                    <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase block">Win Rate</span>
                    <span className="text-sm font-bold text-[var(--ts-text-primary)] font-mono">
                      {postMortemResult.winRate}%
                    </span>
                  </div>
                  <div className="bg-[var(--ts-bg-surface-muted)] p-3 rounded-2xl border border-[var(--ts-border-subtle)]">
                    <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase block">Hold Mode</span>
                    <span className="text-xs font-bold text-[var(--ts-text-primary)] font-mono">
                      {postMortemResult.avgHoldTime}
                    </span>
                  </div>
                  <div className="bg-[var(--ts-bg-surface-muted)] p-3 rounded-2xl border border-[var(--ts-border-subtle)]">
                    <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase block">Best Closed</span>
                    <span className="text-sm font-bold font-mono" style={{ color: 'var(--ts-profit)' }}>
                      +₹{postMortemResult.bestTrade.toFixed(2)}
                    </span>
                  </div>
                  <div className="bg-[var(--ts-bg-surface-muted)] p-3 rounded-2xl border border-[var(--ts-border-subtle)]">
                    <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase block">Max Drawdown</span>
                    <span className="text-sm font-bold font-mono" style={{ color: 'var(--ts-loss)' }}>
                      ₹{postMortemResult.worstTrade.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Executive Verdict */}
                <div className="mt-4 p-4 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-xs md:text-sm text-[var(--ts-text-primary)] leading-relaxed whitespace-pre-wrap">
                  {postMortemResult.aiVerdict}
                </div>
              </div>

              {/* 2-Columns: Mistakes vs Improvements */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  className="rounded-[20px] p-5 border space-y-3"
                  style={{
                    backgroundColor: 'var(--ts-loss-bg)',
                    borderColor: 'var(--ts-loss-border)',
                  }}
                >
                  <div
                    className="flex items-center justify-between pb-2.5 border-b"
                    style={{ borderColor: 'var(--ts-loss-border)' }}
                  >
                    <h4 className="font-bold text-sm uppercase tracking-wide" style={{ color: 'var(--ts-loss)' }}>
                      Identified Pitfalls
                    </h4>
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[var(--ts-bg-surface)] text-[var(--ts-text-primary)]">
                      {postMortemResult.mistakes.length} Factors
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {postMortemResult.mistakes.map((m, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl bg-[var(--ts-bg-surface)] border border-[var(--ts-border-subtle)] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-[var(--ts-text-primary)]">{m.title}</span>
                          <span
                            className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold shrink-0"
                            style={{
                              backgroundColor: 'var(--ts-loss-bg)',
                              color: 'var(--ts-loss)',
                            }}
                          >
                            {m.severity}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ts-text-secondary)]">{m.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className="rounded-[20px] p-5 border space-y-3"
                  style={{
                    backgroundColor: 'var(--ts-profit-bg)',
                    borderColor: 'var(--ts-profit-border)',
                  }}
                >
                  <div
                    className="flex items-center justify-between pb-2.5 border-b"
                    style={{ borderColor: 'var(--ts-profit-border)' }}
                  >
                    <h4 className="font-bold text-sm uppercase tracking-wide" style={{ color: 'var(--ts-profit)' }}>
                      Actionable Protocol
                    </h4>
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[var(--ts-bg-surface)] text-[var(--ts-text-primary)]">
                      Fixes
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {postMortemResult.actionableImprovements.map((act, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl bg-[var(--ts-bg-surface)] border border-[var(--ts-border-subtle)] space-y-1"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--ts-profit)' }} />
                          <span className="font-bold text-xs text-[var(--ts-text-primary)]">{act.step}</span>
                        </div>
                        <p className="text-xs text-[var(--ts-text-secondary)] pl-6">{act.rationale}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- ALL COMPANIES BROWSER MODAL --- */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="ts-card rounded-3xl max-w-2xl w-full max-h-[80vh] flex flex-col shadow-2xl overflow-hidden ts-enter">
            <div className="p-4 border-b border-[var(--ts-border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--ts-text-secondary)]" />
                <h3 className="font-bold text-sm text-[var(--ts-text-primary)]">
                  Select Company for Post-Mortem
                </h3>
              </div>
              <button
                onClick={() => setIsSearchModalOpen(false)}
                className="text-xs px-3 py-1 rounded-full ts-btn-secondary font-semibold"
              >
                ✕ Close
              </button>
            </div>

            <div className="p-4 border-b border-[var(--ts-border-subtle)]">
              <input
                type="text"
                placeholder="Search symbol or name (Tata, Reliance, Suzlon, Zomato)..."
                value={companyQuery}
                onChange={e => setCompanyQuery(e.target.value)}
                autoFocus
                className="w-full ts-input rounded-full px-4 py-2.5 text-xs font-mono"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <div className="text-[10px] font-bold text-[var(--ts-text-secondary)] uppercase tracking-wider mb-2">
                Available Equities ({filteredLocalStocks.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredLocalStocks.map(s => (
                  <button
                    key={s.symbol}
                    onClick={() => {
                      setCompanyQuery(s.symbol);
                      handleRunPostMortem(s.symbol);
                      setIsSearchModalOpen(false);
                    }}
                    className="p-3 rounded-2xl bg-[var(--ts-bg-surface-muted)] hover:border-[var(--ts-border-strong)] border border-[var(--ts-border-subtle)] text-left transition flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-xs text-[var(--ts-text-primary)] font-mono">{s.symbol}</div>
                      <div className="text-[11px] text-[var(--ts-text-secondary)] truncate max-w-[180px]">
                        {s.name}
                      </div>
                      <div className="text-[10px] text-[var(--ts-text-muted)]">{s.sector}</div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-xs font-bold text-[var(--ts-text-primary)]">
                        ₹{s.currentPrice.toFixed(2)}
                      </div>
                      <div
                        className="text-[10px] font-bold"
                        style={{ color: s.change >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                      >
                        {s.change >= 0 ? '+' : ''}{s.changePercent.toFixed(2)}%
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
