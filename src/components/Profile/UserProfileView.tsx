import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTrading } from '../../context/TradingContext';
import { useSentinel } from '../../context/SentinelContext';
import {
  User,
  Wallet,
  Bell,
  Clock,
  Target,
  HelpCircle,
  LogOut,
  RefreshCcw,
  ShieldCheck,
  Phone,
  Mail,
  Calendar,
  Award,
  TrendingUp,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const UserProfileView: React.FC = () => {
  const { user, logout, toggleNotifications } = useAuth();
  const { portfolio, resetBalance } = useTrading();
  const { alertPrefs, updateAlertPrefs, flatByCloseStatus } = useSentinel();
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [helpTopic, setHelpTopic] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [mobileProfileTab, setMobileProfileTab] = useState<'CAPITAL' | 'PREFERENCES' | 'FAQS'>('CAPITAL');

  if (!user) return null;

  const totalPortfolioValue = portfolio.cashBalance + portfolio.totalCurrentValue;
  const netPnL = portfolio.totalUnrealizedPnL + portfolio.totalRealizedPnL;
  const winRate = portfolio.winningTrades + portfolio.losingTrades > 0
    ? Math.round((portfolio.winningTrades / (portfolio.winningTrades + portfolio.losingTrades)) * 100)
    : 0;

  const joinedDate = new Date(user.joinedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const faqs = [
    {
      q: 'How does virtual paper trading work in TradeSense?',
      a: 'You are provided with ₹1,00,000 in virtual capital. You can place real-time BUY and SELL orders, test stop-loss strategies, and trade without risking real capital.'
    },
    {
      q: 'When does the Indian Stock Market operate?',
      a: 'The NSE and BSE standard trading session operates from 9:00 AM to 3:30 PM IST on weekdays (Monday to Friday). Our simulation runs live ticks during market hours.'
    },
    {
      q: 'How does the Overtrading Sentinel protect me?',
      a: 'It monitors your trade velocity across 15-minute windows. If you make excessive rapid trades or revenge trades, it activates audio warnings and enforces a 10-minute cool-down session.'
    },
    {
      q: 'Will resetting my balance delete my trade history?',
      a: 'No! When you reset virtual balance to ₹1,00,000, your trade journal, win-rate metrics, and post-mortem AI autopsy remains 100% preserved.'
    }
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Top Banner Card */}
      <div className="ts-card rounded-[20px] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center text-2xl sm:text-3xl font-bold shrink-0 shadow-sm">
            {user.name.charAt(0).toUpperCase()}
            <div
              className="absolute bottom-0 right-0 p-1 rounded-full border-2 border-[var(--ts-bg-surface)]"
              style={{ backgroundColor: 'var(--ts-profit)', color: '#FFFFFF' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-xl md:text-2xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
                {user.name}
              </h2>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)]">
                {user.isGuest ? 'GUEST DEMO ACCOUNT' : 'PRO TRADER SUITE'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 sm:gap-4 text-xs text-[var(--ts-text-secondary)] font-mono pt-0.5">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {user.email}
              </span>
              {user.phone ? (
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  {user.phone}
                </span>
              ) : (
                <span className="flex items-center gap-1 opacity-75">
                  <Phone className="w-3.5 h-3.5" /> Mobile: Not linked
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Joined {joinedDate}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Top Segmented Tab Switcher */}
      <div className="lg:hidden ts-nav-dock p-1 rounded-full grid grid-cols-3 gap-1 text-center font-semibold text-xs">
        <button
          onClick={() => setMobileProfileTab('CAPITAL')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
            mobileProfileTab === 'CAPITAL'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>Capital</span>
        </button>
        <button
          onClick={() => setMobileProfileTab('PREFERENCES')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
            mobileProfileTab === 'PREFERENCES'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
        <button
          onClick={() => setMobileProfileTab('FAQS')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
            mobileProfileTab === 'FAQS'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>FAQs</span>
        </button>
      </div>

      {/* 1. Virtual Capital Management */}
      <div className={`${mobileProfileTab === 'CAPITAL' ? 'block' : 'hidden'} lg:block`}>
        <div className="ts-card rounded-[20px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--ts-border-subtle)]">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[var(--ts-text-secondary)]" />
              <h3 className="font-bold text-[var(--ts-text-primary)] text-sm sm:text-base">
                Virtual Capital &amp; Balance
              </h3>
            </div>
            <button
              onClick={() => setShowResetConfirm(true)}
              className="px-3.5 py-1.5 rounded-full ts-btn-primary text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCcw className="w-3 h-3" />
              <span>Reset ₹1,00,000</span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono">
            {/* Hero Obsidian Cash Card */}
            <div className="p-4 ts-hero-card rounded-2xl">
              <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] font-sans font-semibold">
                Available Cash
              </div>
              <div className="text-xl font-bold text-white mt-1">
                ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-[var(--ts-text-on-hero-muted)] mt-0.5">Ready to deploy</div>
            </div>

            <div className="p-4 bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl">
              <div className="text-[11px] text-[var(--ts-text-secondary)] font-sans font-semibold">
                Invested Holdings
              </div>
              <div className="text-xl font-bold text-[var(--ts-text-primary)] mt-1">
                ₹{portfolio.totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-[var(--ts-text-secondary)] mt-0.5">
                Val: ₹{portfolio.totalCurrentValue.toFixed(2)}
              </div>
            </div>

            <div className="p-4 bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl">
              <div className="text-[11px] text-[var(--ts-text-secondary)] font-sans font-semibold">
                Total Net Worth
              </div>
              <div className="text-xl font-bold text-[var(--ts-text-primary)] mt-1">
                ₹{totalPortfolioValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div
                className="text-[10px] mt-0.5 font-bold"
                style={{ color: netPnL >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
              >
                P&amp;L: {netPnL >= 0 ? '+' : ''}₹{netPnL.toFixed(2)}
              </div>
            </div>

            <div className="p-4 bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl">
              <div className="text-[11px] text-[var(--ts-text-secondary)] font-sans font-semibold">
                Win Rate &amp; Resets
              </div>
              <div className="text-xl font-bold text-[var(--ts-text-primary)] mt-1 flex items-center gap-1">
                <Award className="w-4 h-4 text-[var(--ts-text-secondary)]" />
                {winRate}%
              </div>
              <div className="text-[10px] text-[var(--ts-text-secondary)] mt-0.5">
                {portfolio.totalTradesCount} trades • {portfolio.resetCount} resets
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Preferences & Settings */}
      <div className={`${mobileProfileTab === 'PREFERENCES' ? 'block' : 'hidden'} lg:block`}>
        <div className="ts-card rounded-[20px] p-5 space-y-3">
          <h3 className="font-bold text-[var(--ts-text-primary)] text-sm sm:text-base">
            Terminal Preferences
          </h3>

          <div className="divide-y divide-[var(--ts-border-subtle)]">
            <div className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--ts-text-primary)]">
                    Trading &amp; Risk Notifications
                  </div>
                  <div className="text-xs text-[var(--ts-text-secondary)]">
                    Receive alerts for trade execution, price swings, and sentinel warnings.
                  </div>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={user.notificationsEnabled !== false}
                  onChange={() => toggleNotifications()}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[var(--ts-track-bg)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {/* Feature 3: Smart Price & Bracket Alerts Toggle */}
            <div className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--ts-text-primary)]">
                    Smart Price &amp; Bracket Alerts
                  </div>
                  <div className="text-xs text-[var(--ts-text-secondary)]">
                    Notify automatically on SL/Target proximity, ±3.5% intraday swings, &amp; watched price targets.
                  </div>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={alertPrefs.priceAlertsEnabled}
                  onChange={() =>
                    updateAlertPrefs({ priceAlertsEnabled: !alertPrefs.priceAlertsEnabled })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[var(--ts-track-bg)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {/* Feature 3: Flat-by-Close Intraday Square-Off Alert + Cutoff Timing */}
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--ts-text-primary)]">
                    &quot;Flat-by-Close&quot; Square-Off Alert
                  </div>
                  <div className="text-xs text-[var(--ts-text-secondary)]">
                    Warn before NSE 03:30 PM close when open positions remain ({flatByCloseStatus.currentIST}).
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                <select
                  value={alertPrefs.squareOffMinutesBeforeClose}
                  onChange={e =>
                    updateAlertPrefs({
                      squareOffMinutesBeforeClose: Number(e.target.value) as 15 | 10 | 5,
                    })
                  }
                  disabled={!alertPrefs.flatByCloseEnabled}
                  className="ts-input rounded-full px-3 py-1.5 text-xs font-mono font-semibold disabled:opacity-45"
                >
                  <option value={15}>03:15 PM IST (15m)</option>
                  <option value={10}>03:20 PM IST (10m)</option>
                  <option value={5}>03:25 PM IST (5m)</option>
                </select>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={alertPrefs.flatByCloseEnabled}
                    onChange={() =>
                      updateAlertPrefs({ flatByCloseEnabled: !alertPrefs.flatByCloseEnabled })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[var(--ts-track-bg)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>
            </div>

            <div className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--ts-text-primary)]">
                    Help Center &amp; FAQs
                  </div>
                  <div className="text-xs text-[var(--ts-text-secondary)]">
                    Market session rules, paper trading guides &amp; documentation.
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowHelpModal(true)}
                className="px-3.5 py-1.5 rounded-full ts-btn-secondary text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <span>Open Help</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Mobile Inline FAQs */}
      <div className={`${mobileProfileTab === 'FAQS' ? 'block' : 'hidden'} lg:hidden space-y-3`}>
        <div className="ts-card rounded-[20px] p-4 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-[var(--ts-border-subtle)]">
            <HelpCircle className="w-4 h-4 text-[var(--ts-text-secondary)]" />
            <h3 className="font-bold text-[var(--ts-text-primary)] text-sm">
              Trading FAQs &amp; Market Rules
            </h3>
          </div>
          <div className="space-y-2.5">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="p-3 bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl space-y-1"
              >
                <div className="text-xs font-bold text-[var(--ts-text-primary)] flex items-start gap-1.5">
                  <span className="font-mono text-[var(--ts-text-secondary)]">0{i + 1}.</span>
                  <span>{faq.q}</span>
                </div>
                <div className="text-[11px] text-[var(--ts-text-secondary)] pl-5 leading-relaxed">
                  {faq.a}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Bottom Sign Out Action (Always at bottom of Profile) */}
      <div className="pt-2 pb-6 border-t border-[var(--ts-border-subtle)]">
        <button
          onClick={logout}
          className="w-full py-3.5 px-4 rounded-full text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.99] border"
          style={{
            backgroundColor: 'var(--ts-loss-bg)',
            color: 'var(--ts-loss)',
            borderColor: 'var(--ts-loss-border)',
          }}
          title="Sign out from current session"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out / Log Out</span>
        </button>
        <p className="text-center text-[11px] text-[var(--ts-text-secondary)] mt-2 font-mono">
          Signed in as <strong className="text-[var(--ts-text-primary)]">{user.email}</strong>
        </p>
      </div>

      {/* Reset Balance Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="ts-card rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[var(--ts-text-primary)] text-base">Reset Virtual Balance?</h3>
                <p className="text-xs text-[var(--ts-text-secondary)]">
                  Your trade history &amp; analytics stay 100% intact.
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--ts-text-secondary)] leading-relaxed">
              Available cash will reset to{' '}
              <strong className="font-mono text-[var(--ts-text-primary)]">₹1,00,000</strong>. Your order
              ledger and post-mortem autopsy records are preserved.
            </p>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 rounded-full ts-btn-secondary text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  resetBalance();
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-2.5 rounded-full ts-btn-primary font-bold text-xs"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Center Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="ts-card rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--ts-border-subtle)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--ts-text-primary)] text-base">
                    TradeSense Knowledge Center
                  </h3>
                  <p className="text-xs text-[var(--ts-text-secondary)]">
                    Frequently Asked Questions &amp; Rules
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                className="w-8 h-8 rounded-full ts-btn-secondary flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5">
              {faqs.map((faq, i) => (
                <div
                  key={i}
                  className="p-3.5 bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl space-y-1.5"
                >
                  <div className="text-xs font-bold text-[var(--ts-text-primary)] flex items-start gap-2">
                    <span className="font-mono text-[var(--ts-text-secondary)]">0{i + 1}.</span>
                    <span>{faq.q}</span>
                  </div>
                  <div className="text-xs text-[var(--ts-text-secondary)] pl-6 leading-relaxed">
                    {faq.a}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 ts-hero-card rounded-2xl flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white">Need Additional Guidance?</div>
                <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] mt-0.5">
                  Our AI Studio advisor is available 24/7.
                </div>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                className="px-4 py-2 bg-white text-[#040606] hover:bg-neutral-200 rounded-full text-xs font-bold transition shrink-0"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
