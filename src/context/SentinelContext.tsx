import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import {
  AlertPreferences,
  Order,
  OrderBracket,
  OvertradingAlert,
  PriceTargetAlert,
} from '../types';
import { soundEffects } from '../utils/audioAlerts';
import { useAuth } from './AuthContext';
import { useMarketData } from './MarketDataContext';
import { useTrading } from './TradingContext';

export interface FlatByCloseStatus {
  isWindowActive: boolean;
  isMarketOpen: boolean;
  cutoffLabel: string;
  currentIST: string;
  minutesToCutoff: number;
  minutesToClose: number;
  openPositionsCount: number;
}

interface PushSmartAlertInput {
  key?: string;
  level: 'INFO' | 'WARNING' | 'DANGER';
  message: string;
  category?: OvertradingAlert['category'];
  brokerApp?: string;
  soundType?: 'warning' | 'buy' | 'sell' | 'none';
}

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
  // Feature 3: Smart Price & Flat-by-Close Alerts
  alertPrefs: AlertPreferences;
  updateAlertPrefs: (patch: Partial<AlertPreferences>) => void;
  priceTargets: PriceTargetAlert[];
  addPriceTarget: (symbol: string, targetPrice: number, direction: 'ABOVE' | 'BELOW') => void;
  removePriceTarget: (id: string) => void;
  orderBrackets: Record<string, OrderBracket>;
  saveOrderBracket: (bracket: OrderBracket) => void;
  pushSmartAlert: (opts: PushSmartAlertInput) => void;
  flatByCloseStatus: FlatByCloseStatus;
}

const SentinelContext = createContext<SentinelContextType | undefined>(undefined);

const THRESHOLD_ELEVATED = 3;
const THRESHOLD_DANGER = 5;

const DEFAULT_ALERT_PREFS: AlertPreferences = {
  priceAlertsEnabled: true,
  flatByCloseEnabled: true,
  squareOffMinutesBeforeClose: 15,
};

interface ScopedSentinelState {
  accountId: string | null;
  guardianEnabled: boolean;
  tradeTimestamps: number[];
  alertHistory: OvertradingAlert[];
  coolDownEndAt: number;
  alertPrefs: AlertPreferences;
  priceTargets: PriceTargetAlert[];
  orderBrackets: Record<string, OrderBracket>;
  firedKeys: string[];
}

const getSentinelStorageKey = (accountId: string) => `ts_acct_${accountId}_sentinel`;

