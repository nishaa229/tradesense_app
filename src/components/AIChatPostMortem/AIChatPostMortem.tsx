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
import { apiAiChat, apiRunPostMortem } from '../../services/aiApi';

const renderInlineMarkdown = (text: string, keyPrefix: string): React.ReactNode[] => {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+\`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${partIdx++}`}
          className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx++}`} className="font-bold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${partIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
};

const renderChatMarkdown = (raw: string): React.ReactNode => {
  const segments = raw.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 break-words">
      {segments.map((seg, sIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre
              key={`code-${sIdx}`}
              className="p-3 rounded-xl bg-black/85 text-emerald-200 font-mono text-[11px] overflow-x-auto leading-relaxed"
            >
              <code>{inner}</code>
            </pre>
          );
        }

        const lines = seg.split('\n');
        return (
          <div key={`txt-${sIdx}`} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={`sp-${lIdx}`} className="h-1" />;
              }

              const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
              if (headingMatch) {
                return (
                  <div key={`hd-${lIdx}`} className="font-bold text-sm pt-1">
                    {renderInlineMarkdown(headingMatch[2], `${sIdx}-${lIdx}`)}
                  </div>
                );
              }

              const bulletMatch = trimmed.match(/^(?:•|-|\*)\s+(.*)$/);
              if (bulletMatch) {
                return (
                  <div key={`bl-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-current opacity-65 shrink-0" />
                    <span className="flex-1">{renderInlineMarkdown(bulletMatch[1], `${sIdx}-${lIdx}`)}</span>
                  </div>
                );
              }

              const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={`ol-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="font-mono font-bold text-xs opacity-80 shrink-0">{numMatch[1]}</span>
                    <span className="flex-1">{renderInlineMarkdown(numMatch[2], `${sIdx}-${lIdx}`)}</span>
                  </div>
                );
              }

              return (
                <p key={`p-${lIdx}`} className="leading-relaxed">
                  {renderInlineMarkdown(line, `${sIdx}-${lIdx}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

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

  const handleSendQuestion = async (questionText?: string) => {
    const textToSend = questionText || inputQuestion;
    if (!textToSend.trim()) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputQuestion('');
    setIsAiTyping(true);

    try {
      const res = await apiAiChat({
        query: textToSend,
        history: messages,
        selectedStock,
        userPortfolio: {
          cashBalance: availableCash,
          totalEquity,
        },
        positions,
        orders,
        sentinel: {
          disciplineScore,
          recentTradeCount15m,
          threatLevel,
          coolDownActive,
        },
        indices,
        isRealMarketHours,
      });

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: res.reply || 'No response received from AI backend.',
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: err instanceof Error ? err.message : 'AI API error: check GEMINI_API_KEY or server logs.',
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsAiTyping(false);
    }
  };

  // --- Dynamic Trade Post-Mortem Generator (Backend API) ---
  const handleRunPostMortem = async (querySymbol?: string, onlineItem?: YahooSearchResultItem) => {
    const targetSymbol = (querySymbol || companyQuery).trim().toUpperCase();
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

    const openPos = positions.find(p => p.symbol.toUpperCase() === targetSymbol) || null;

    try {
      const result = await apiRunPostMortem({
        symbol: targetSymbol,
        stock: stockMeta,
        orders,
        openPosition: openPos,
        portfolio: {
          cashBalance: portfolio.cashBalance,
          totalCurrentValue: portfolio.totalCurrentValue,
        },
        sentinel: {
          disciplineScore,
          threatLevel,
        },
      });
      setPostMortemResult(result);
    } catch (err) {
      console.error('Post-mortem API error:', err);
    } finally {
      setIsAnalyzingPostMortem(false);
    }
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
                    text: 'Chat cleared. Ask me anything on any topic in any language!',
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
                  {msg.sender === 'ai' ? renderChatMarkdown(msg.text) : <div className="whitespace-pre-wrap">{msg.text}</div>}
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
                placeholder="Ask anything in any language (English, Hinglish, हिंदी, ગુજરાતી)..."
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
