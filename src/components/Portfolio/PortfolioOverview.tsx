import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { TrendingUp, TrendingDown, RefreshCcw, Award, ShieldCheck, AlertCircle } from 'lucide-react';

export const PortfolioOverview: React.FC = () => {
  const { portfolio, resetBalance } = useTrading();
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [mobileMetricTab, setMobileMetricTab] = useState<'CASH' | 'NET_WORTH' | 'PNL' | 'ACCURACY'>('CASH');

  const totalPortfolioValue = portfolio.cashBalance + portfolio.totalCurrentValue;
  const netPnL = portfolio.totalUnrealizedPnL + portfolio.totalRealizedPnL;
  const totalReturnPercent =
    portfolio.initialBalance > 0
      ? ((totalPortfolioValue - portfolio.initialBalance) / portfolio.initialBalance) * 100
      : 0;

  const winRate =
    portfolio.winningTrades + portfolio.losingTrades > 0
      ? Math.round((portfolio.winningTrades / (portfolio.winningTrades + portfolio.losingTrades)) * 100)
      : 0;

  const handleConfirmReset = () => {
    resetBalance();
    setShowResetConfirm(false);
  };

  return (
    <div className="space-y-4">
      {/* Mobile Dedicated Metric Tabs (Cash, Net Worth, Total P&L, Accuracy) */}
      <div className="sm:hidden space-y-3">
        <div className="ts-nav-dock p-1 rounded-full grid grid-cols-4 gap-1 text-center">
          {(
            [
              { id: 'CASH', label: 'Cash' },
              { id: 'NET_WORTH', label: 'Net Worth' },
              { id: 'PNL', label: 'Total P&L' },
              { id: 'ACCURACY', label: 'Accuracy' },
            ] as const
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileMetricTab(tab.id)}
              className={`py-2 px-1 rounded-full text-[11px] font-semibold transition truncate ${
                mobileMetricTab === tab.id
                  ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                  : 'text-[var(--ts-text-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mobileMetricTab === 'CASH' && (
          <div className="ts-hero-card rounded-[20px] p-4 flex flex-col justify-between ts-enter">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[11px] font-semibold text-[var(--ts-text-on-hero-muted)] uppercase">
                Available Cash
              </span>
              <button
                onClick={() => setShowResetConfirm(true)}
                className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 transition"
              >
                <RefreshCcw className="w-2.5 h-2.5" />
                Reset ₹1L
              </button>
            </div>
            <div className="text-2xl font-bold font-mono text-white tracking-tight">
              ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] mt-1.5 font-mono">
              Capital: ₹1,00,000 {portfolio.resetCount > 0 ? `• Resets: ${portfolio.resetCount}` : ''}
            </div>
          </div>
        )}

        {mobileMetricTab === 'NET_WORTH' && (
          <div className="ts-card rounded-[20px] p-4 flex flex-col justify-between ts-enter">
            <div className="text-[11px] font-semibold text-[var(--ts-text-secondary)] uppercase mb-2">Net Worth</div>
            <div className="text-2xl font-bold font-mono text-[var(--ts-text-primary)] tracking-tight">
              ₹{totalPortfolioValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <div
              className="text-[11px] font-mono font-semibold mt-1.5 flex items-center gap-1"
              style={{ color: totalReturnPercent >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
            >
              {totalReturnPercent >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              <span>{totalReturnPercent >= 0 ? '+' : ''}{totalReturnPercent.toFixed(2)}% Overall ROI</span>
            </div>
          </div>
        )}

        {mobileMetricTab === 'PNL' && (
          <div className="ts-card rounded-[20px] p-4 flex flex-col justify-between ts-enter">
            <div className="text-[11px] font-semibold text-[var(--ts-text-secondary)] uppercase mb-2">Total P&amp;L</div>
            <div
              className="text-2xl font-bold font-mono tracking-tight"
              style={{ color: netPnL >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
            >
              {netPnL >= 0 ? '+' : ''}₹{netPnL.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] font-mono text-[var(--ts-text-secondary)] mt-1.5 flex justify-between">
              <span>Booked: ₹{portfolio.totalRealizedPnL.toFixed(1)}</span>
              <span>Open: ₹{portfolio.totalUnrealizedPnL.toFixed(1)}</span>
            </div>
          </div>
        )}

        {mobileMetricTab === 'ACCURACY' && (
          <div className="ts-card rounded-[20px] p-4 flex flex-col justify-between ts-enter">
            <div className="text-[11px] font-semibold text-[var(--ts-text-secondary)] uppercase mb-2">Accuracy</div>
            <div className="text-2xl font-bold font-mono text-[var(--ts-text-primary)] flex items-center gap-2 tracking-tight">
              <Award className="w-5 h-5 text-[var(--ts-text-secondary)]" />
              {winRate}% Win
            </div>
            <div className="text-[11px] text-[var(--ts-text-secondary)] font-mono mt-1.5">
              Trades: <strong className="text-[var(--ts-text-primary)]">{portfolio.totalTradesCount}</strong> (
              {portfolio.winningTrades}W / {portfolio.losingTrades}L)
            </div>
          </div>
        )}
      </div>

      {/* Desktop / Tablet 4-Card Grid */}
      <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="ts-hero-card rounded-[20px] p-4 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <span className="text-[11px] font-semibold text-[var(--ts-text-on-hero-muted)] uppercase">
              Available Cash
            </span>
            <button
              onClick={() => setShowResetConfirm(true)}
              className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 transition"
            >
              <RefreshCcw className="w-2.5 h-2.5" />
              Reset ₹1L
            </button>
          </div>
          <div className="text-2xl font-bold font-mono text-white tracking-tight">
            ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] mt-1.5 font-mono">
            Capital: ₹1,00,000 {portfolio.resetCount > 0 ? `• Resets: ${portfolio.resetCount}` : ''}
          </div>
        </div>

        <div className="ts-card rounded-[20px] p-4 flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-[var(--ts-text-secondary)] uppercase mb-2">Net Worth</div>
          <div className="text-2xl font-bold font-mono text-[var(--ts-text-primary)] tracking-tight">
            ₹{totalPortfolioValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div
            className="text-[11px] font-mono font-semibold mt-1.5 flex items-center gap-1"
            style={{ color: totalReturnPercent >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
          >
            {totalReturnPercent >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            <span>{totalReturnPercent >= 0 ? '+' : ''}{totalReturnPercent.toFixed(2)}% Overall ROI</span>
          </div>
        </div>

        <div className="ts-card rounded-[20px] p-4 flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-[var(--ts-text-secondary)] uppercase mb-2">Total P&amp;L</div>
          <div
            className="text-2xl font-bold font-mono tracking-tight"
            style={{ color: netPnL >= 0 ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
          >
            {netPnL >= 0 ? '+' : ''}₹{netPnL.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] font-mono text-[var(--ts-text-secondary)] mt-1.5 flex justify-between">
            <span>Booked: ₹{portfolio.totalRealizedPnL.toFixed(1)}</span>
            <span>Open: ₹{portfolio.totalUnrealizedPnL.toFixed(1)}</span>
          </div>
        </div>

        <div className="ts-card rounded-[20px] p-4 flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-[var(--ts-text-secondary)] uppercase mb-2">Accuracy</div>
          <div className="text-2xl font-bold font-mono text-[var(--ts-text-primary)] flex items-center gap-2 tracking-tight">
            <Award className="w-5 h-5 text-[var(--ts-text-secondary)]" />
            {winRate}% Win
          </div>
          <div className="text-[11px] text-[var(--ts-text-secondary)] font-mono mt-1.5">
            Trades: <strong className="text-[var(--ts-text-primary)]">{portfolio.totalTradesCount}</strong> (
            {portfolio.winningTrades}W / {portfolio.losingTrades}L)
          </div>
        </div>
      </div>

      {showResetConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="ts-card rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[var(--ts-text-primary)] text-base">Reset Virtual Balance?</h3>
                <p className="text-xs text-[var(--ts-text-secondary)]">
                  Trade history &amp; analytics remain 100% preserved.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-[var(--ts-bg-surface-muted)] rounded-2xl border border-[var(--ts-border-subtle)] text-xs text-[var(--ts-text-secondary)] space-y-2">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--ts-profit)' }} />
                <span>Your balance resets to ₹1,00,000 and open positions clear.</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--ts-profit)' }} />
                <span>All past orders &amp; AI post-mortem history stay saved.</span>
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 rounded-full ts-btn-secondary font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReset}
                className="flex-1 py-2.5 rounded-full ts-btn-primary font-bold text-xs"
              >
                Reset to ₹1,00,000
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