const getISTClockInfo = (date: Date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const pick = (type: string) => Number(parts.find(p => p.type === type)?.value || 0);
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  const hour = pick('hour');
  const minute = pick('minute');

  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const currentIST = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} IST`;
  const totalMinutes = hour * 60 + minute;

  return { dateKey, hour, minute, totalMinutes, currentIST };
};

const loadSentinelStateForAccount = (accountId: string | null): ScopedSentinelState => {
  const freshBase: ScopedSentinelState = {
    accountId,
    guardianEnabled: true,
    tradeTimestamps: [],
    alertHistory: [],
    coolDownEndAt: 0,
    alertPrefs: { ...DEFAULT_ALERT_PREFS },
    priceTargets: [],
    orderBrackets: {},
    firedKeys: [],
  };

  if (!accountId) {
    return { ...freshBase, accountId: null };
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
        alertPrefs: {
          priceAlertsEnabled:
            typeof parsed.alertPrefs?.priceAlertsEnabled === 'boolean' ? parsed.alertPrefs.priceAlertsEnabled : true,
          flatByCloseEnabled:
            typeof parsed.alertPrefs?.flatByCloseEnabled === 'boolean' ? parsed.alertPrefs.flatByCloseEnabled : true,
          squareOffMinutesBeforeClose:
            parsed.alertPrefs?.squareOffMinutesBeforeClose === 5 ||
            parsed.alertPrefs?.squareOffMinutesBeforeClose === 10 ||
            parsed.alertPrefs?.squareOffMinutesBeforeClose === 15
              ? parsed.alertPrefs.squareOffMinutesBeforeClose
              : 15,
        },
        priceTargets: Array.isArray(parsed.priceTargets) ? parsed.priceTargets : [],
        orderBrackets:
          parsed.orderBrackets && typeof parsed.orderBrackets === 'object' ? parsed.orderBrackets : {},
        firedKeys: Array.isArray(parsed.firedKeys) ? parsed.firedKeys.slice(-80) : [],
      };
    }
  } catch {
    // Fall back to fresh sentinel state
  }

  return freshBase;
};

export const SentinelProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { stocks, marketStatus, tickCounter } = useMarketData();
  const { positions } = useTrading();
  const activeAccountId = user?.id || null;

  const [sentinelState, setSentinelState] = useState<ScopedSentinelState>(() =>
    loadSentinelStateForAccount(activeAccountId)
  );
  const [activeAlert, setActiveAlert] = useState<OvertradingAlert | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [clockTick, setClockTick] = useState<number>(0);

  // Reset modal alert and swap strictly to new account's sentinel storage on account switch/creation
  useEffect(() => {
    setActiveAlert(null);
    setSentinelState(loadSentinelStateForAccount(activeAccountId));
  }, [activeAccountId]);

  // Persist strictly under the owning account key
  useEffect(() => {
    if (!sentinelState.accountId) return;
    const {
      guardianEnabled,
      tradeTimestamps,
      alertHistory,
      coolDownEndAt,
      alertPrefs,
      priceTargets,
      orderBrackets,
      firedKeys,
    } = sentinelState;
    localStorage.setItem(
      getSentinelStorageKey(sentinelState.accountId),
      JSON.stringify({
        guardianEnabled,
        tradeTimestamps,
        alertHistory,
        coolDownEndAt,
        alertPrefs,
        priceTargets,
        orderBrackets,
        firedKeys,
      })
    );
  }, [sentinelState]);

  // Real 15s wall-clock ticker for Flat-by-Close timing even when stock feed is idle
  useEffect(() => {
    const id = setInterval(() => setClockTick(c => c + 1), 15000);
    return () => clearInterval(id);
  }, []);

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

  const updateAlertPrefs = useCallback((patch: Partial<AlertPreferences>) => {
    setSentinelState(prev => ({
      ...prev,
      alertPrefs: { ...prev.alertPrefs, ...patch },
    }));
  }, []);

  const addPriceTarget = useCallback(
    (symbol: string, targetPrice: number, direction: 'ABOVE' | 'BELOW') => {
      const cleanSym = symbol.trim().toUpperCase();
      if (!cleanSym || !Number.isFinite(targetPrice) || targetPrice <= 0) return;
      const newAlert: PriceTargetAlert = {
        id: `pt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        symbol: cleanSym,
        targetPrice: parseFloat(targetPrice.toFixed(2)),
        direction,
        triggered: false,
        createdAt: Date.now(),
      };
      setSentinelState(prev => ({
        ...prev,
        priceTargets: [newAlert, ...prev.priceTargets],
      }));
    },
    []
  );

  const removePriceTarget = useCallback((id: string) => {
    setSentinelState(prev => ({
      ...prev,
      priceTargets: prev.priceTargets.filter(t => t.id !== id),
    }));
  }, []);

  const saveOrderBracket = useCallback((bracket: OrderBracket) => {
    const cleanSym = bracket.symbol.trim().toUpperCase();
    if (!cleanSym) return;
    setSentinelState(prev => ({
      ...prev,
      orderBrackets: {
        ...prev.orderBrackets,
        [cleanSym]: { ...bracket, symbol: cleanSym, updatedAt: Date.now() },
      },
    }));
  }, []);

  const pushSmartAlert = useCallback(
    (opts: PushSmartAlertInput) => {
      if (user?.notificationsEnabled === false) return;

      setSentinelState(prev => {
        if (opts.key && prev.firedKeys.includes(opts.key)) {
          return prev;
        }

        if (opts.soundType === 'warning') soundEffects.playWarningSound();
        else if (opts.soundType === 'buy') soundEffects.playBuySound();
        else if (opts.soundType === 'sell') soundEffects.playSellSound();

        const recentCount = prev.tradeTimestamps.filter(t => t >= Date.now() - 15 * 60 * 1000).length;
        const item: OvertradingAlert = {
          id: `smart-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: Date.now(),
          level: opts.level,
          tradeCount15m: recentCount,
          message: opts.message,
          brokerApp: opts.brokerApp,
          category: opts.category || 'SYSTEM',
          acknowledged: false,
        };

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('TradeSense Pro Alert', {
              body: opts.message,
              icon: '/favicon.ico',
            });
          } catch {}
        }

        const nextKeys = opts.key ? [...prev.firedKeys.slice(-79), opts.key] : prev.firedKeys;
        return {
          ...prev,
          firedKeys: nextKeys,
          alertHistory: [item, ...prev.alertHistory.slice(0, 49)],
        };
      });
    },
    [user?.notificationsEnabled]
  );

  // Real-Time Evaluator: Smart Price Targets, Position SL/Target Proximity, & Flat-by-Close Square-Off Window
  const istClock = getISTClockInfo();
  const closeMinutes = 15 * 60 + 30; // 15:30 IST
  const cutoffMinutes = closeMinutes - sentinelState.alertPrefs.squareOffMinutesBeforeClose;
  const cutoffHour = Math.floor(cutoffMinutes / 60);
  const cutoffMin = cutoffMinutes % 60;
  const cutoffLabel = `${String(cutoffHour > 12 ? cutoffHour - 12 : cutoffHour).padStart(2, '0')}:${String(cutoffMin).padStart(2, '0')} PM`;

  const flatByCloseStatus: FlatByCloseStatus = {
    isWindowActive:
      marketStatus.isOpen &&
      istClock.totalMinutes >= cutoffMinutes &&
      istClock.totalMinutes < closeMinutes,
    isMarketOpen: marketStatus.isOpen,
    cutoffLabel,
    currentIST: istClock.currentIST,
    minutesToCutoff: Math.max(0, cutoffMinutes - istClock.totalMinutes),
    minutesToClose: Math.max(0, closeMinutes - istClock.totalMinutes),
    openPositionsCount: positions.length,
  };

  useEffect(() => {
    if (user?.notificationsEnabled === false) return;

    const { dateKey, totalMinutes, currentIST } = getISTClockInfo();
    const { alertPrefs, priceTargets, orderBrackets } = sentinelState;

    // 1. Check Flat-by-Close intraday square-off window using real IST clock + calendar
    if (
      alertPrefs.flatByCloseEnabled &&
      marketStatus.isOpen &&
      positions.length > 0 &&
      totalMinutes >= cutoffMinutes &&
      totalMinutes < closeMinutes
    ) {
      const minsLeft = Math.max(1, closeMinutes - totalMinutes);
      pushSmartAlert({
        key: `${dateKey}:FLAT_BY_CLOSE:${alertPrefs.squareOffMinutesBeforeClose}`,
        level: 'WARNING',
        category: 'FLAT_BY_CLOSE',
        soundType: 'warning',
        message: `⏰ Flat-by-Close Warning (${currentIST}): ${positions.length} open position${
          positions.length === 1 ? '' : 's'
        } held with ${minsLeft}m left before 03:30 PM NSE close.`,
      });
    }

    // 2. Check Smart Price Alerts (Custom Watchlist Targets + Open Holding SL/Target Proximity + ±3.5% Moves)
    if (alertPrefs.priceAlertsEnabled && stocks.length > 0) {
      const stockMap = new Map(stocks.map(s => [s.symbol.toUpperCase(), s]));

      // Custom price target triggers
      const triggeredIds: string[] = [];
      for (const target of priceTargets) {
        if (target.triggered) continue;
        const live = stockMap.get(target.symbol.toUpperCase());
        if (!live) continue;

        const crossed =
          (target.direction === 'ABOVE' && live.currentPrice >= target.targetPrice) ||
          (target.direction === 'BELOW' && live.currentPrice <= target.targetPrice);

        if (crossed) {
          triggeredIds.push(target.id);
          pushSmartAlert({
            key: `PT:${target.id}`,
            level: 'INFO',
            category: 'PRICE_TARGET',
            soundType: 'buy',
            message: `🎯 Price Alert (${live.symbol}): Crossed ${
              target.direction === 'ABOVE' ? 'above' : 'below'
            } ₹${target.targetPrice.toFixed(2)} (Live: ₹${live.currentPrice.toFixed(2)}).`,
          });
        }
      }

      if (triggeredIds.length > 0) {
        setSentinelState(prev => ({
          ...prev,
          priceTargets: prev.priceTargets.map(pt =>
            triggeredIds.includes(pt.id) ? { ...pt, triggered: true } : pt
          ),
        }));
      }

      // Open holding Stop-Loss / Target proximity & volatility check
      for (const pos of positions) {
        const sym = pos.symbol.toUpperCase();
        const live = stockMap.get(sym);
        if (!live) continue;

        const bracket = orderBrackets[sym];
        if (bracket) {
          if (bracket.stopLoss > 0 && live.currentPrice <= bracket.stopLoss * 1.0035) {
            const breached = live.currentPrice <= bracket.stopLoss;
            pushSmartAlert({
              key: `${dateKey}:BRACKET_SL:${sym}:${bracket.stopLoss}`,
              level: 'DANGER',
              category: 'BRACKET',
              soundType: 'warning',
              message: `🛑 ${breached ? 'Stop-Loss Triggered' : 'Stop-Loss Proximity'}: ${sym} at ₹${live.currentPrice.toFixed(
                2
              )} (SL ₹${bracket.stopLoss.toFixed(2)}). Manage holding risk.`,
            });
          } else if (bracket.targetPrice > 0 && live.currentPrice >= bracket.targetPrice * 0.9965) {
            const reached = live.currentPrice >= bracket.targetPrice;
            pushSmartAlert({
              key: `${dateKey}:BRACKET_TP:${sym}:${bracket.targetPrice}`,
              level: 'INFO',
              category: 'BRACKET',
              soundType: 'sell',
              message: `✅ ${reached ? 'Target Reached' : 'Near Target'}: ${sym} at ₹${live.currentPrice.toFixed(
                2
              )} (Target ₹${bracket.targetPrice.toFixed(2)}). Consider trailing or booking profit.`,
            });
          }
        }

        if (Math.abs(live.changePercent) >= 3.5) {
          const up = live.changePercent > 0;
          pushSmartAlert({
            key: `${dateKey}:SWING:${sym}:${up ? 'UP' : 'DN'}`,
            level: up ? 'INFO' : 'WARNING',
            category: 'PRICE_TARGET',
            soundType: 'none',
            message: `${up ? '📈' : '📉'} High Volatility on Held Stock (${sym}): ${
              up ? '+' : ''
            }${live.changePercent.toFixed(2)}% today at ₹${live.currentPrice.toFixed(2)}.`,
          });
        }
      }
    }
  }, [
    stocks,
    positions,
    marketStatus.isOpen,
    tickCounter,
    clockTick,
    user?.notificationsEnabled,
    sentinelState.alertPrefs,
    sentinelState.priceTargets,
    sentinelState.orderBrackets,
    cutoffMinutes,
    pushSmartAlert,
  ]);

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
        toggleGuardian,
        alertPrefs: sentinelState.alertPrefs,
        updateAlertPrefs,
        priceTargets: sentinelState.priceTargets,
        addPriceTarget,
        removePriceTarget,
        orderBrackets: sentinelState.orderBrackets,
        saveOrderBracket,
        pushSmartAlert,
        flatByCloseStatus,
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
