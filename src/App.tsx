import React, { useState, useEffect, useRef } from 'react';
import { MainTab, TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { LockScreen } from './components/Auth/LockScreen';
import { AuthModal } from './components/Auth/AuthModal';
import { CoolDownModal } from './components/OvertradingGuardian/CoolDownModal';
import {
  BarChart2,
  Search,
  FileText,
  Briefcase,
  TrendingUp,
  TrendingDown,
  Shield,
  Activity,
} from 'lucide-react';

import { useTrading } from './context/TradingContext';
import { useMarketData } from './context/MarketDataContext';
import { useSentinel } from './context/SentinelContext';
import { useAuth } from './context/AuthContext';

// Page components
import { HoldingsTable } from './components/Portfolio/HoldingsTable';
import { OrderHistoryTable } from './components/Portfolio/OrderHistoryTable';
import { StockSelector } from './components/TradingTerminal/StockSelector';
import { LiveChart } from './components/TradingTerminal/LiveChart';
import { OrderPanel } from './components/TradingTerminal/OrderPanel';
import { DepthOrderBook } from './components/TradingTerminal/DepthOrderBook';
import { CompanyForensicCard } from './components/TradingTerminal/CompanyForensicCard';
import { MobileStockOverview } from './components/TradingTerminal/MobileStockOverview';
import { ReportAnalyzer } from './components/AnnualReportAnalyzer/ReportAnalyzer';
import { SentinelDashboard } from './components/OvertradingGuardian/SentinelDashboard';
import { AIChatPostMortem } from './components/AIChatPostMortem/AIChatPostMortem';
import { RiskCalculator } from './components/RiskCalculator/RiskCalculator';
import { UserProfileView } from './components/Profile/UserProfileView';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>('TRADING');
  const [portfolioSubTab, setPortfolioSubTab] = useState<'FORENSIC' | 'HOLDINGS' | 'HISTORY'>('FORENSIC');
  const [mobileTerminalTab, setMobileTerminalTab] = useState<'TRADE' | 'WATCHLIST' | 'FORENSIC' | 'PORTFOLIO'>('TRADE');
  // Collapsed by default on desktop so the spacious Swiss floating header & bento layout mirrors VIDEO 1 cleanly
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(true);

  const { stocks, selectedStock, selectStock, tickCounter, isRealMarketHours } = useMarketData();
  const { updateLivePrices, setTradeCallback, positions, portfolio } = useTrading();
  const { registerTrade, disciplineScore, recentTradeCount15m, threatLevel } = useSentinel();
  const { isLocked, isAuthModalOpen, user } = useAuth();

  const orderSectionRef = useRef<HTMLDivElement | null>(null);

  const companionStock =
    stocks.find(
      s => s.symbol.toUpperCase() === (selectedStock.symbol.toUpperCase() === 'TATAMOTORS' ? 'RELIANCE' : 'TATAMOTORS')
    ) ||
    stocks.find(s => s.symbol.toUpperCase() !== selectedStock.symbol.toUpperCase()) ||
    stocks[0];

  // Sync live market ticks → portfolio unrealized P&L
  useEffect(() => {
    const priceMap: Record<string, number> = {};
    stocks.forEach(s => {
      priceMap[s.symbol] = s.currentPrice;
    });
    updateLivePrices(priceMap);
  }, [stocks, tickCounter]);

  // Connect order execution → overtrading sentinel
  useEffect(() => {
    setTradeCallback(order => {
      registerTrade(order);
    });
  }, [setTradeCallback, registerTrade]);

  const sidebarWidth = sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-60';

  const totalPortfolioValue = portfolio.cashBalance + portfolio.totalCurrentValue;
  const totalReturnPercent =
    portfolio.initialBalance > 0
      ? ((totalPortfolioValue - portfolio.initialBalance) / portfolio.initialBalance) * 100
      : 0;
  const netPnL = portfolio.totalUnrealizedPnL + portfolio.totalRealizedPnL;
  const isStockUp = selectedStock.change >= 0;

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="relative min-h-screen bg-[var(--ts-bg-canvas)] text-[var(--ts-text-primary)] font-sans overflow-x-hidden transition-colors duration-200">
      {/* Lock Screen & Modals */}
      {isLocked && <LockScreen />}
      {isAuthModalOpen && <AuthModal />}
      <CoolDownModal />

      {/* Left Sidebar — desktop only */}
      <div className="hidden lg:block">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isCollapsed={sidebarCollapsed}
          setIsCollapsed={setSidebarCollapsed}
        />
      </div>

      {/* Main content area */}
      <div className={`flex flex-col min-h-screen transition-all duration-300 ${sidebarWidth}`}>
        <TopBar
          activeTab={activeTab}
          onNavigateTab={setActiveTab}
          onQuickSearch={() => setMobileTerminalTab('WATCHLIST')}
          onQuickTrade={() => {
            setMobileTerminalTab('TRADE');
            setTimeout(() => orderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
          }}
        />

        {/* Page Content */}
        <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-3 sm:py-4 pb-24 lg:pb-8 space-y-4">
          {/* ── TRADING TERMINAL ── */}
          {activeTab === 'TRADING' && (
            <div className="space-y-4 ts-enter">
              {/* Desktop Swiss Studio Header + 4-Card KPI Row (VIDEO 1 Pattern) */}
              <div className="hidden lg:block space-y-4">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h1 className="text-2xl xl:text-3xl font-extrabold tracking-tight text-[var(--ts-text-primary)]">
                      Trading Studio
                    </h1>
                    <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5">
                      {todayFormatted} • {user ? `Welcome back, ${user.name}` : 'Paper Trading Workspace'} •{' '}
                      {positions.length} active {positions.length === 1 ? 'position' : 'positions'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="ts-card rounded-full px-3.5 py-1.5 flex items-center gap-2 text-xs">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                      />
                      <span className="font-semibold text-[var(--ts-text-primary)]">
                        {isRealMarketHours ? 'NSE / BSE Live' : 'Market Closed'}
                      </span>
                      <span className="text-[var(--ts-text-secondary)] font-mono">
                        • {stocks.length} Equities
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4-Card KPI Strip matching VIDEO 1 (Card 1 Obsidian Hero + 3 Light/Graphite Cards) */}
                <div className="grid grid-cols-4 gap-3.5">
                  {/* Card 1: Pitch Obsidian Hero Card (Matches "Booked this week" in VIDEO 1) */}
                  <div className="ts-hero-card rounded-[20px] p-4 flex flex-col justify-between min-h-[116px]">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ts-text-on-hero-muted)]">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Activity className="w-3.5 h-3.5" />
                        Net Portfolio Value
                      </span>
                      <span
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: totalReturnPercent >= 0 ? 'rgba(74, 222, 128, 0.16)' : 'rgba(248, 113, 113, 0.18)',
                          color: totalReturnPercent >= 0 ? '#4ADE80' : '#F87171',
                        }}
                      >
                        {totalReturnPercent >= 0 ? '+' : ''}{totalReturnPercent.toFixed(2)}%
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-2 pt-2">
                      <div>
                        <div className="text-2xl font-bold font-mono tracking-tight text-white">
                          ₹{totalPortfolioValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                        <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] mt-1 font-mono">
                          Cash: ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                      {/* Crisp Minimal Sparkline SVG matching VIDEO 1 */}
                      <svg width="64" height="26" viewBox="0 0 64 26" className="opacity-85 shrink-0">
                        <path
                          d="M2 20 L12 16 L22 22 L34 10 L46 14 L54 4 L62 8"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Card 2: Selected Instrument Price */}
                  <div className="ts-card ts-card-hover rounded-[20px] p-4 flex flex-col justify-between min-h-[116px]">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ts-text-secondary)]">
                      <span className="font-medium truncate">{selectedStock.symbol} • {selectedStock.exchange}</span>
                      {isStockUp ? (
                        <TrendingUp className="w-3.5 h-3.5" style={{ color: 'var(--ts-profit)' }} />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" style={{ color: 'var(--ts-loss)' }} />
                      )}
                    </div>
                    <div className="text-2xl font-bold font-mono tracking-tight text-[var(--ts-text-primary)]">
                      ₹{selectedStock.currentPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: isStockUp ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
                          color: isStockUp ? 'var(--ts-profit)' : 'var(--ts-loss)',
                        }}
                      >
                        {isStockUp ? '+' : ''}{selectedStock.change.toFixed(2)} ({isStockUp ? '+' : ''}{selectedStock.changePercent.toFixed(2)}%)
                      </span>
                    </div>
                  </div>

                  {/* Card 3: Net P&L & Holdings */}
                  <div className="ts-card ts-card-hover rounded-[20px] p-4 flex flex-col justify-between min-h-[116px]">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ts-text-secondary)]">
                      <span className="font-medium">Total Net P&L</span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)] font-semibold">
                        {positions.length} open
                      </span>
                    </div>
                    <div
                      className="text-2xl font-bold font-mono tracking-tight"
                      style={{ color: netPnL >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                    >
                      {netPnL >= 0 ? '+' : ''}₹{netPnL.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-[11px] text-[var(--ts-text-secondary)] font-mono flex justify-between">
                      <span>Booked: ₹{portfolio.totalRealizedPnL.toFixed(0)}</span>
                      <span>Trades: {portfolio.totalTradesCount}</span>
                    </div>
                  </div>

                  {/* Card 4: Overtrading Sentinel Discipline */}
                  <div className="ts-card ts-card-hover rounded-[20px] p-4 flex flex-col justify-between min-h-[116px]">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ts-text-secondary)]">
                      <span className="font-medium">Discipline Score</span>
                      <Shield className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
                    </div>
                    <div className="text-2xl font-bold font-mono tracking-tight text-[var(--ts-text-primary)]">
                      {disciplineScore} <span className="text-xs font-normal text-[var(--ts-text-secondary)]">/ 100</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--ts-text-secondary)] font-mono">
                      <span>{recentTradeCount15m} trades / 15m</span>
                      <span
                        className="font-bold px-2 py-0.5 rounded-full text-[10px]"
                        style={{
                          backgroundColor: threatLevel === 'DANGER' ? 'var(--ts-loss-bg)' : 'var(--ts-profit-bg)',
                          color: threatLevel === 'DANGER' ? 'var(--ts-loss)' : 'var(--ts-profit)',
                        }}
                      >
                        {threatLevel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ═══════════ MOBILE NATIVE APP VIEW (lg:hidden) ═══════════ */}
              <div className="lg:hidden space-y-3">
                <div className="ts-nav-dock p-1 rounded-full grid grid-cols-4 gap-1 text-center font-semibold text-xs">
                  <button
                    onClick={() => setMobileTerminalTab('TRADE')}
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
                      mobileTerminalTab === 'TRADE'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)]'
                    }`}
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Trade</span>
                  </button>

                  <button
                    onClick={() => setMobileTerminalTab('WATCHLIST')}
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
                      mobileTerminalTab === 'WATCHLIST'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)]'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Watchlist</span>
                  </button>

                  <button
                    onClick={() => setMobileTerminalTab('FORENSIC')}
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
                      mobileTerminalTab === 'FORENSIC'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Audit</span>
                  </button>

                  <button
                    onClick={() => setMobileTerminalTab('PORTFOLIO')}
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
                      mobileTerminalTab === 'PORTFOLIO'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)]'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Holdings</span>
                  </button>
                </div>

                {mobileTerminalTab === 'TRADE' && (
                  <div className="ts-enter">
                    <MobileStockOverview
                      stock={selectedStock}
                      companionStock={companionStock}
                      onSelectStock={selectStock}
                      onOpenSearch={() => setMobileTerminalTab('WATCHLIST')}
                    />
                  </div>
                )}

                {mobileTerminalTab === 'WATCHLIST' && (
                  <div className="ts-enter">
                    <StockSelector
                      stocks={stocks}
                      selectedStock={selectedStock}
                      onSelectStock={sym => {
                        selectStock(sym);
                        setMobileTerminalTab('TRADE');
                      }}
                    />
                  </div>
                )}

                {mobileTerminalTab === 'FORENSIC' && (
                  <div className="ts-enter">
                    <CompanyForensicCard stock={selectedStock} />
                  </div>
                )}

                {mobileTerminalTab === 'PORTFOLIO' && (
                  <div className="space-y-3 ts-enter">
                    <div className="ts-nav-dock p-1 rounded-full flex gap-1">
                      <button
                        onClick={() => setPortfolioSubTab('HOLDINGS')}
                        className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition text-center ${
                          portfolioSubTab === 'HOLDINGS'
                            ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                            : 'text-[var(--ts-text-secondary)]'
                        }`}
                      >
                        Active Holdings ({positions.length})
                      </button>
                      <button
                        onClick={() => setPortfolioSubTab('HISTORY')}
                        className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition text-center ${
                          portfolioSubTab === 'HISTORY'
                            ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                            : 'text-[var(--ts-text-secondary)]'
                        }`}
                      >
                        Trade Book / Ledger
                      </button>
                    </div>
                    {portfolioSubTab === 'HOLDINGS' ? <HoldingsTable /> : <OrderHistoryTable />}
                  </div>
                )}
              </div>

              {/* ═══════════ DESKTOP INSTITUTIONAL 3-COLUMN VIEW (hidden lg:block) ═══════════ */}
              <div className="hidden lg:block space-y-4">
                <div className="grid grid-cols-12 gap-3.5">
                  {/* Left: Watchlist */}
                  <div className="col-span-3 h-[600px]">
                    <StockSelector
                      stocks={stocks}
                      selectedStock={selectedStock}
                      onSelectStock={selectStock}
                    />
                  </div>

                  {/* Center: Live Chart */}
                  <div className="col-span-6 h-[600px]">
                    <LiveChart stock={selectedStock} />
                  </div>

                  {/* Right: Order Panel (Obsidian Hero) + Depth Book */}
                  <div ref={orderSectionRef} className="col-span-3 space-y-3.5">
                    <OrderPanel stock={selectedStock} />
                    <DepthOrderBook stock={selectedStock} />
                  </div>
                </div>

                {/* Desktop Subtabs */}
                <div className="space-y-3 pt-1">
                  <div className="ts-nav-dock p-1 rounded-full w-fit flex gap-1">
                    <button
                      onClick={() => setPortfolioSubTab('FORENSIC')}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                        portfolioSubTab === 'FORENSIC'
                          ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                          : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                      }`}
                    >
                      Company Audit ({selectedStock.symbol})
                    </button>
                    <button
                      onClick={() => setPortfolioSubTab('HOLDINGS')}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                        portfolioSubTab === 'HOLDINGS'
                          ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                          : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                      }`}
                    >
                      Active Holdings ({positions.length})
                    </button>
                    <button
                      onClick={() => setPortfolioSubTab('HISTORY')}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                        portfolioSubTab === 'HISTORY'
                          ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                          : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                      }`}
                    >
                      Trade Book / Ledger
                    </button>
                  </div>

                  {portfolioSubTab === 'FORENSIC' && <CompanyForensicCard stock={selectedStock} />}
                  {portfolioSubTab === 'HOLDINGS' && <HoldingsTable />}
                  {portfolioSubTab === 'HISTORY' && <OrderHistoryTable />}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ANNUAL_REPORT' && (
            <div className="ts-enter">
              <ReportAnalyzer />
            </div>
          )}

          {activeTab === 'SENTINEL' && (
            <div className="ts-enter">
              <SentinelDashboard />
            </div>
          )}

          {activeTab === 'AI_CHAT_POSTMORTEM' && (
            <div className="ts-enter">
              <AIChatPostMortem />
            </div>
          )}

          {activeTab === 'RISK_CALC' && (
            <div className="ts-enter">
              <RiskCalculator />
            </div>
          )}

          {activeTab === 'PROFILE' && (
            <div className="ts-enter">
              <UserProfileView />
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
};
