import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { OvertradingAlert, Order } from '../types';
import { soundEffects } from '../utils/audioAlerts';
import { useAuth } from './AuthContext';

interface SentinelContextType {
  activeAlert: OvertradingAlert | null;
  alertHistory: OvertradingAlert[];
  unreadAlertCount: number;
  recentTradeCount15m: number;
  threatLevel: 'NORMAL' | 'ELEVATED' | 'DANGER';
  disciplineScore: number;
  coolDownActive: boolean;
  coolDownSecondsRemaining: number;
  startCoolDown: (minutes?: number) => void;
  stopCoolDown: () => void;
  dismissAlert: () => void;
  acknowledgeAllAlerts: () => void;
  clearAlertHistory: () => void;
  registerTrade: (order: Order) => void;
  simulateExternalBrokerTrade: (broker: 'Angel One' | 'Groww' | 'Zerodha', count?: number) => void;
  guardianEnabled: boolean;
  toggleGuardian: () => void;
}

const SentinelContext = createContext<SentinelContextType | undefined>(undefined);

const THRESHOLD_ELEVATED = 3;
const THRESHOLD_DANGER = 5;

interface ScopedSentinelState {
  accountId: string | null;
  guardianEnabled: boolean;
  tradeTimestamps: number[];
  alertHistory: OvertradingAlert[];
  coolDownEndAt: number;
}

const getSentinelStorageKey = (accountId: string) => `ts_acct_${accountId}_sentinel`;

const loadSentinelStateForAccount = (accountId: string | null): ScopedSentinelState => {
  if (!accountId) {
    return {
      accountId: null,
      guardianEnabled: true,
      tradeTimestamps: [],
      alertHistory: [],
      coolDownEndAt: 0,
    };
  }

  try {
    const raw = localStorage.getItem(getSentinelStorageKey(accountId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        accountId,
        guardianEnabled: typeof parsed.guardianEnabled === 'boolean' ? parsed.guardianEnabled : true,
        tradeTimestamps: Array.isArray(parsed.tradeTimestamps) ? parsed.tradeTimestamps : [],
        alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : [],
        coolDownEndAt: typeof parsed.coolDownEndAt === 'number' ? parsed.coolDownEndAt : 0,
      };
    }
  } catch {
    // Fall back to fresh sentinel state
  }

  return {
    accountId,
    guardianEnabled: true,
    tradeTimestamps: [],
    alertHistory: [],
    coolDownEndAt: 0,
  };
};

