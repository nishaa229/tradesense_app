import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Position, Order, UserPortfolio, OrderMode } from '../types';
import { soundEffects } from '../utils/audioAlerts';
import { useAuth } from './AuthContext';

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

  // Swap immediately to isolated state whenever active account changes (register/login/logout/switch)
  useEffect(() => {
    setAccountState(loadTradingStateForAccount(activeAccountId));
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

  const { cashBalance, positions, orders, resetCount } = accountState;

  // Update current values and unrealized P&L when prices move
  const updateLivePrices = (priceMap: Record<string, number>) => {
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
    setAccountState(prev => ({
      ...prev,
      cashBalance: DEFAULT_INITIAL_BALANCE,
      positions: [],
      resetCount: prev.resetCount + 1,
    }));
    soundEffects.playResetSound();
  };

  const clearHistory = () => {
    setAccountState(prev => ({
      ...prev,
      orders: [],
    }));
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
