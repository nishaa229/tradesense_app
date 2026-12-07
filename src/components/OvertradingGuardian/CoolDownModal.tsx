import React from 'react';
import { useSentinel } from '../../context/SentinelContext';
import { ShieldAlert, X, HeartPulse, PauseCircle } from 'lucide-react';

export const CoolDownModal: React.FC = () => {
  const { activeAlert, dismissAlert, startCoolDown } = useSentinel();

  if (!activeAlert) return null;

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-sm z-50 flex items-center justify-center p-4 ts-enter">
      <div className="ts-card rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 relative border-2" style={{ borderColor: 'var(--ts-loss-border)' }}>
        <button
          onClick={dismissAlert}
          className="absolute top-4 right-4 w-8 h-8 rounded-full ts-btn-secondary flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div
            className="p-3 rounded-2xl shrink-0"
            style={{ backgroundColor: 'var(--ts-loss-bg)', color: 'var(--ts-loss)' }}
          >
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div>
            <div
              className="text-[11px] font-mono font-bold uppercase tracking-wider mb-0.5"
              style={{ color: 'var(--ts-loss)' }}
            >
              Overtrading Warning Alert
            </div>
            <h3 className="text-lg font-bold text-[var(--ts-text-primary)]">
              Warning: Rapid Trade Churn Detected
            </h3>
          </div>
        </div>

        <div
          className="p-3.5 rounded-2xl border text-xs sm:text-sm text-[var(--ts-text-primary)] leading-relaxed"
          style={{
            backgroundColor: 'var(--ts-loss-bg)',
            borderColor: 'var(--ts-loss-border)',
          }}
        >
          {activeAlert.message}
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-xs text-[var(--ts-text-secondary)] space-y-1">
          <div className="font-bold text-[var(--ts-text-primary)] flex items-center gap-1.5">
            <HeartPulse className="w-4 h-4" style={{ color: 'var(--ts-loss)' }} />
            <span>Trading Psychology Rule</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            Rapid execution triggers decision fatigue and revenge trading. Stepping away for 10 minutes protects your portfolio from emotional drawdowns.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            onClick={() => startCoolDown(10)}
            className="py-2.5 rounded-full ts-btn-primary font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <PauseCircle className="w-4 h-4" />
            <span>10-Min Cool-Down</span>
          </button>
          <button
            onClick={dismissAlert}
            className="py-2.5 rounded-full ts-btn-secondary font-semibold text-xs"
          >
            Dismiss Alert
          </button>
        </div>
      </div>
    </div>
  );
};