export const SentinelProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const activeAccountId = user?.id || null;

  const [sentinelState, setSentinelState] = useState<ScopedSentinelState>(() =>
    loadSentinelStateForAccount(activeAccountId)
  );
  const [activeAlert, setActiveAlert] = useState<OvertradingAlert | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Reset modal alert and swap strictly to new account's sentinel storage on account switch/creation
  useEffect(() => {
    setActiveAlert(null);
    setSentinelState(loadSentinelStateForAccount(activeAccountId));
  }, [activeAccountId]);

  // Persist strictly under the owning account key
  useEffect(() => {
    if (!sentinelState.accountId) return;
    const { guardianEnabled, tradeTimestamps, alertHistory, coolDownEndAt } = sentinelState;
    localStorage.setItem(
      getSentinelStorageKey(sentinelState.accountId),
      JSON.stringify({ guardianEnabled, tradeTimestamps, alertHistory, coolDownEndAt })
    );
  }, [sentinelState]);

  // Cool-down countdown ticker
  const coolDownSecondsRemaining =
    sentinelState.coolDownEndAt > nowMs
      ? Math.max(0, Math.ceil((sentinelState.coolDownEndAt - nowMs) / 1000))
      : 0;

  useEffect(() => {
    if (sentinelState.coolDownEndAt <= Date.now()) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= sentinelState.coolDownEndAt) {
        setSentinelState(prev => ({ ...prev, coolDownEndAt: 0 }));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [sentinelState.coolDownEndAt]);

  // Calculate trades in last 15 minutes
  const now = Date.now();
  const fifteenMinutesAgo = now - 15 * 60 * 1000;
  const recent15m = sentinelState.tradeTimestamps.filter(t => t >= fifteenMinutesAgo).length;

  // Determine threat level
  let threatLevel: 'NORMAL' | 'ELEVATED' | 'DANGER' = 'NORMAL';
  if (recent15m >= THRESHOLD_DANGER) {
    threatLevel = 'DANGER';
  } else if (recent15m >= THRESHOLD_ELEVATED) {
    threatLevel = 'ELEVATED';
  }

  // Calculate trader emotional discipline score (0 - 100)
  const disciplineScore = Math.max(10, Math.min(100, 100 - (recent15m * 14)));

  const buildAlert = useCallback((tradeCount: number, brokerApp?: string): OvertradingAlert => {
    soundEffects.playWarningSound();
    const newAlert: OvertradingAlert = {
      id: `alert-${Date.now()}`,
      timestamp: Date.now(),
      level: 'DANGER',
      tradeCount15m: tradeCount,
      message: brokerApp
        ? `🚨 OVERTRADING ALERT from ${brokerApp}! You executed ${tradeCount} trades in the last 15 minutes. High emotional churning detected. Take a pause!`
        : `🚨 CRITICAL OVERTRADING DETECTED! ${tradeCount} trades executed in under 15 minutes. Stop revenge trading and protect your capital!`,
      brokerApp,
      acknowledged: false
    };

    // Send native browser notification if granted
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('TradeSense Sentinel: Overtrading Alert!', {
          body: newAlert.message,
          icon: '/favicon.ico'
        });
      } catch {
        // Notification permission or mobile handler
      }
    }

    return newAlert;
  }, []);

  const registerTrade = useCallback((order: Order) => {
    const currentNow = Date.now();
    let triggered: OvertradingAlert | null = null;

    setSentinelState(prev => {
      if (!prev.guardianEnabled) return prev;
      const updated = [...prev.tradeTimestamps, currentNow];
      const recentWindow = updated.filter(t => t >= currentNow - 15 * 60 * 1000);

      let nextHistory = prev.alertHistory;
      if (recentWindow.length >= THRESHOLD_DANGER) {
        triggered = buildAlert(recentWindow.length, order.source !== 'TradeSense' ? order.source : undefined);
        nextHistory = [triggered, ...prev.alertHistory];
      }

      return {
        ...prev,
        tradeTimestamps: updated,
        alertHistory: nextHistory,
      };
    });

    if (triggered) {
      setActiveAlert(triggered);
    }
  }, [buildAlert]);

  // Simulate incoming rapid scalp trades from external apps like Angel One or Groww
  const simulateExternalBrokerTrade = (broker: 'Angel One' | 'Groww' | 'Zerodha', count: number = 3) => {
    const currentNow = Date.now();
    const newTimestamps: number[] = [];
    for (let i = 0; i < count; i++) {
      newTimestamps.push(currentNow - i * 15000);
    }

    let triggered: OvertradingAlert | null = null;
    setSentinelState(prev => {
      const combined = [...prev.tradeTimestamps, ...newTimestamps];
      const recentWindow = combined.filter(t => t >= currentNow - 15 * 60 * 1000);
      let nextHistory = prev.alertHistory;
      if (recentWindow.length >= THRESHOLD_DANGER) {
        triggered = buildAlert(recentWindow.length, broker);
        nextHistory = [triggered, ...prev.alertHistory];
      }
      return {
        ...prev,
        tradeTimestamps: combined,
        alertHistory: nextHistory,
      };
    });

    if (triggered) {
      setActiveAlert(triggered);
    }
  };

  const startCoolDown = (minutes: number = 5) => {
    const current = Date.now();
    setNowMs(current);
    setSentinelState(prev => ({
      ...prev,
      coolDownEndAt: current + minutes * 60 * 1000,
    }));
    if (activeAlert) {
      setActiveAlert(null);
    }
  };

  const stopCoolDown = () => {
    setSentinelState(prev => ({ ...prev, coolDownEndAt: 0 }));
  };

  const dismissAlert = () => {
    setActiveAlert(null);
  };

  const acknowledgeAllAlerts = useCallback(() => {
    setSentinelState(prev => ({
      ...prev,
      alertHistory: prev.alertHistory.map(a => ({ ...a, acknowledged: true })),
    }));
  }, []);

  const clearAlertHistory = useCallback(() => {
    setSentinelState(prev => ({ ...prev, alertHistory: [] }));
  }, []);

  const toggleGuardian = () => {
    setSentinelState(prev => ({ ...prev, guardianEnabled: !prev.guardianEnabled }));
  };

  const unreadAlertCount = sentinelState.alertHistory.filter(a => !a.acknowledged).length;

  return (
    <SentinelContext.Provider
      value={{
        activeAlert,
        alertHistory: sentinelState.alertHistory,
        unreadAlertCount,
        recentTradeCount15m: recent15m,
        threatLevel,
        disciplineScore,
        coolDownActive: coolDownSecondsRemaining > 0,
        coolDownSecondsRemaining,
        startCoolDown,
        stopCoolDown,
        dismissAlert,
        acknowledgeAllAlerts,
        clearAlertHistory,
        registerTrade,
        simulateExternalBrokerTrade,
        guardianEnabled: sentinelState.guardianEnabled,
        toggleGuardian
      }}
    >
      {children}
    </SentinelContext.Provider>
  );
};

export const useSentinel = (): SentinelContextType => {
  const context = useContext(SentinelContext);
  if (!context) {
    throw new Error('useSentinel must be used within a SentinelProvider');
  }
  return context;
};
