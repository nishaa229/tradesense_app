import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { Position, Order, UserPortfolio, OrderMode } from '../types';
import { soundEffects } from '../utils/audioAlerts';
import { useAuth } from './AuthContext';
import {
  apiClearOrders,
  apiExecuteTrade,
  apiFetchTradingAccount,
  apiResetBalance,
  apiSyncTradingAccount,
} from '../services/tradingApi';

interface TradingContextType {
  portfolio: UserPortfolio;
  positions: Position[];
  orders: Order[];
  buyStock: (symbol: string, stockName: string, quantity: number, price: number, mode?: OrderMode, source?: 'TradeSense' | 'Angel One' | 'Groww' | 'Zerodha') => { success: boolean; message: string };
  sellStock: (symbol: string, quantity: number, price: number, mode?: OrderMode, source?: 'TradeSense' | 'Angel One' | 'Groww' | 'Zerodha') => { success: boolean; message: string };
  resetBalance: () => void;
  updateLivePrices: (priceMap: Record<string, number>) => void;
  clearHistory: () => void;
  onTradeExecutedCallback?: (order: Order) => void;
  setTradeCallback: (cb: (order: Order) => void) => void;
}

const DEFAULT_INITIAL_BALANCE = 100000;

interface ScopedTradingState {
  accountId: string | null;
  cashBalance: number;
  positions: Position[];
  orders: Order[];
  resetCount: number;
}

const getTradingStorageKey = (accountId: string) => `ts_acct_${accountId}_trading`;

const loadTradingStateForAccount = (accountId: string | null): ScopedTradingState => {
  if (!accountId) {
    return {
      accountId: null,
      cashBalance: DEFAULT_INITIAL_BALANCE,
      positions: [],
      orders: [],
      resetCount: 0,
    };
  }

  try {
    const raw = localStorage.getItem(getTradingStorageKey(accountId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        accountId,
        cashBalance: typeof parsed.cashBalance === 'number' && Number.isFinite(parsed.cashBalance)
          ? parsed.cashBalance
          : DEFAULT_INITIAL_BALANCE,
        positions: Array.isArray(parsed.positions) ? parsed.positions : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        resetCount: typeof parsed.resetCount === 'number' ? parsed.resetCount : 0,
      };
    }
  } catch {
    // Fall back cleanly to fresh account defaults
  }

  // Brand-new account or first visit: completely clean ₹1,00,000 balance, zero holdings, zero orders
  return {
    accountId,
    cashBalance: DEFAULT_INITIAL_BALANCE,
    positions: [],
    orders: [],
    resetCount: 0,
  };
};

const TradingContext = createContext<TradingContextType | undefined>(undefined);

