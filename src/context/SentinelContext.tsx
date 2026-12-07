import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { OvertradingAlert, Order } from '../types';
import { soundEffects } from '../utils/audioAlerts';

interface SentinelContextType {
  activeAlert: OvertradingAlert | null;
  alertHistory: OvertradingAlert[];
  recentTradeCount15m: number;
  threatLevel: 'NORMAL' | 'ELEVATED' | 'DANGER';
  disciplineScore: number;
  coolDownActive: boolean;
  coolDownSecondsRemaining: number;
  startCoolDown: (minutes?: number) => void;
  stopCoolDown: () => void;
  dismissAlert: () => void;
  registerTrade: (order: Order) => void;
  simulateExternalBrokerTrade: (broker: 'Angel One' | 'Groww' | 'Zerodha', count?: number) => void;
  guardianEnabled: boolean;
  toggleGuardian: () => void;
}

const SentinelContext = createContext<SentinelContextType | undefined>(undefined);

const THRESHOLD_ELEVATED = 3;
const THRESHOLD_DANGER = 5;

export const SentinelProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [guardianEnabled, setGuardianEnabled] = useState<boolean>(true);
  const [tradeTimestamps, setTradeTimestamps] = useState<number[]>([]);
  const [activeAlert, setActiveAlert] = useState<OvertradingAlert | null>(null);
  const [alertHistory, setAlertHistory] = useState<OvertradingAlert[]>([]);
  const [coolDownSecondsRemaining, setCoolDownSecondsRemaining] = useState<number>(0);

  // Cool-down countdown timer
  useEffect(() => {
    if (coolDownSecondsRemaining <= 0) return;
    const interval = setInterval(() => {
      setCoolDownSecondsRemaining(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [coolDownSecondsRemaining]);

  // Calculate trades in last 15 minutes
  const now = Date.now();
  const fifteenMinutesAgo = now - 15 * 60 * 1000;
  const recent15m = tradeTimestamps.filter(t => t >= fifteenMinutesAgo).length;

  // Determine threat level
  let threatLevel: 'NORMAL' | 'ELEVATED' | 'DANGER' = 'NORMAL';
  if (recent15m >= THRESHOLD_DANGER) {
    threatLevel = 'DANGER';
  } else if (recent15m >= THRESHOLD_ELEVATED) {
    threatLevel = 'ELEVATED';
  }

  // Calculate trader emotional discipline score (0 - 100)
  const disciplineScore = Math.max(10, Math.min(100, 100 - (recent15m * 14)));

  const triggerAlert = useCallback((tradeCount: number, brokerApp?: string) => {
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

    setActiveAlert(newAlert);
    setAlertHistory(prev => [newAlert, ...prev]);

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
  }, []);

  const registerTrade = useCallback((order: Order) => {
    if (!guardianEnabled) return;

    const currentNow = Date.now();
    setTradeTimestamps(prev => {
      const updated = [...prev, currentNow];
      const recentWindow = updated.filter(t => t >= currentNow - 15 * 60 * 1000);

      if (recentWindow.length >= THRESHOLD_DANGER) {
        triggerAlert(recentWindow.length, order.source !== 'TradeSense' ? order.source : undefined);
      }
      return updated;
    });
  }, [guardianEnabled, triggerAlert]);

  // Simulate incoming rapid scalp trades from external apps like Angel One or Groww
  const simulateExternalBrokerTrade = (broker: 'Angel One' | 'Groww' | 'Zerodha', count: number = 3) => {
    const currentNow = Date.now();
    const newTimestamps: number[] = [];
    for (let i = 0; i < count; i++) {
      newTimestamps.push(currentNow - i * 15000);
    }

    setTradeTimestamps(prev => {
      const combined = [...prev, ...newTimestamps];
      const recentWindow = combined.filter(t => t >= currentNow - 15 * 60 * 1000);
      if (recentWindow.length >= THRESHOLD_DANGER) {
        triggerAlert(recentWindow.length, broker);
      }
      return combined;
    });
  };

  const startCoolDown = (minutes: number = 5) => {
    setCoolDownSecondsRemaining(minutes * 60);
    if (activeAlert) {
      setActiveAlert(null);
    }
  };

  const stopCoolDown = () => {
    setCoolDownSecondsRemaining(0);
  };

  const dismissAlert = () => {
    setActiveAlert(null);
  };

  const toggleGuardian = () => {
    setGuardianEnabled(prev => !prev);
  };

  return (
    <SentinelContext.Provider
      value={{
        activeAlert,
        alertHistory,
        recentTradeCount15m: recent15m,
        threatLevel,
        disciplineScore,
        coolDownActive: coolDownSecondsRemaining > 0,
        coolDownSecondsRemaining,
        startCoolDown,
        stopCoolDown,
        dismissAlert,
        registerTrade,
        simulateExternalBrokerTrade,
        guardianEnabled,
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
