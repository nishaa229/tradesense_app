import React, { useState, useRef, useEffect } from 'react';
import { useMarketData } from '../context/MarketDataContext';
import { useSentinel } from '../context/SentinelContext';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  RefreshCw,
  Lock,
  User,
  LogOut,
  Bell,
  Search,
  Sun,
  Moon,
  Plus,
  BarChart2,
  FileText,
  Shield,
  Stethoscope,
  Calculator,
  Briefcase,
  TrendingUp,
} from 'lucide-react';

export type MainTab = 'TRADING' | 'ANNUAL_REPORT' | 'SENTINEL' | 'AI_CHAT_POSTMORTEM' | 'RISK_CALC' | 'PROFILE';

interface TopBarProps {
  activeTab: MainTab;
  onNavigateTab: (tab: MainTab) => void;
  onQuickSearch?: () => void;
  onQuickTrade?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onNavigateTab,
  onQuickSearch,
  onQuickTrade,
}) => {
  const { indices, isRealMarketHours, marketStatusText, marketStatus } = useMarketData();
  const { threatLevel, recentTradeCount15m, alertHistory } = useSentinel();
  const { portfolio, resetBalance } = useTrading();
  const { user, lockApp, logout, toggleNotifications } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navTabs: { id: MainTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'TRADING', label: 'Terminal', icon: BarChart2 },
    { id: 'ANNUAL_REPORT', label: 'Reports', icon: FileText },
    { id: 'SENTINEL', label: 'Sentinel', icon: Shield, count: recentTradeCount15m > 0 ? recentTradeCount15m : undefined },
    { id: 'AI_CHAT_POSTMORTEM', label: 'AI Studio', icon: Stethoscope },
    { id: 'RISK_CALC', label: 'Risk Calc', icon: Calculator },
    { id: 'PROFILE', label: 'Profile', icon: Briefcase },
  ];

  const initials = user?.name
    ? user.name
        .split(' ')
        .map(w => w[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'TS';

  const notifCount = alertHistory.length;

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5 pb-1.5 bg-[var(--ts-bg-canvas)]/90 backdrop-blur-md transition-colors duration-200">
      <div className="max-w-[1600px] mx-auto space-y-2">
        {/* Main Floating Swiss Header Row */}
        <div className="flex items-center justify-between gap-2.5">
          {/* Left: Brand Mark (shown on mobile & compact header) */}
          <button
            onClick={() => onNavigateTab('TRADING')}
            className="flex items-center gap-2.5 shrink-0 group text-left"
          >
            <div className="w-9 h-9 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
              <TrendingUp className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="leading-tight hidden sm:block lg:hidden xl:block">
              <div className="text-sm font-bold tracking-tight text-[var(--ts-text-primary)]">
                TradeSense
              </div>
              <div className="text-[10px] font-medium text-[var(--ts-text-secondary)]">
                NSE • BSE Pro
              </div>
            </div>
          </button>

          {/* Center: Floating Pill Navigation Dock (Desktop) */}
          <nav className="hidden lg:flex items-center ts-nav-dock rounded-full p-1 gap-0.5 overflow-x-auto scrollbar-none">
            {navTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onNavigateTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] font-semibold shadow-sm'
                      : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-current dark:bg-black/15'
                          : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Action Cluster: Search Pill, Theme Radial Toggle, Notification Bell, Avatar, + Quick Trade */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto lg:ml-0">
            {/* Search Pill */}
            <button
              onClick={() => {
                onNavigateTab('TRADING');
                onQuickSearch?.();
              }}
              className="hidden md:flex items-center gap-2 ts-nav-dock rounded-full px-3 py-1.5 text-xs text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)] transition"
              title="Search stocks"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Search...</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)]">
                ⌘K
              </kbd>
            </button>

            {/* Circular Light/Dark Theme Switch Button */}
            <button
              onClick={e => toggleTheme(e)}
              className="w-9 h-9 rounded-full ts-nav-dock flex items-center justify-center text-[var(--ts-text-primary)] hover:scale-105 active:scale-95 transition-transform"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Light or Dark Mode"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Circular Notification Bell */}
            <button
              onClick={() => onNavigateTab('SENTINEL')}
              className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${
                threatLevel === 'DANGER'
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
              }`}
              title={`Sentinel Watchdog (${recentTradeCount15m} trades / 15m)`}
            >
              <Bell className="w-4 h-4" />
              {(notifCount > 0 || recentTradeCount15m > 0) && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--ts-bg-surface)] text-[var(--ts-text-primary)] border border-[var(--ts-border-subtle)] text-[9px] font-mono font-bold flex items-center justify-center shadow-sm">
                  {notifCount || recentTradeCount15m}
                </span>
              )}
            </button>

            {/* Circular User Avatar Dropdown */}
            {user && (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="relative w-9 h-9 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] font-bold text-xs flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
                  title={user.name}
                >
                  {initials}
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[var(--ts-bg-canvas)] absolute bottom-0 right-0" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2.5 w-64 ts-card rounded-2xl p-3.5 z-50 ts-enter space-y-3 shadow-xl">
                    <div className="flex items-center gap-2.5 pb-2.5 border-b border-[var(--ts-border-subtle)]">
                      <div className="w-10 h-10 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center font-bold text-xs shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--ts-text-primary)] truncate">{user.name}</div>
                        <div className="text-[10px] text-[var(--ts-text-secondary)] truncate font-mono">{user.email}</div>
                        <span className="inline-block mt-0.5 text-[9px] px-2 py-0.2 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-mono font-semibold">
                          {user.isGuest ? 'Guest Demo' : 'Pro Trader'}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-xs font-mono space-y-1.5">
                      <div className="flex justify-between items-center text-[var(--ts-text-secondary)]">
                        <span>Virtual Cash:</span>
                        <span className="font-bold" style={{ color: 'var(--ts-profit)' }}>
                          ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[var(--ts-text-secondary)]">
                        <span>Invested:</span>
                        <span className="text-[var(--ts-text-primary)] font-semibold">
                          ₹{portfolio.totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div className="flex justify-between items-center pt-1.5 border-t border-[var(--ts-border-subtle)]">
                        <span className="text-[10px] text-[var(--ts-text-muted)] font-sans">Capital Reset</span>
                        <button
                          onClick={resetBalance}
                          className="px-2 py-0.5 rounded-full ts-btn-secondary text-[10px] font-sans font-semibold flex items-center gap-1"
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          Reset ₹1L
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          onNavigateTab('PROFILE');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-[var(--ts-text-primary)] hover:bg-[var(--ts-bg-surface-muted)] transition text-left"
                      >
                        <User className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
                        <span>Profile & Settings</span>
                      </button>

                      <button
                        onClick={() => toggleNotifications()}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[var(--ts-text-primary)] hover:bg-[var(--ts-bg-surface-muted)] transition"
                      >
                        <span className="flex items-center gap-2">
                          <Bell className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
                          <span>Alerts</span>
                        </span>
                        <span
                          className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold"
                          style={{
                            backgroundColor: user.notificationsEnabled !== false ? 'var(--ts-profit-bg)' : 'var(--ts-pill-bg)',
                            color: user.notificationsEnabled !== false ? 'var(--ts-profit)' : 'var(--ts-text-secondary)',
                          }}
                        >
                          {user.notificationsEnabled !== false ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          lockApp();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-[var(--ts-text-primary)] hover:bg-[var(--ts-bg-surface-muted)] transition text-left"
                      >
                        <Lock className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
                        <span>Lock Terminal</span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[var(--ts-border-subtle)]">
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition"
                        style={{
                          backgroundColor: 'var(--ts-loss-bg)',
                          color: 'var(--ts-loss)',
                        }}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* + Quick Trade CTA Button (Matches "+ New" in VIDEO 1) */}
            <button
              onClick={() => {
                onNavigateTab('TRADING');
                onQuickTrade?.();
              }}
              className="hidden sm:flex items-center gap-1.5 ts-btn-primary rounded-full px-3.5 py-2 text-xs font-bold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>New Trade</span>
            </button>
          </div>
        </div>

        {/* Compact Live Market Indices Ticker Strip (Clean Swiss Pills) */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold whitespace-nowrap px-2.5 py-1 rounded-full border shrink-0"
            style={{
              backgroundColor: isRealMarketHours ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
              color: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)',
              borderColor: isRealMarketHours ? 'var(--ts-profit-border)' : 'var(--ts-loss-border)',
            }}
            title={`${marketStatusText} • ${marketStatus?.nextSessionNotice || ''}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${isRealMarketHours ? 'animate-pulse' : ''}`}
              style={{ backgroundColor: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
            />
            <span className="font-mono">
              {isRealMarketHours
                ? 'NSE LIVE'
                : marketStatus?.holidayName
                ? `CLOSED (${marketStatus.holidayName.toUpperCase()})`
                : 'MARKET CLOSED'}
            </span>
          </span>

          {indices.map(idx => {
            const isPos = idx.change >= 0;
            return (
              <div
                key={idx.symbol}
                className="ts-nav-dock px-2.5 py-1 rounded-full flex items-center gap-2 whitespace-nowrap text-[11px] font-mono shrink-0"
              >
                <span className="text-[var(--ts-text-secondary)] font-semibold">{idx.symbol}</span>
                <span className="text-[var(--ts-text-primary)] font-bold">
                  ₹{idx.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <span
                  className="font-bold"
                  style={{ color: isPos ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                >
                  {isPos ? '+' : ''}{idx.changePercent.toFixed(2)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </header>
  );
};
