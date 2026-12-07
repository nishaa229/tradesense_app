import React, { useState } from 'react';
import { useSentinel } from '../../context/SentinelContext';
import {
  Shield,
  AlertTriangle,
  Activity,
  Bell,
  Smartphone,
  HeartPulse,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { soundEffects } from '../../utils/audioAlerts';

export const SentinelDashboard: React.FC = () => {
  const {
    recentTradeCount15m,
    threatLevel,
    disciplineScore,
    coolDownActive,
    coolDownSecondsRemaining,
    startCoolDown,
    stopCoolDown,
    alertHistory,
    simulateExternalBrokerTrade,
    guardianEnabled,
    toggleGuardian,
  } = useSentinel();

  const [soundOn, setSoundOn] = useState<boolean>(soundEffects.isEnabled());
  const [mobileSentinelTab, setMobileSentinelTab] = useState<'STATUS' | 'SIMULATOR' | 'LOG'>('STATUS');

  const handleToggleSound = () => {
    const updated = soundEffects.toggleSound();
    setSoundOn(updated);
  };

  const minutesRemaining = Math.floor(coolDownSecondsRemaining / 60);
  const secondsRemaining = coolDownSecondsRemaining % 60;

  return (
    <div className="space-y-4">
      {/* Swiss Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
            Overtrading Sentinel
          </h1>
          <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5 max-w-2xl">
            Real-time trade velocity monitoring and automated psychological cool-down locks across TradeSense &amp; external brokers.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleToggleSound}
            className="px-3.5 py-2 rounded-full ts-btn-secondary text-xs font-semibold flex items-center gap-1.5"
            title="Toggle Sound Effects & Alarms"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>Sound {soundOn ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={toggleGuardian}
            className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 transition ${
              guardianEnabled ? 'ts-btn-primary' : 'ts-btn-secondary'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{guardianEnabled ? 'Sentinel: ACTIVE' : 'Sentinel: PAUSED'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Top Segmented Tab Switcher */}
      <div className="lg:hidden ts-nav-dock p-1 rounded-full grid grid-cols-3 gap-1 text-center font-semibold text-xs">
        <button
          onClick={() => setMobileSentinelTab('STATUS')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
            mobileSentinelTab === 'STATUS'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Status</span>
        </button>
        <button
          onClick={() => setMobileSentinelTab('SIMULATOR')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
            mobileSentinelTab === 'SIMULATOR'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Simulate</span>
        </button>
        <button
          onClick={() => setMobileSentinelTab('LOG')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1.5 ${
            mobileSentinelTab === 'LOG'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Log ({alertHistory.length})</span>
        </button>
      </div>

      {/* 1. Metrics Row (Card 1 Obsidian Hero + 2 Swiss Cards) */}
      <div className={`${mobileSentinelTab === 'STATUS' ? 'block' : 'hidden'} lg:block space-y-4`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Card 1: Pitch Obsidian Hero Card */}
          <div className="ts-hero-card rounded-[20px] p-5 flex flex-col justify-between space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-[var(--ts-text-on-hero-muted)]">
                Overtrading Velocity
              </span>
              <Activity className="w-4 h-4 text-[var(--ts-text-on-hero-muted)]" />
            </div>

            <div>
              <div className="text-3xl font-bold font-mono text-white">
                {recentTradeCount15m} <span className="text-xs font-normal text-[var(--ts-text-on-hero-muted)]">trades / 15m</span>
              </div>
              <div className="mt-3">
                <div className="flex justify-between text-[11px] font-mono mb-1.5 font-semibold">
                  <span className="text-[var(--ts-text-on-hero-muted)]">Threat Level</span>
                  <span
                    style={{
                      color:
                        threatLevel === 'DANGER'
                          ? '#F87171'
                          : threatLevel === 'ELEVATED'
                          ? '#FBBF24'
                          : '#4ADE80',
                    }}
                  >
                    {threatLevel}
                  </span>
                </div>
                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    style={{
                      width: `${Math.min(100, (recentTradeCount15m / 6) * 100)}%`,
                      backgroundColor:
                        threatLevel === 'DANGER'
                          ? '#F87171'
                          : threatLevel === 'ELEVATED'
                          ? '#FBBF24'
                          : '#4ADE80',
                    }}
                    className="h-full rounded-full transition-all duration-500"
                  />
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] font-mono">
              Safe ≤2 • Elevated 3–4 • Alert ≥5 trades
            </div>
          </div>

          {/* Card 2: Emotional Discipline Score */}
          <div className="ts-card rounded-[20px] p-5 flex flex-col justify-between space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-[var(--ts-text-secondary)]">
                Emotional Discipline Score
              </span>
              <HeartPulse className="w-4 h-4 text-[var(--ts-text-secondary)]" />
            </div>

            <div>
              <div className="flex items-baseline gap-2">
                <span
                  className="text-3xl font-bold font-mono"
                  style={{
                    color:
                      disciplineScore < 50
                        ? 'var(--ts-loss)'
                        : disciplineScore < 75
                        ? '#D97706'
                        : 'var(--ts-profit)',
                  }}
                >
                  {disciplineScore}
                </span>
                <span className="text-xs text-[var(--ts-text-secondary)] font-mono">/ 100 pts</span>
              </div>
              <div className="text-xs text-[var(--ts-text-primary)] mt-2">
                {disciplineScore >= 80
                  ? 'Calm & patient execution. No signs of FOMO.'
                  : disciplineScore >= 50
                  ? 'Impatience creeping in. Beware of revenge trading.'
                  : 'Severe emotional churning detected. Pause immediately.'}
              </div>
            </div>

            <div className="text-[11px] text-[var(--ts-text-secondary)]">
              Based on trade frequency &amp; velocity
            </div>
          </div>

          {/* Card 3: Cool-Down Lockout */}
          <div className="ts-card rounded-[20px] p-5 flex flex-col justify-between space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-[var(--ts-text-secondary)]">
                Cool-Down Lockout
              </span>
              <Shield className="w-4 h-4 text-[var(--ts-text-secondary)]" />
            </div>

            <div>
              {coolDownActive ? (
                <div className="space-y-1">
                  <div className="text-3xl font-bold font-mono text-[var(--ts-text-primary)] animate-pulse">
                    {String(minutesRemaining).padStart(2, '0')}:{String(secondsRemaining).padStart(2, '0')}
                  </div>
                  <div className="text-xs text-[var(--ts-text-secondary)]">
                    Cool-down active. Take deep breaths.
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="text-base font-bold text-[var(--ts-text-primary)]">No Active Lockout</div>
                  <div className="text-xs text-[var(--ts-text-secondary)]">
                    Trigger a self-imposed anti-revenge trading break anytime.
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              {coolDownActive ? (
                <button
                  onClick={stopCoolDown}
                  className="w-full py-2 rounded-full ts-btn-secondary text-xs font-bold"
                >
                  End Cool-down
                </button>
              ) : (
                <>
                  <button
                    onClick={() => startCoolDown(5)}
                    className="flex-1 py-2 rounded-full ts-btn-primary text-xs font-bold"
                  >
                    5 Min Pause
                  </button>
                  <button
                    onClick={() => startCoolDown(15)}
                    className="flex-1 py-2 rounded-full ts-btn-secondary text-xs font-bold"
                  >
                    15 Min Lock
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Guided 4-4-4-4 Box Breathing Exercise */}
        {coolDownActive && (
          <div className="ts-hero-card rounded-[20px] p-6 text-center space-y-4">
            <h3 className="font-bold text-white text-base">
              4-4-4-4 Box Breathing: Reset Trader Psychology
            </h3>
            <p className="text-xs text-[var(--ts-text-on-hero-muted)] max-w-md mx-auto">
              Inhale 4s, hold 4s, exhale 4s, hold 4s. Let adrenaline subside before placing another order.
            </p>
            <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-white/25 animate-ping opacity-30" />
              <div className="w-24 h-24 rounded-full bg-white/10 border border-white/40 flex items-center justify-center">
                <span className="text-xs font-mono font-bold text-white">BREATHE</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. External Broker Simulator */}
      <div className={`${mobileSentinelTab === 'SIMULATOR' ? 'block' : 'hidden'} lg:block`}>
        <div className="ts-card rounded-[20px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--ts-border-subtle)]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[var(--ts-pill-bg)] flex items-center justify-center text-[var(--ts-text-primary)]">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-[var(--ts-text-primary)] text-sm">
                  External Broker Activity Simulator
                </h3>
                <p className="text-xs text-[var(--ts-text-secondary)]">
                  Simulate rapid trade bursts on Angel One, Groww, or Zerodha to test the guardian alert.
                </p>
              </div>
            </div>
            <span
              className="text-[11px] font-mono font-bold px-3 py-1 rounded-full border"
              style={{
                backgroundColor: 'var(--ts-profit-bg)',
                color: 'var(--ts-profit)',
                borderColor: 'var(--ts-profit-border)',
              }}
            >
              Watchdog Ready
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                name: 'Angel One Feed',
                desc: 'Simulate 3 rapid BankNifty option orders on Angel One.',
                broker: 'Angel One' as const,
                count: 3,
              },
              {
                name: 'Groww Feed',
                desc: 'Simulate 5 scalping trades on Groww to trigger overload alert.',
                broker: 'Groww' as const,
                count: 5,
              },
              {
                name: 'Zerodha Kite Feed',
                desc: 'Simulate 4 intraday orders on Zerodha Kite terminal.',
                broker: 'Zerodha' as const,
                count: 4,
              },
            ].map(item => (
              <div
                key={item.broker}
                className="p-4 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[var(--ts-text-primary)]">{item.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-mono">
                      Connected
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ts-text-secondary)] mt-1">{item.desc}</p>
                </div>
                <button
                  onClick={() => simulateExternalBrokerTrade(item.broker, item.count)}
                  className="w-full py-2 rounded-full ts-btn-primary font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Simulate {item.count} Trades ({item.broker})
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Alert History Log */}
      <div className={`${mobileSentinelTab === 'LOG' ? 'block' : 'hidden'} lg:block`}>
        <div className="ts-card rounded-[20px] p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-[var(--ts-text-secondary)]" />
            <h4 className="font-bold text-[var(--ts-text-primary)] text-xs uppercase tracking-wider">
              Sentinel Trigger Log ({alertHistory.length})
            </h4>
          </div>

          {alertHistory.length === 0 ? (
            <div className="text-center py-6 text-[var(--ts-text-secondary)] text-xs">
              No overtrading alerts recorded yet. Keep trading with discipline.
            </div>
          ) : (
            <div className="space-y-2">
              {alertHistory.map(alert => (
                <div
                  key={alert.id}
                  className="p-3 rounded-2xl border flex items-start justify-between gap-3 text-xs"
                  style={{
                    backgroundColor: 'var(--ts-loss-bg)',
                    borderColor: 'var(--ts-loss-border)',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--ts-loss)' }} />
                    <div>
                      <div className="text-[var(--ts-text-primary)] font-medium">{alert.message}</div>
                      <div className="text-[10px] text-[var(--ts-text-secondary)] mt-0.5 font-mono">
                        {new Date(alert.timestamp).toLocaleTimeString()} • {alert.brokerApp || 'TradeSense'}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold shrink-0"
                    style={{ backgroundColor: 'var(--ts-bg-surface)', color: 'var(--ts-loss)' }}
                  >
                    {alert.tradeCount15m} trades
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