export const TradingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const activeAccountId = user?.id || null;

  const [accountState, setAccountState] = useState<ScopedTradingState>(() =>
    loadTradingStateForAccount(activeAccountId)
  );
  const [tradeCallback, setTradeCallbackState] = useState<((order: Order) => void) | undefined>();
  const mutatedAccountRef = useRef<{ accountId: string | null; dirty: boolean }>({
    accountId: activeAccountId,
    dirty: false,
  });
  const hydratedAccountRef = useRef<string | null>(null);
  const mutationVersionRef = useRef<number>(0);
  const syncedVersionRef = useRef<number>(0);

  // Swap immediately to isolated state whenever active account changes, then hydrate from MongoDB API
  useEffect(() => {
    const localSnapshot = loadTradingStateForAccount(activeAccountId);
    mutatedAccountRef.current = { accountId: activeAccountId, dirty: false };
    hydratedAccountRef.current = null;
    mutationVersionRef.current = 0;
    syncedVersionRef.current = 0;
    setAccountState(localSnapshot);

    if (!activeAccountId) return;

    let cancelled = false;
    const currentUserMeta = user
      ? { name: user.name, email: user.email, isGuest: user.isGuest }
      : undefined;

    (async () => {
      try {
        const res = await apiFetchTradingAccount(activeAccountId);
        if (cancelled || !res.ok || !res.account) return;
        if (mutatedAccountRef.current.accountId !== activeAccountId || mutatedAccountRef.current.dirty) {
          return;
        }

        const remote = res.account;
        const remoteHasData =
          remote.cashBalance !== DEFAULT_INITIAL_BALANCE ||
          (remote.positions && remote.positions.length > 0) ||
          (remote.orders && remote.orders.length > 0) ||
          (remote.resetCount || 0) > 0;
        const localHasData =
          localSnapshot.cashBalance !== DEFAULT_INITIAL_BALANCE ||
          localSnapshot.positions.length > 0 ||
          localSnapshot.orders.length > 0 ||
          localSnapshot.resetCount > 0;

        if (remoteHasData || !localHasData) {
          setAccountState({
            accountId: activeAccountId,
            cashBalance: remote.cashBalance,
            positions: Array.isArray(remote.positions) ? remote.positions : [],
            orders: Array.isArray(remote.orders) ? remote.orders : [],
            resetCount: typeof remote.resetCount === 'number' ? remote.resetCount : 0,
          });

          // Attach latest userMeta on fresh account creation in MongoDB
          if (!remote.userMeta?.email && currentUserMeta) {
            void apiSyncTradingAccount(activeAccountId, {
              cashBalance: remote.cashBalance,
              positions: remote.positions || [],
              orders: remote.orders || [],
              resetCount: remote.resetCount || 0,
              userMeta: currentUserMeta,
            });
          }
        } else {
          // Hydrate MongoDB from offline local state if user traded while server was disconnected
          const offlineVer = ++mutationVersionRef.current;
          void apiSyncTradingAccount(activeAccountId, {
            cashBalance: localSnapshot.cashBalance,
            positions: localSnapshot.positions,
            orders: localSnapshot.orders,
            resetCount: localSnapshot.resetCount,
            userMeta: currentUserMeta,
          }).then((syncRes) => {
            if (syncRes.ok) {
              syncedVersionRef.current = Math.max(syncedVersionRef.current, offlineVer);
            }
          });
        }
      } finally {
        if (!cancelled) {
          hydratedAccountRef.current = activeAccountId;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeAccountId]);

  // Persist strictly to this state's owning account key so previous user state never leaks
  useEffect(() => {
    if (!accountState.accountId) return;
    const { cashBalance, positions, orders, resetCount } = accountState;
    localStorage.setItem(
      getTradingStorageKey(accountState.accountId),
      JSON.stringify({ cashBalance, positions, orders, resetCount })
    );
  }, [accountState]);

  // Real-time auto-persistence to MongoDB Atlas (400ms debounce avoids API spam on rapid updates)
  useEffect(() => {
    if (!activeAccountId) return;
    if (accountState.accountId !== activeAccountId) return;
    if (hydratedAccountRef.current !== activeAccountId) return;
    if (mutationVersionRef.current <= syncedVersionRef.current) return;

    const timer = setTimeout(() => {
      if (mutationVersionRef.current <= syncedVersionRef.current) return;
      const syncVer = mutationVersionRef.current;
      void apiSyncTradingAccount(activeAccountId, {
        cashBalance: accountState.cashBalance,
        positions: accountState.positions,
        orders: accountState.orders,
        resetCount: accountState.resetCount,
        userMeta: user ? { name: user.name, email: user.email, isGuest: user.isGuest } : undefined,
      }).then((res) => {
        if (res.ok) {
          syncedVersionRef.current = Math.max(syncedVersionRef.current, syncVer);
        }
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [
    activeAccountId,
    accountState.accountId,
    accountState.cashBalance,
    accountState.positions,
    accountState.orders,
    accountState.resetCount,
    user,
  ]);

  const { cashBalance, positions, orders, resetCount } = accountState;

  // Update current values and unrealized P&L when prices move
  const updateLivePrices = (priceMap: Record<string, number>) => {
    mutatedAccountRef.current = { accountId: activeAccountId, dirty: true };
    setAccountState(prev => {
      let changed = false;
      const updatedPositions = prev.positions.map(pos => {
        const livePrice = priceMap[pos.symbol];
        if (livePrice && livePrice !== pos.currentPrice) {
          changed = true;
          const currentValue = livePrice * pos.quantity;
          const unrealizedPnL = currentValue - pos.investedAmount;
          const unrealizedPnLPercent = pos.investedAmount > 0 ? (unrealizedPnL / pos.investedAmount) * 100 : 0;
          return {
            ...pos,
            currentPrice: livePrice,
            currentValue: parseFloat(currentValue.toFixed(2)),
            unrealizedPnL: parseFloat(unrealizedPnL.toFixed(2)),
            unrealizedPnLPercent: parseFloat(unrealizedPnLPercent.toFixed(2)),
          };
        }
        return pos;
      });
      return changed ? { ...prev, positions: updatedPositions } : prev;
    });
  };

  // 1. BUY STOCK EXECUTION
  const buyStock = (
    symbol: string,
    stockName: string,
    quantity: number,
    price: number,
    mode: OrderMode = 'MARKET',
    source: 'TradeSense' | 'Angel One' | 'Groww' | 'Zerodha' = 'TradeSense'
  ) => {
    if (quantity <= 0 || price <= 0) {
      return { success: false, message: 'Invalid quantity or price' };
    }

    const totalCost = quantity * price;

    if (totalCost > cashBalance) {
      return {
        success: false,
        message: `Insufficient Funds! Required: ₹${totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}, Available: ₹${cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
      };
    }

    // Create Order Record
    const newOrder: Order = {
      id: `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol,
      stockName,
      type: 'BUY',
      mode,
      quantity,
      price,
      totalAmount: parseFloat(totalCost.toFixed(2)),
      timestamp: Date.now(),
      source
    };

    mutatedAccountRef.current = { accountId: activeAccountId, dirty: true };
    const buyVer = ++mutationVersionRef.current;
    setAccountState(prev => {
      const nextCash = parseFloat(Math.max(0, prev.cashBalance - totalCost).toFixed(2));
      const existingIndex = prev.positions.findIndex(p => p.symbol === symbol);
      let nextPositions: Position[];

      if (existingIndex >= 0) {
        const existing = prev.positions[existingIndex];
        const newTotalQty = existing.quantity + quantity;
        const newTotalInvested = existing.investedAmount + totalCost;
        const newAvgPrice = newTotalInvested / newTotalQty;
        const newCurrentValue = newTotalQty * price;
        const newUnrealized = newCurrentValue - newTotalInvested;

        nextPositions = [...prev.positions];
        nextPositions[existingIndex] = {
          ...existing,
          quantity: newTotalQty,
          averagePrice: parseFloat(newAvgPrice.toFixed(2)),
          currentPrice: price,
          investedAmount: parseFloat(newTotalInvested.toFixed(2)),
          currentValue: parseFloat(newCurrentValue.toFixed(2)),
          unrealizedPnL: parseFloat(newUnrealized.toFixed(2)),
          unrealizedPnLPercent: parseFloat(((newUnrealized / newTotalInvested) * 100).toFixed(2))
        };
      } else {
        const newPos: Position = {
          symbol,
          stockName,
          quantity,
          averagePrice: price,
          currentPrice: price,
          investedAmount: parseFloat(totalCost.toFixed(2)),
          currentValue: parseFloat(totalCost.toFixed(2)),
          unrealizedPnL: 0,
          unrealizedPnLPercent: 0
        };
        nextPositions = [...prev.positions, newPos];
      }

      return {
        ...prev,
        cashBalance: nextCash,
        positions: nextPositions,
        orders: [newOrder, ...prev.orders],
      };
    });

    soundEffects.playBuySound();

    if (activeAccountId) {
      void apiExecuteTrade(activeAccountId, {
        orderId: newOrder.id,
        symbol,
        stockName,
        type: 'BUY',
        mode,
        quantity,
        price,
        timestamp: newOrder.timestamp,
        source,
        userMeta: user ? { name: user.name, email: user.email, isGuest: user.isGuest } : undefined,
      }).then((res) => {
        if (res.ok) {
          syncedVersionRef.current = Math.max(syncedVersionRef.current, buyVer);
        }
      });
    }

    if (tradeCallback) {
      tradeCallback(newOrder);
    }

    return {
      success: true,
      message: `Successfully BOUGHT ${quantity} shares of ${symbol} at ₹${price.toFixed(2)}`
    };
  };

  // 2. SELL STOCK EXECUTION
  const sellStock = (
    symbol: string,
    quantity: number,
    price: number,
    mode: OrderMode = 'MARKET',
    source: 'TradeSense' | 'Angel One' | 'Groww' | 'Zerodha' = 'TradeSense'
  ) => {
    const existing = positions.find(p => p.symbol === symbol);

    if (!existing || existing.quantity < quantity) {
      return {
        success: false,
        message: `Insufficient Shares! You currently hold ${existing ? existing.quantity : 0} shares of ${symbol}`
      };
    }

    const saleAmount = quantity * price;
    const costBasis = existing.averagePrice * quantity;
    const realizedGainLoss = saleAmount - costBasis;

    // Create Order Record with realized P&L
    const newOrder: Order = {
      id: `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol,
      stockName: existing.stockName,
      type: 'SELL',
      mode,
      quantity,
      price,
      totalAmount: parseFloat(saleAmount.toFixed(2)),
      timestamp: Date.now(),
      realizedPnL: parseFloat(realizedGainLoss.toFixed(2)),
      source
    };

    mutatedAccountRef.current = { accountId: activeAccountId, dirty: true };
    const sellVer = ++mutationVersionRef.current;
    setAccountState(prev => {
      const idx = prev.positions.findIndex(p => p.symbol === symbol);
      if (idx === -1) return prev;

      const pos = prev.positions[idx];
      const remainingQty = pos.quantity - quantity;
      let nextPositions: Position[];

      if (remainingQty <= 0) {
        nextPositions = prev.positions.filter(p => p.symbol !== symbol);
      } else {
        const remainingInvested = Math.max(0.01, pos.investedAmount - pos.averagePrice * quantity);
        const currentVal = remainingQty * price;
        const unPnL = currentVal - remainingInvested;

        nextPositions = [...prev.positions];
        nextPositions[idx] = {
          ...pos,
          quantity: remainingQty,
          investedAmount: parseFloat(remainingInvested.toFixed(2)),
          currentPrice: price,
          currentValue: parseFloat(currentVal.toFixed(2)),
          unrealizedPnL: parseFloat(unPnL.toFixed(2)),
          unrealizedPnLPercent: parseFloat(((unPnL / remainingInvested) * 100).toFixed(2))
        };
      }

      return {
        ...prev,
        cashBalance: parseFloat((prev.cashBalance + saleAmount).toFixed(2)),
        positions: nextPositions,
        orders: [newOrder, ...prev.orders],
      };
    });

    soundEffects.playSellSound();

    if (activeAccountId) {
      void apiExecuteTrade(activeAccountId, {
        orderId: newOrder.id,
        symbol,
        stockName: existing.stockName,
        type: 'SELL',
        mode,
        quantity,
        price,
        timestamp: newOrder.timestamp,
        source,
        userMeta: user ? { name: user.name, email: user.email, isGuest: user.isGuest } : undefined,
      }).then((res) => {
        if (res.ok) {
          syncedVersionRef.current = Math.max(syncedVersionRef.current, sellVer);
        }
      });
    }

    if (tradeCallback) {
      tradeCallback(newOrder);
    }

    return {
      success: true,
      message: `Successfully SOLD ${quantity} shares of ${symbol} at ₹${price.toFixed(2)}. P&L: ${realizedGainLoss >= 0 ? '+' : ''}₹${realizedGainLoss.toFixed(2)}`
    };
  };

  // 3. RESET BALANCE ONLY (HISTORY PRESERVED FOR ACTIVE ACCOUNT)
  const resetBalance = () => {
    mutatedAccountRef.current = { accountId: activeAccountId, dirty: true };
    const resetVer = ++mutationVersionRef.current;
    setAccountState(prev => ({
      ...prev,
      cashBalance: DEFAULT_INITIAL_BALANCE,
      positions: [],
      resetCount: prev.resetCount + 1,
    }));
    soundEffects.playResetSound();
    if (activeAccountId) {
      void apiResetBalance(activeAccountId).then((res) => {
        if (res.ok) {
          syncedVersionRef.current = Math.max(syncedVersionRef.current, resetVer);
        }
      });
    }
  };

  const clearHistory = () => {
    mutatedAccountRef.current = { accountId: activeAccountId, dirty: true };
    const clearVer = ++mutationVersionRef.current;
    setAccountState(prev => ({
      ...prev,
      orders: [],
    }));
    if (activeAccountId) {
      void apiClearOrders(activeAccountId).then((res) => {
        if (res.ok) {
          syncedVersionRef.current = Math.max(syncedVersionRef.current, clearVer);
        }
      });
    }
  };

  const setTradeCallback = (cb: (order: Order) => void) => {
    setTradeCallbackState(() => cb);
  };

  // Portfolio calculations
  const totalInvested = positions.reduce((acc, p) => acc + p.investedAmount, 0);
  const totalCurrentValue = positions.reduce((acc, p) => acc + p.currentValue, 0);
  const totalUnrealizedPnL = totalCurrentValue - totalInvested;

  const totalRealizedPnL = orders
    .filter(o => o.type === 'SELL' && o.realizedPnL !== undefined)
    .reduce((acc, o) => acc + (o.realizedPnL || 0), 0);

  const winningTrades = orders.filter(o => o.type === 'SELL' && (o.realizedPnL || 0) > 0).length;
  const losingTrades = orders.filter(o => o.type === 'SELL' && (o.realizedPnL || 0) < 0).length;

  const portfolio: UserPortfolio = {
    cashBalance,
    initialBalance: DEFAULT_INITIAL_BALANCE,
    totalInvested: parseFloat(totalInvested.toFixed(2)),
    totalCurrentValue: parseFloat(totalCurrentValue.toFixed(2)),
    totalUnrealizedPnL: parseFloat(totalUnrealizedPnL.toFixed(2)),
    totalRealizedPnL: parseFloat(totalRealizedPnL.toFixed(2)),
    totalTradesCount: orders.length,
    winningTrades,
    losingTrades,
    resetCount
  };

  return (
    <TradingContext.Provider
      value={{
        portfolio,
        positions,
        orders,
        buyStock,
        sellStock,
        resetBalance,
        updateLivePrices,
        clearHistory,
        setTradeCallback
      }}
    >
      {children}
    </TradingContext.Provider>
  );
};

export const useTrading = (): TradingContextType => {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
};
