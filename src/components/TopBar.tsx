import React, { useState, useRef, useEffect } from 'react';
import { useMarketData } from '../context/MarketDataContext';
import { useSentinel } from '../context/SentinelContext';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { soundEffects } from '../utils/audioAlerts';
import {
  RefreshCw,
  Lock,
  Unlock,
  User,
  LogOut,
  Bell,
  Sun,
  Moon,
  Plus,
  Shield,
  TrendingUp,
  Volume2,
  VolumeX,
  AlertTriangle,
  Activity,
  CheckCheck,
  Trash2,
  Clock,
  Target,
  X,
} from 'lucide-react';

export type MainTab =
  | 'TRADING'
  | 'HISTORY'
  | 'ANNUAL_REPORT'
  | 'AI_CHAT_POSTMORTEM'
  | 'RISK_CALC'
  | 'PROFILE';

interface TopBarProps {
  onNavigateTab: (tab: MainTab) => void;
  onQuickTrade?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onNavigateTab,
  onQuickTrade,
}) => {
  const { indices, selectedStock, isRealMarketHours, marketStatusText, marketStatus } = useMarketData();
  const {
    threatLevel,
    recentTradeCount15m,
    disciplineScore,
    alertHistory,
    unreadAlertCount,
    coolDownActive,
    coolDownSecondsRemaining,
    startCoolDown,
    stopCoolDown,
    acknowledgeAllAlerts,
    clearAlertHistory,
    guardianEnabled,
    toggleGuardian,
    alertPrefs,
    priceTargets,
    addPriceTarget,
    removePriceTarget,
    flatByCloseStatus,
  } = useSentinel();
  const { portfolio, resetBalance } = useTrading();
  const { user, lockApp, logout, toggleNotifications } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(soundEffects.isEnabled());
  const [targetInput, setTargetInput] = useState<string>('');
  const [targetDir, setTargetDir] = useState<'ABOVE' | 'BELOW'>('ABOVE');

  const handleAddWatchTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(targetInput);
    if (!Number.isFinite(num) || num <= 0) return;
    addPriceTarget(selectedStock.symbol, num, targetDir);
    setTargetInput('');
  };

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const initials = user?.name
    ? user.name
        .split(' ')
        .map(w => w[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'TS';

  const badgeCount = unreadAlertCount > 0 ? unreadAlertCount : recentTradeCount15m;
  const cdMins = Math.floor(coolDownSecondsRemaining / 60);
  const cdSecs = coolDownSecondsRemaining % 60;
  const cdFormatted = `${String(cdMins).padStart(2, '0')}:${String(cdSecs).padStart(2, '0')}`;

  const handleToggleSound = () => {
    const updated = soundEffects.toggleSound();
    setSoundOn(updated);
  };

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5 pb-1.5 bg-[var(--ts-bg-canvas)]/90 backdrop-blur-md transition-colors duration-200">
      <div className="max-w-[1600px] mx-auto space-y-2">
        {/* Main Floating Swiss Header Row */}
        <div className="flex items-center justify-between gap-2.5">
          {/* Left: Prominent TradeSense Pro Brand Mark */}
          <button
            onClick={() => onNavigateTab('TRADING')}
            className="flex items-center gap-2.5 sm:gap-3 shrink-0 group text-left"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
              <TrendingUp className="w-4 h-4 sm:w-[18px] sm:h-[18px] stroke-[2.5]" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-xl font-extrabold tracking-tight text-[var(--ts-text-primary)]">
                  TradeSense
                </span>
                <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm">
                  Pro
                </span>
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-[var(--ts-text-secondary)]">
                AI Paper Trading &amp; Watchdog Terminal
              </div>
            </div>
          </button>

          {/* Right Action Cluster: Cool-Down Indicator, Theme Toggle, Notification Bell, Avatar, + New Trade */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {/* Active Cool-Down Mini Pill Indicator (Visible on header when locked) */}
            {coolDownActive && (
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  setNotifOpen(prev => !prev);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-mono font-bold border animate-pulse"
                style={{
                  backgroundColor: 'var(--ts-loss-bg)',
                  color: 'var(--ts-loss)',
                  borderColor: 'var(--ts-loss-border)',
                }}
                title="Cool-Down Lockout Active"
              >
                <Lock className="w-3 h-3" />
                <span>{cdFormatted}</span>
              </button>
            )}

            {/* Circular Light/Dark Theme Switch Button */}
            <button
              onClick={e => toggleTheme(e)}
              className="w-9 h-9 rounded-full ts-nav-dock flex items-center justify-center text-[var(--ts-text-primary)] hover:scale-105 active:scale-95 transition-transform"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Light or Dark Mode"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification & Overtrading Sentinel Bell Popover */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  setNotifOpen(prev => {
                    const next = !prev;
                    if (next && unreadAlertCount > 0) {
                      acknowledgeAllAlerts();
                    }
                    return next;
                  });
                }}
                className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${
                  threatLevel === 'DANGER' || coolDownActive
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
                }`}
                title="Overtrading Alerts, Notifications & Cool-Down Lock"
                aria-label="Notifications and Sentinel Watchdog"
              >
                <Bell className="w-4 h-4" />
                {(unreadAlertCount > 0 || recentTradeCount15m > 0) && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center shadow-sm border border-[var(--ts-border-subtle)]"
                    style={{
                      backgroundColor: unreadAlertCount > 0 ? '#EF4444' : 'var(--ts-bg-surface)',
                      color: unreadAlertCount > 0 ? '#FFFFFF' : 'var(--ts-text-primary)',
                    }}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-3 top-14 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2.5 w-auto sm:w-[370px] max-w-[calc(100vw-1.5rem)] max-h-[78vh] overflow-y-auto ts-card rounded-3xl p-3.5 sm:p-4 z-50 ts-enter space-y-3 shadow-2xl">
                  {/* Popover Header */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-[var(--ts-border-subtle)]">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center">
                        <Shield className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[var(--ts-text-primary)]">
                          Sentinel &amp; Notifications
                        </div>
                        <div className="text-[10px] text-[var(--ts-text-secondary)]">
                          Background Psychology Watchdog
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={handleToggleSound}
                        className="w-7 h-7 rounded-full ts-btn-secondary flex items-center justify-center"
                        title={soundOn ? 'Mute Sound Alerts' : 'Enable Sound Alerts'}
                      >
                        {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={toggleGuardian}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                          guardianEnabled ? 'ts-btn-primary' : 'ts-btn-secondary'
                        }`}
                      >
                        {guardianEnabled ? 'ACTIVE' : 'PAUSED'}
                      </button>
                    </div>
                  </div>

                  {/* Live Sentinel Velocity & Discipline Metrics */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
                      <div className="text-[10px] text-[var(--ts-text-secondary)] flex items-center justify-between">
                        <span>Velocity (15m)</span>
                        <Activity className="w-3 h-3" />
                      </div>
                      <div className="flex items-baseline justify-between mt-1 font-mono">
                        <span className="text-base font-bold text-[var(--ts-text-primary)]">
                          {recentTradeCount15m} trades
                        </span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor:
                              threatLevel === 'DANGER'
                                ? 'var(--ts-loss-bg)'
                                : threatLevel === 'ELEVATED'
                                ? 'rgba(217, 119, 6, 0.14)'
                                : 'var(--ts-profit-bg)',
                            color:
                              threatLevel === 'DANGER'
                                ? 'var(--ts-loss)'
                                : threatLevel === 'ELEVATED'
                                ? '#D97706'
                                : 'var(--ts-profit)',
                          }}
                        >
                          {threatLevel}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
                      <div className="text-[10px] text-[var(--ts-text-secondary)]">Discipline Score</div>
                      <div
                        className="text-base font-bold font-mono mt-1"
                        style={{
                          color:
                            disciplineScore < 50
                              ? 'var(--ts-loss)'
                              : disciplineScore < 75
                              ? '#D97706'
                              : 'var(--ts-profit)',
                        }}
                      >
                        {disciplineScore} <span className="text-[10px] text-[var(--ts-text-secondary)] font-normal">/ 100</span>
                      </div>
                    </div>
                  </div>

                  {/* Cool-Down Lockout Status & Live Countdown Timer */}
                  <div
                    className={`p-3 rounded-2xl border space-y-2 ${
                      coolDownActive
                        ? 'ts-hero-card'
                        : 'bg-[var(--ts-bg-surface-muted)] border-[var(--ts-border-subtle)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        {coolDownActive ? (
                          <Lock className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
                        )}
                        <span className={coolDownActive ? 'text-white' : 'text-[var(--ts-text-primary)]'}>
                          Cool-Down Lockout
                        </span>
                      </div>

                      {coolDownActive ? (
                        <span className="font-mono text-sm font-bold text-rose-400 bg-white/10 px-2.5 py-0.5 rounded-full">
                          {cdFormatted}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-[var(--ts-text-secondary)]">Unlocked</span>
                      )}
                    </div>

                    {coolDownActive ? (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] text-[var(--ts-text-on-hero-muted)]">
                          Orders are paused while locked.
                        </span>
                        <button
                          onClick={stopCoolDown}
                          className="px-3 py-1 rounded-full bg-white text-[#040606] hover:bg-neutral-200 text-[11px] font-bold shrink-0 transition"
                        >
                          End Lock
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          onClick={() => startCoolDown(5)}
                          className="flex-1 py-1.5 rounded-full ts-btn-primary text-[11px] font-bold"
                        >
                          5m Cool-Down
                        </button>
                        <button
                          onClick={() => startCoolDown(15)}
                          className="flex-1 py-1.5 rounded-full ts-btn-secondary text-[11px] font-semibold"
                        >
                          15m Lock
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Flat-by-Close Square-Off Status Banner */}
                  <div
                    className="p-2.5 rounded-2xl border text-[11px] flex items-center justify-between gap-2"
                    style={
                      flatByCloseStatus.isWindowActive && flatByCloseStatus.openPositionsCount > 0
                        ? {
                            backgroundColor: 'rgba(217, 119, 6, 0.14)',
                            borderColor: 'rgba(217, 119, 6, 0.35)',
                            color: '#D97706',
                          }
                        : {
                            backgroundColor: 'var(--ts-bg-surface-muted)',
                            borderColor: 'var(--ts-border-subtle)',
                            color: 'var(--ts-text-secondary)',
                          }
                    }
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <div className="truncate">
                        <span className="font-bold text-[var(--ts-text-primary)]">
                          Flat-by-Close ({flatByCloseStatus.cutoffLabel})
                        </span>
                        <span className="block text-[10px] font-mono">
                          {alertPrefs.flatByCloseEnabled
                            ? flatByCloseStatus.isMarketOpen
                              ? flatByCloseStatus.isWindowActive
                                ? `Square-off active • ${flatByCloseStatus.minutesToClose}m to close`
                                : `NSE Open • Cutoff in ${flatByCloseStatus.minutesToCutoff}m`
                              : `Market Closed (${flatByCloseStatus.currentIST})`
                            : 'Square-off alerts paused in Profile'}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)] shrink-0">
                      {flatByCloseStatus.openPositionsCount} Open
                    </span>
                  </div>

                  {/* Quick Smart Price Target Alert Creator */}
                  <div className="p-2.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-[var(--ts-text-primary)] flex items-center gap-1">
                        <Target className="w-3 h-3" />
                        Price Alert: {selectedStock.symbol} (₹{selectedStock.currentPrice.toFixed(1)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigateTab('PROFILE');
                        }}
                        className="text-[var(--ts-text-secondary)] hover:underline font-semibold"
                      >
                        Settings
                      </button>
                    </div>
                    <form onSubmit={handleAddWatchTarget} className="flex items-center gap-1.5">
                      <select
                        value={targetDir}
                        onChange={e => setTargetDir(e.target.value as 'ABOVE' | 'BELOW')}
                        className="ts-input rounded-xl px-2 py-1 text-[10px] font-mono font-bold"
                      >
                        <option value="ABOVE">&ge; Above</option>
                        <option value="BELOW">&le; Below</option>
                      </select>
                      <input
                        type="number"
                        step="0.05"
                        placeholder={(selectedStock.currentPrice * (targetDir === 'ABOVE' ? 1.02 : 0.98)).toFixed(1)}
                        value={targetInput}
                        onChange={e => setTargetInput(e.target.value)}
                        className="flex-1 min-w-0 ts-input rounded-xl px-2.5 py-1 text-[11px] font-mono"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-full ts-btn-primary text-[10px] font-bold shrink-0"
                      >
                        + Watch
                      </button>
                    </form>
                    {priceTargets.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {priceTargets.slice(0, 4).map(pt => (
                          <span
                            key={pt.id}
                            className="inline-flex items-center gap-1 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: pt.triggered ? 'var(--ts-profit-bg)' : 'var(--ts-pill-bg)',
                              borderColor: pt.triggered ? 'var(--ts-profit-border)' : 'var(--ts-border-subtle)',
                              color: pt.triggered ? 'var(--ts-profit)' : 'var(--ts-text-primary)',
                            }}
                          >
                            {pt.symbol} {pt.direction === 'ABOVE' ? '≥' : '≤'} ₹{pt.targetPrice}
                            <button
                              type="button"
                              onClick={() => removePriceTarget(pt.id)}
                              className="opacity-70 hover:opacity-100"
                              title="Remove watch"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Alert History List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[var(--ts-text-secondary)] uppercase tracking-wider">
                        Notifications ({alertHistory.length})
                      </span>
                      {alertHistory.length > 0 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={acknowledgeAllAlerts}
                            className="text-[10px] font-semibold text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)] flex items-center gap-1"
                            title="Mark all as read"
                          >
                            <CheckCheck className="w-3 h-3" />
                            <span>Read</span>
                          </button>
                          <button
                            onClick={clearAlertHistory}
                            className="text-[10px] font-semibold text-[var(--ts-text-secondary)] hover:text-rose-500 flex items-center gap-1"
                            title="Clear alert history"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Clear</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="max-h-52 overflow-y-auto space-y-1.5 pr-0.5">
                      {alertHistory.length === 0 ? (
                        <div className="py-5 px-3 rounded-2xl bg-[var(--ts-bg-surface-muted)] text-center text-xs text-[var(--ts-text-secondary)]">
                          No price, square-off, or overtrading alerts triggered yet.
                        </div>
                      ) : (
                        alertHistory.map(alert => {
                          const isInfo = alert.level === 'INFO';
                          const isWarn = alert.level === 'WARNING';
                          const cardStyle = isInfo
                            ? { backgroundColor: 'var(--ts-profit-bg)', borderColor: 'var(--ts-profit-border)' }
                            : isWarn
                            ? { backgroundColor: 'rgba(217, 119, 6, 0.12)', borderColor: 'rgba(217, 119, 6, 0.35)' }
                            : { backgroundColor: 'var(--ts-loss-bg)', borderColor: 'var(--ts-loss-border)' };
                          const iconColor = isInfo ? 'var(--ts-profit)' : isWarn ? '#D97706' : 'var(--ts-loss)';
                          return (
                            <div
                              key={alert.id}
                              className="p-2.5 rounded-2xl border text-[11px] space-y-1"
                              style={cardStyle}
                            >
                              <div className="flex items-start gap-2">
                                <AlertTriangle
                                  className="w-3.5 h-3.5 shrink-0 mt-0.5"
                                  style={{ color: iconColor }}
                                />
                                <div className="text-[var(--ts-text-primary)] leading-snug">{alert.message}</div>
                              </div>
                              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--ts-text-secondary)] pl-5">
                                <span>
                                  {new Date(alert.timestamp).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}{' '}
                                  • {alert.category || alert.brokerApp || 'TradeSense'}
                                </span>
                                <span className="font-bold" style={{ color: iconColor }}>
                                  {alert.level}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Circular User Avatar Dropdown */}
            {user && (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    setDropdownOpen(!dropdownOpen);
                  }}
                  className="relative w-9 h-9 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] font-bold text-xs flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
                  title={user.name}
                >
                  {initials}
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[var(--ts-bg-canvas)] absolute bottom-0 right-0" />
                </button>

                {dropdownOpen && (
                  <div className="fixed right-3 top-14 sm:top-auto sm:absolute sm:right-0 sm:mt-2.5 w-64 max-w-[calc(100vw-1.5rem)] ts-card rounded-2xl p-3.5 z-50 ts-enter space-y-3 shadow-xl">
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
                        <span>Profile &amp; Settings</span>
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

            {/* + New Trade CTA Button */}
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

        {/* Compact Live Market Indices Ticker Strip */}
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
