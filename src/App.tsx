import React, { useState, useEffect, useRef } from 'react';
import { MainTab, TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { LockScreen } from './components/Auth/LockScreen';
import { AuthModal } from './components/Auth/AuthModal';
import { CoolDownModal } from './components/OvertradingGuardian/CoolDownModal';
import { SplashScreen } from './components/SplashScreen';
import {
  BarChart2,
  Search,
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
import { PortfolioOverview } from './components/Portfolio/PortfolioOverview';
import { HoldingsTable } from './components/Portfolio/HoldingsTable';
import { OrderHistoryTable } from './components/Portfolio/OrderHistoryTable';
import { StockSelector } from './components/TradingTerminal/StockSelector';
import { LiveChart } from './components/TradingTerminal/LiveChart';
import { OrderPanel } from './components/TradingTerminal/OrderPanel';
import { DepthOrderBook } from './components/TradingTerminal/DepthOrderBook';
import { MobileStockOverview } from './components/TradingTerminal/MobileStockOverview';
import { ReportAnalyzer } from './components/AnnualReportAnalyzer/ReportAnalyzer';
import { AIChatPostMortem } from './components/AIChatPostMortem/AIChatPostMortem';
import { RiskCalculator } from './components/RiskCalculator/RiskCalculator';
import { UserProfileView } from './components/Profile/UserProfileView';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>('TRADING');
  const [historySubTab, setHistorySubTab] = useState<'ALL' | 'HOLDINGS' | 'LEDGER'>('ALL');
  const [mobileHistoryTab, setMobileHistoryTab] = useState<'HOLDINGS' | 'LEDGER'>('HOLDINGS');
  const [mobileTerminalTab, setMobileTerminalTab] = useState<'TRADE' | 'WATCHLIST' | 'DEPTH'>('TRADE');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);

  const { stocks, selectedStock, selectStock, tickCounter, isRealMarketHours } = useMarketData();
  const { updateLivePrices, setTradeCallback, positions, orders, portfolio } = useTrading();
  const { registerTrade, disciplineScore, recentTradeCount15m, threatLevel } = useSentinel();
  const { isLocked, isAuthModalOpen, user } = useAuth();

  const orderSectionRef = useRef<HTMLDivElement | null>(null);

  // Reset navigation & transient views whenever active account changes (new registration / login / logout)
  useEffect(() => {
    setActiveTab('TRADING');
    setHistorySubTab('ALL');
    setMobileHistoryTab('HOLDINGS');
    setMobileTerminalTab('TRADE');
  }, [user?.id]);

  // Sync live market ticks → portfolio unrealized P&L
  useEffect(() => {
    const priceMap: Record<string, number> = {};
    stocks.forEach(s => {
      priceMap[s.symbol] = s.currentPrice;
    });
    updateLivePrices(priceMap);
  }, [stocks, tickCounter]);

  // Connect order execution → background overtrading sentinel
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
      <SplashScreen />
      {/* Persistent opaque auth backdrop prevents any flash when switching between Unlock, Sign In, and Create Account */}
      {(isLocked || isAuthModalOpen) && (
        <div className="fixed inset-0 bg-[var(--ts-bg-canvas)] z-50 flex items-center justify-center p-4 overflow-y-auto">
          {isLocked && user ? <LockScreen /> : <AuthModal />}
        </div>
      )}
      <CoolDownModal />

      {/* Per-account keyed workspace ensures zero UI state leakage across signups/switches */}
      <div key={user?.id || 'unauthenticated'}>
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
            onNavigateTab={setActiveTab}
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
              {/* Desktop Swiss Studio Header + 4-Card KPI Row */}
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
                    <button
                      onClick={() => setActiveTab('HISTORY')}
                      className="ts-card rounded-full px-3.5 py-1.5 flex items-center gap-2 text-xs hover:border-[var(--ts-border-strong)] transition"
                    >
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
                    </button>
                  </div>
                </div>

                {/* 4-Card KPI Strip */}
                <div className="grid grid-cols-4 gap-3.5">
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

                  <button
                    onClick={() => setActiveTab('HISTORY')}
                    className="ts-card ts-card-hover rounded-[20px] p-4 flex flex-col justify-between min-h-[116px] text-left"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--ts-text-secondary)] w-full">
                      <span className="font-medium">Total Net P&amp;L</span>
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
                    <div className="text-[11px] text-[var(--ts-text-secondary)] font-mono flex justify-between w-full">
                      <span>Booked: ₹{portfolio.totalRealizedPnL.toFixed(0)}</span>
                      <span>View History →</span>
                    </div>
                  </button>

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
                <div className="ts-nav-dock p-1 rounded-full grid grid-cols-3 gap-1 text-center font-semibold text-xs">
                  <button
                    onClick={() => setMobileTerminalTab('TRADE')}
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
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
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
                      mobileTerminalTab === 'WATCHLIST'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)]'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Watchlist</span>
                  </button>

                  <button
                    onClick={() => setMobileTerminalTab('DEPTH')}
                    className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
                      mobileTerminalTab === 'DEPTH'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)]'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Market Depth</span>
                  </button>
                </div>

                {mobileTerminalTab === 'TRADE' && (
                  <div className="ts-enter">
                    <MobileStockOverview
                      stock={selectedStock}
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

                {mobileTerminalTab === 'DEPTH' && (
                  <div className="ts-enter">
                    <DepthOrderBook stock={selectedStock} />
                  </div>
                )}
              </div>

              {/* ═══════════ DESKTOP INSTITUTIONAL 3-COLUMN VIEW (hidden lg:block) ═══════════ */}
              <div className="hidden lg:block">
                <div className="grid grid-cols-12 gap-3.5">
                  <div className="col-span-3 h-[600px]">
                    <StockSelector
                      stocks={stocks}
                      selectedStock={selectedStock}
                      onSelectStock={selectStock}
                    />
                  </div>

                  <div className="col-span-6 h-[600px]">
                    <LiveChart stock={selectedStock} />
                  </div>

                  <div ref={orderSectionRef} className="col-span-3 space-y-3.5">
                    <OrderPanel stock={selectedStock} />
                    <DepthOrderBook stock={selectedStock} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── HISTORY TAB (Active Holdings + Trade Book / Ledger) ── */}
          {activeTab === 'HISTORY' && (
            <div className="space-y-4 ts-enter">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
                    Portfolio &amp; History
                  </h1>
                  <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5">
                    Manage Active Holdings ({positions.length}) and inspect your complete Trade Book / Ledger ({orders.length} orders).
                  </p>
                </div>

                {/* Desktop History Sub-Tabs (includes All) */}
                <div className="hidden lg:flex ts-nav-dock p-1 rounded-full gap-1 w-fit">
                  <button
                    onClick={() => setHistorySubTab('ALL')}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                      historySubTab === 'ALL'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setHistorySubTab('HOLDINGS')}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                      historySubTab === 'HOLDINGS'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                    }`}
                  >
                    Active Holdings ({positions.length})
                  </button>
                  <button
                    onClick={() => setHistorySubTab('LEDGER')}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                      historySubTab === 'LEDGER'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                    }`}
                  >
                    Trade Book / Ledger
                  </button>
                </div>

                {/* Mobile History Sub-Tabs (Active Holdings & Trade Book only, no All) */}
                <div className="lg:hidden ts-nav-dock p-1 rounded-full grid grid-cols-2 gap-1 w-full">
                  <button
                    onClick={() => setMobileHistoryTab('HOLDINGS')}
                    className={`px-3 py-2 rounded-full text-xs font-semibold transition ${
                      mobileHistoryTab === 'HOLDINGS'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                    }`}
                  >
                    Active Holdings ({positions.length})
                  </button>
                  <button
                    onClick={() => setMobileHistoryTab('LEDGER')}
                    className={`px-3 py-2 rounded-full text-xs font-semibold transition ${
                      mobileHistoryTab === 'LEDGER'
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                        : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                    }`}
                  >
                    Trade Book ({orders.length})
                  </button>
                </div>
              </div>

              <PortfolioOverview />

              <div className="hidden lg:block space-y-4">
                {(historySubTab === 'ALL' || historySubTab === 'HOLDINGS') && <HoldingsTable />}
                {(historySubTab === 'ALL' || historySubTab === 'LEDGER') && <OrderHistoryTable />}
              </div>

              <div className="lg:hidden space-y-4">
                {mobileHistoryTab === 'HOLDINGS' ? <HoldingsTable /> : <OrderHistoryTable />}
              </div>
            </div>
          )}

          {activeTab === 'ANNUAL_REPORT' && (
            <div className="ts-enter">
              <ReportAnalyzer />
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

        {/* Mobile Bottom Navigation — hidden on Auth / Lock Screen */}
        {!isLocked && !isAuthModalOpen && user && (
          <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
        )}
      </div>
    </div>
  );
};
