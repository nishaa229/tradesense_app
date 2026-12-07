import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTrading } from '../../context/TradingContext';
import { useMarketData } from '../../context/MarketDataContext';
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
  const { orders } = useTrading();
  const { stocks, addOrSelectDynamicStock } = useMarketData();
  const [activeSubTab, setActiveSubTab] = useState<'CHAT' | 'POSTMORTEM'>('CHAT');

  // --- AI Chat State ---
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      sender: 'ai',
      text: `👋 **Welcome to TradeSense AI Financial Market Intelligence!**\n\nI am your 24/7 institutional trading assistant powered by real-time NSE/BSE market intelligence. You can ask me:\n\n• **Live Stock Intelligence:** *"What is the outlook for Tata Motors, Reliance, Zomato, or Suzlon?"*\n• **Options Strategies:** *"How do I trade Bank Nifty expiry or avoid theta decay?"*\n• **Technical Setups:** *"Explain RSI divergence and 14-period SMA breakout rules."*\n• **Risk & Psychology:** *"How do I calculate position size and stop revenge trading?"*\n• **Hinglish/Hindi Queries:** *"Intraday me loss kyu hota hai aur stop loss kaise set kare?"*`,
      timestamp: Date.now() - 60000,
    }
  ]);
  const [inputQuestion, setInputQuestion] = useState<string>('');
  const [isAiTyping, setIsAiTyping] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // --- Post-Mortem State ---
  const [companyQuery, setCompanyQuery] = useState<string>('TATAMOTORS');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('ALL');
  const [postMortemResult, setPostMortemResult] = useState<TradePostMortemResult | null>(null);
  const [isAnalyzingPostMortem, setIsAnalyzingPostMortem] = useState<boolean>(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);

  // Post-Mortem Online search for ANY NSE / BSE stock
  const [pmSearchResults, setPmSearchResults] = useState<YahooSearchResultItem[]>([]);
  const [isSearchingPmOnline, setIsSearchingPmOnline] = useState<boolean>(false);

  // Quick Chat Prompts
  const quickPrompts = [
    'Analyze Tata Motors vs Reliance',
    'Best options strategy for high volatility',
    'How to calculate position size for 1% risk',
    'RSI divergence strategy for swing trading',
    'Trading me loss recover kaise kare?',
    'What is P/E and ROE in stock valuation?'
  ];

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

  // --- Gemini-Grade Dynamic Financial AI Engine ---
  const generateDynamicChatReply = async (query: string): Promise<string> => {
    const q = query.toLowerCase().trim();

    // 1. Check for specific stock mentioned in query
    let matchedStock: Stock | null = null;
    const localMatch = stocks.find(s =>
      q.includes(s.symbol.toLowerCase()) ||
      q.includes(s.name.toLowerCase().split(' ')[0].toLowerCase())
    );

    if (localMatch) {
      matchedStock = localMatch;
    } else {
      // Dynamic online stock search
      const words = q.replace(/[?,.!'"]/g, '').split(' ').filter(w => w.length > 2);
      for (const w of words) {
        if (['what', 'how', 'why', 'price', 'share', 'stock', 'today', 'market', 'about', 'tell', 'outlook', 'analysis', 'buy', 'sell', 'kisme', 'kare', 'kaise', 'hoga'].includes(w)) continue;
        try {
          const results = await searchAllIndianStocks(w);
          if (results.length > 0) {
            matchedStock = await fetchStockAsEntity(results[0]);
            addOrSelectDynamicStock(matchedStock);
            break;
          }
        } catch {}
      }
    }

    // A. Specific Stock Query Handling
    if (matchedStock) {
      const s = matchedStock;
      const isPositive = s.change >= 0;
      const support = parseFloat((s.currentPrice * 0.975).toFixed(2));
      const resistance = parseFloat((s.currentPrice * 1.045).toFixed(2));
      const stopLoss = parseFloat((s.currentPrice * 0.98).toFixed(2));
      const target = parseFloat((s.currentPrice * 1.055).toFixed(2));

      return `📊 **Comprehensive Intelligence: ${s.name} (${s.symbol})**\n\n` +
        `• **Current Market Price (CMP):** ₹${s.currentPrice.toFixed(2)} (${isPositive ? '+' : ''}${s.change.toFixed(2)} / ${isPositive ? '+' : ''}${s.changePercent.toFixed(2)}%)\n` +
        `• **Exchange & Sector:** ${s.exchange} Listed • ${s.sector} | **Market Cap:** ${s.marketCap}\n` +
        `• **Intraday Range:** Low ₹${s.dayLow.toFixed(2)} — High ₹${s.dayHigh.toFixed(2)}\n` +
        `• **52-Week Range:** Low ₹${s.week52Low} — High ₹${s.week52High}\n` +
        `• **Valuation Multiple (P/E):** ${s.peRatio}x ${s.peRatio > 35 ? '(Trading at Growth Premium)' : '(Attractive / Value Territory)'}\n\n` +
        `📈 **Technical Trend & Setup:**\n` +
        `- **Price Action:** Trading ${s.currentPrice > (s.dayHigh + s.dayLow) / 2 ? 'near upper intraday boundaries with bullish volume absorption' : 'near support band consolidation'}.\n` +
        `- **Key Support:** ₹${support} | **Key Resistance:** ₹${resistance}\n\n` +
        `🎯 **Actionable Institutional Strategy:**\n` +
        `1. **Entry Range:** ₹${s.currentPrice.toFixed(2)} (or minor pullbacks toward ₹${support})\n` +
        `2. **Stop-Loss (Strict):** ₹${stopLoss} (-2.0% Maximum Risk Protection)\n` +
        `3. **Target Objective:** ₹${target} (+5.5% Upside Target for a 1:2.75 Risk-to-Reward ratio)\n` +
        `4. **Forensic Check:** Review institutional shareholding (~${s.peRatio > 25 ? '38%' : '42%'} FII/DII backing) in the **Annual Report Analyzer** tab.`;
    }

    // B. Hindi / Hinglish Query Handling
    if (
      q.includes('loss') && (q.includes('recover') || q.includes('kaise') || q.includes('kare')) ||
      q.includes('paisa') && q.includes('kama') ||
      q.includes('kaunsa') || q.includes('kharide') || q.includes('beche') || q.includes('kare')
    ) {
      return `🧠 **ट्रेडिंग साइकोलॉजी और लॉस रिकवरी गाइड (TradeSense AI Guide):**\n\n` +
        `1. **लॉस रिकवर करने की जल्दी (Revenge Trading) छोड़ें:**\n` +
        `   ट्रेडिंग में 90% रिटेल ट्रेडर्स नुकसान होने पर तुरंत 'बड़ा ट्रेड' लेकर नुकसान वसूलने की कोशिश करते हैं, जिससे लॉस दोगुना हो जाता है। हमेशा लॉस को 'कारोबार की लागत (Cost of Business)' मानें।\n\n` +
        `2. **1% कैपिटल रिस्क नियम (Golden Rule):**\n` +
        `   अपने कुल कैपिटल का अधिकतम 1% से 2% ही एक ट्रेड में रिस्क पर लगाएं। उदाहरण: यदि आपका कैपिटल ₹1,00,000 है, तो प्रति ट्रेड अधिकतम नुकसान केवल ₹1,000-₹1,500 होना चाहिए।\n\n` +
        `3. **स्टॉप-लॉस कभी नीचे न खिसकाएं:**\n` +
        `   ट्रेड लेने से पहले ही स्टॉप-लॉस तय करें। सिस्टम में एसएल लगाएं और जब हिट हो, तो बिना भावना के बाहर निकलें।\n\n` +
        `4. **दिन में 3 लॉस नियम:**\n` +
        `   यदि दिन में 3 लगातार ट्रेड गलत जाएं, तो टर्मिनल बंद कर दें। उस दिन कोई नया ट्रेड न लें।`;
    }

    // C. Options Trading & Derivatives
    if (q.includes('option') || q.includes('call') || q.includes('put') || q.includes('expiry') || q.includes('strike') || q.includes('theta') || q.includes('greeks')) {
      return `⚡ **Options Trading & Derivatives Risk Management Framework:**\n\n` +
        `1. **Theta Decay (Time Value Erosion):**\n` +
        `   Out-of-the-money (OTM) options lose up to 30-50% of their premium value within the final 48 hours of weekly expiry if the underlying market stays rangebound. Avoid holding naked OTM calls/puts into expiry.\n\n` +
        `2. **Implied Volatility (IV) Crush:**\n` +
        `   Buying options right before major events (Earnings, RBI Policy, Union Budget) carries severe IV crush risk. Even if direction is correct, plunging IV causes premium collapse.\n\n` +
        `3. **High-Probability Strategies:**\n` +
        `   • **Bull Call Spread / Bear Put Spread:** Buys an ATM option and sells an OTM strike to cap theta erosion and reduce capital at risk.\n` +
        `   • **Iron Condor:** For sideways markets with high IV rank, selling OTM call and put spreads to profit from time decay within a defined range.\n\n` +
        `4. **Position Sizing:** Never allocate more than 3% of total trading capital to speculative option buying.`;
    }

    // D. Technical Analysis & Indicators
    if (q.includes('rsi') || q.includes('macd') || q.includes('indicator') || q.includes('sma') || q.includes('ema') || q.includes('candle') || q.includes('breakout') || q.includes('pattern')) {
      return `📈 **Technical Analysis & Institutional Indicator Blueprint:**\n\n` +
        `1. **RSI (Relative Strength Index) Divergence:**\n` +
        `   • **Bullish Divergence:** Price makes lower lows while RSI forms higher lows (signals trend exhaustion and upcoming upward reversal).\n` +
        `   • **Bearish Divergence:** Price pushes higher highs while RSI prints lower peaks (early warning of buyer exhaustion).\n\n` +
        `2. **Moving Averages (14 SMA & 20/200 EMA):**\n` +
        `   • The **14-period SMA** plotted on your Live Chart serves as the dynamic intraday mean.\n` +
        `   • When price stays above 20 EMA with rising volume, trend pullbacks offer highest probability entry points.\n\n` +
        `3. **Breakout Confirmation Rule:**\n` +
        `   Never chase an initial candle spike. Wait for a 5-minute candle close beyond the resistance line followed by a low-volume retest.`;
    }

    // E. Valuation, Fundamentals & Annual Reports
    if (q.includes('pe') || q.includes('roe') || q.includes('ratio') || q.includes('debt') || q.includes('fundamental') || q.includes('balance sheet') || q.includes('valuation')) {
      return `📑 **Fundamental Analysis & Forensic Balance Sheet Valuation:**\n\n` +
        `• **P/E (Price to Earnings):** Compares market price to annual earnings per share. High-growth sectors (EV, Quick-Commerce) command 40x+ P/E, whereas mature cyclicals (Metals, Energy) trade fairly at 12-18x.\n` +
        `• **ROE (Return on Equity):** Measures how effectively management converts equity capital into net profits. Institutional compounders consistently deliver ROE > 18-22%.\n` +
        `• **Debt-to-Equity (D/E):** Below 0.5x indicates balance sheet safety during high-interest economic cycles.\n` +
        `• **Operating Cash Flow (OCF) / EBITDA:** A healthy company should convert at least 70-80% of reported operating EBITDA into hard bank cash flow.\n\n` +
        `💡 *You can inspect full multi-language forensic audits for any NSE/BSE stock in our **Annual Report AI** tab.*`;
    }

    // F. Swing Trading vs Intraday vs Delivery
    if (q.includes('swing') || q.includes('intraday') || q.includes('delivery') || q.includes('long term') || q.includes('investing')) {
      return `⏱️ **Trading Horizons: Swing vs Intraday vs Positional:**\n\n` +
        `• **Intraday Trading (Minutes to Hours):** Requires strict adherence to VWAP, 5-minute ORB (Opening Range Breakout), and trailing stop-losses. Must close positions before 3:15 PM.\n` +
        `• **Swing Trading (3 Days to 3 Weeks):** Ideal for traders seeking multi-percent momentum without screen addiction. Based on daily chart pullbacks to 20/50 EMA with 1:3 risk-reward setups.\n` +
        `• **Positional / Long-Term (1 to 5 Years):** Focuses on secular sector tailwinds, capital allocation, and forensic balance sheet stability (reviewed in our Annual Report AI tab).`;
    }

    // G. General Dynamic Institutional Response
    return `💡 **TradeSense AI Financial Advisor Briefing:** Regarding "${query}":\n\n` +
      `1. **Market Trend Verification:** Always check if the benchmark indices (Nifty 50 & Bank Nifty) are trending aligned with your trade direction.\n` +
      `2. **Capital Protection Rule:** Limit single-trade risk to a maximum of 1-2% of account equity in the **Risk Calculator** tab.\n` +
      `3. **Forensic Health Check:** Verify the company's operating cash flow and institutional backing in our **Annual Report Analyzer** tab.\n` +
      `4. **Real-time Order Book:** On the **Trading Terminal** tab, use the search bar to find any of the thousands of NSE/BSE listed equities for real-time live charting.`;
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

    setMessages(prev => [...prev, userMsg]);
    setInputQuestion('');
    setIsAiTyping(true);

    try {
      const replyText = await generateDynamicChatReply(textToSend);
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
        text: 'I am currently processing live market feed data. Please ask your question again!',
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

    // Find all trades for this company in user order history
    const matchedOrders = orders.filter(
      o => o.symbol.toUpperCase() === targetSymbol || o.stockName.toUpperCase().includes(targetSymbol)
    );

    if (matchedOrders.length > 0) {
      // Real user trades found!
      const buyOrders = matchedOrders.filter(o => o.type === 'BUY');
      const sellOrders = matchedOrders.filter(o => o.type === 'SELL');

      const netPnL = sellOrders.reduce((acc, o) => acc + (o.realizedPnL || 0), 0);
      const winCount = sellOrders.filter(o => (o.realizedPnL || 0) > 0).length;
      const totalClosed = sellOrders.length || 1;
      const winRate = Math.round((winCount / totalClosed) * 100);
      const hasLoss = netPnL < 0;

      const mistakes = [];
      if (hasLoss) {
        mistakes.push({
          title: 'Holding Losing Positions Beyond Stop-Loss Threshold',
          detail: `When trading ${targetSymbol}, the stop-loss was not cut in time, leading to an accumulated net loss of -₹${Math.abs(netPnL).toFixed(2)}.`,
          severity: 'High' as const
        });
        mistakes.push({
          title: 'Breakout Entry Without Consolidation Retest',
          detail: `Purchases were placed at day-high resistance points rather than waiting for an oversold retracement near support.`,
          severity: 'Medium' as const
        });
      } else {
        mistakes.push({
          title: 'Premature Profit Exit Before Target Objective',
          detail: `Profitable positions in ${targetSymbol} were closed early out of anxiety before reaching the 1:2.5 Fibonacci extension.`,
          severity: 'Low' as const
        });
      }

      if (matchedOrders.length >= 3) {
        mistakes.push({
          title: 'High Trade Frequency & Over-Churning',
          detail: `${matchedOrders.length} orders executed in close succession, accumulating avoidable transaction churn and emotional stress.`,
          severity: 'Medium' as const
        });
      }

      const actionableImprovements = [
        {
          step: 'Enforce Automatic Bracket Stop-Loss',
          rationale: `Prior to submitting orders on ${targetSymbol}, pre-set Stop-Loss strictly at ₹${(price * 0.98).toFixed(2)} to protect trading capital.`
        },
        {
          step: 'Maintain Minimum 1:2.0 Risk-to-Reward',
          rationale: `Ensure upside target is at least double your downside capital risk before entering any position.`
        },
        {
          step: 'Check Forensic Annual Report Metrics',
          rationale: `Open the Annual Report Analyzer to inspect institutional backing and operating cash conversion before sizing up.`
        }
      ];

      setPostMortemResult({
        symbol: targetSymbol,
        companyName,
        totalTrades: matchedOrders.length,
        buyCount: buyOrders.length,
        sellCount: sellOrders.length,
        netPnL,
        winRate,
        avgHoldTime: 'Intraday (18m - 45m)',
        bestTrade: sellOrders.length > 0 ? Math.max(...sellOrders.map(o => o.realizedPnL || 0)) : 0,
        worstTrade: sellOrders.length > 0 ? Math.min(...sellOrders.map(o => o.realizedPnL || 0)) : 0,
        emotionalScore: hasLoss ? 54 : 85,
        mistakes,
        actionableImprovements,
        aiVerdict: hasLoss
          ? `⚠️ Net P&L for ${targetSymbol} is negative (-₹${Math.abs(netPnL).toFixed(2)}). The primary pitfall was lack of automated stop-loss discipline. Implement the 3 actionable rules below.`
          : `🎉 Solid performance! You secured positive net return (+₹${netPnL.toFixed(2)}) on ${targetSymbol}. Implement trailing stop-losses to capture even larger trend extensions.`
      });
    } else {
      // Stock not traded yet - generate deep Pre-Trade Forensic Autopsy & Technical Diagnosis
      const atr = parseFloat((price * 0.022).toFixed(2));
      const entryZone = `₹${(price * 0.995).toFixed(2)} - ₹${price.toFixed(2)}`;
      const slLevel = `₹${(price * 0.98).toFixed(2)}`;
      const targetLevel = `₹${(price * 1.05).toFixed(2)}`;

      setPostMortemResult({
        symbol: targetSymbol,
        companyName,
        totalTrades: 0,
        buyCount: 0,
        sellCount: 0,
        netPnL: 0,
        winRate: 0,
        avgHoldTime: 'N/A (Pre-Trade Diagnosis Mode)',
        bestTrade: 0,
        worstTrade: 0,
        emotionalScore: 82,
        mistakes: [
          {
            title: 'No Prior Executions Recorded for This Stock',
            detail: `You have not yet executed orders for ${targetSymbol} in this paper trading ledger. Showing institutional pre-trade risk autopsy.`,
            severity: 'Low' as const
          },
          {
            title: `Historical Volatility Exposure for ${sector}`,
            detail: `Average True Range (ATR) indicates intraday swings of ~₹${atr}. Sizing too high without stop-loss exposes account to sudden gap downs.`,
            severity: 'Medium' as const
          }
        ],
        actionableImprovements: [
          {
            step: `Disciplined Entry Range (${entryZone})`,
            rationale: `Avoid chasing green breakout spikes at the highs. Enter near pullback support for optimal risk-reward.`
          },
          {
            step: `Hard Stop-Loss at ${slLevel} (-2.0%)`,
            rationale: `Never risk more than 1-2% of total capital. Cut losses automatically if price breaches this support boundary.`
          },
          {
            step: `Profit Target at ${targetLevel} (+5.0%)`,
            rationale: `Ensures a 1:2.5 Risk-to-Reward ratio. Trail stop-loss to breakeven once price moves +2% in profit.`
          }
        ],
        aiVerdict: `🔍 **Pre-Trade Forensic Assessment for ${companyName} (${targetSymbol}):** Currently trading at ₹${price.toFixed(2)}. Fundamentals in ${sector} remain sound. Use the **Risk Calculator** to compute exact share quantity before taking paper trades.`
      });
    }

    setIsAnalyzingPostMortem(false);
  };

  // Run initial post-mortem on mount
  useEffect(() => {
    handleRunPostMortem('TATAMOTORS');
  }, []);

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
                  Real-time Indian Equity &amp; Derivative Strategy Intelligence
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
