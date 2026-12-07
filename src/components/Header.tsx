import React from 'react';
import { useTrading } from '../context/TradingContext';
import { useMarketData } from '../context/MarketDataContext';
import { useSentinel } from '../context/SentinelContext';
import { useAuth } from '../context/AuthContext';
import { TrendingUp, Shield, RefreshCw, BarChart2, FileText, Stethoscope, Calculator, Sparkles, User, LogOut, LogIn } from 'lucide-react';

export type MainTab = 'TRADING' | 'ANNUAL_REPORT' | 'SENTINEL' | 'AI_CHAT_POSTMORTEM' | 'RISK_CALC';

interface HeaderProps {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  const { portfolio, resetBalance } = useTrading();
  const { indices, isRealMarketHours, marketStatus } = useMarketData();
  const { threatLevel, recentTradeCount15m } = useSentinel();
  const { user, openAuthModal, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
      {/* 1. Live Index Ticker Bar */}
      <div className="bg-slate-900/60 border-b border-slate-800/80 px-4 py-1 text-[11px] font-mono flex items-center justify-between overflow-x-auto scrollbar-none gap-4">
        <div className="flex items-center gap-5 shrink-0">
          <span className={`flex items-center gap-1.5 font-sans font-semibold ${isRealMarketHours ? 'text-emerald-400' : 'text-rose-400'}`}>
            <span className={`w-2 h-2 rounded-full ${isRealMarketHours ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
            {isRealMarketHours ? 'INDIAN MARKETS LIVE' : (marketStatus?.holidayName ? `MARKET CLOSED (${marketStatus.holidayName.toUpperCase()})` : 'MARKET CLOSED')}
          </span>
          {indices.map(idx => (
            <div key={idx.symbol} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-slate-300 font-bold">{idx.symbol}</span>
              <span className="text-white font-mono">{idx.price.toFixed(2)}</span>
              <span className={`text-[10px] font-semibold ${idx.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {idx.change >= 0 ? '+' : ''}{idx.change.toFixed(1)} ({idx.change >= 0 ? '+' : ''}{idx.changePercent.toFixed(2)}%)
              </span>
            </div>
          ))}
        </div>

        {/* Sentinel Live Status Indicator */}
        <div className="shrink-0 hidden md:flex items-center gap-2">
          <span className="text-[10px] text-slate-400">Sentinel Watchdog:</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 ${
              threatLevel === 'DANGER'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                : threatLevel === 'ELEVATED'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${threatLevel === 'DANGER' ? 'bg-rose-500' : threatLevel === 'ELEVATED' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
            {threatLevel === 'DANGER' ? 'OVERTRADING ALERT!' : `${recentTradeCount15m} trades / 15m`}
          </span>
        </div>
      </div>

      {/* 2. Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 p-0.5 shadow-lg shadow-emerald-500/20 flex items-center justify-center">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-base md:text-lg tracking-tight text-white font-sans">TradeSense</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-mono font-bold border border-emerald-500/30">
                PRO
              </span>
            </div>
            <div className="text-[10px] text-slate-400 hidden sm:block">
              AI Paper Trading & Psychology Watchdog
            </div>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav className="hidden lg:flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-800 text-xs font-bold">
          <button
            onClick={() => setActiveTab('TRADING')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              activeTab === 'TRADING' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            Trading Terminal
          </button>
          <button
            onClick={() => setActiveTab('ANNUAL_REPORT')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              activeTab === 'ANNUAL_REPORT' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Annual Report AI
          </button>
          <button
            onClick={() => setActiveTab('SENTINEL')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              activeTab === 'SENTINEL' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            Overtrading Sentinel
          </button>
          <button
            onClick={() => setActiveTab('AI_CHAT_POSTMORTEM')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              activeTab === 'AI_CHAT_POSTMORTEM' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            AI Chat & Post-Mortem
          </button>
          <button
            onClick={() => setActiveTab('RISK_CALC')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              activeTab === 'RISK_CALC' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            Risk Calculator
          </button>
        </nav>

        {/* Virtual Capital Badge, Quick Reset & User Auth */}
        <div className="flex items-center gap-2">
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 flex items-center gap-2.5">
            <div>
              <div className="text-[9px] text-slate-400 font-sans uppercase">Virtual Balance</div>
              <div className="text-xs md:text-sm font-bold font-mono text-emerald-400">
                ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
            </div>

            <button
              onClick={resetBalance}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700/60"
              title="Reset balance to ₹1,00,000 (Trade history will NOT be cleared!)"
            >
              <RefreshCw className="w-3 h-3 text-cyan-400" />
            </button>
          </div>

          {/* User Auth Profile / Login Button */}
          {user ? (
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-cyan-600 to-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-white leading-tight truncate max-w-[80px]">{user.name}</div>
                <div className="text-[9px] text-slate-400">{user.isGuest ? 'Guest' : 'Pro'}</div>
              </div>
              <button
                onClick={logout}
                className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition ml-1"
                title="Logout / Switch Account"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={openAuthModal}
              className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 shadow transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">લૉગિન</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
