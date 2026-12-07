import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Position, Order, UserPortfolio, OrderType, OrderMode } from '../types';
import { soundEffects } from '../utils/audioAlerts';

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

const TradingContext = createContext<TradingContextType | undefined>(undefined);

export const TradingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Load persisted state or set defaults
  const [cashBalance, setCashBalance] = useState<number>(() => {
    const saved = localStorage.getItem('ts_cash_balance');
    return saved !== null ? parseFloat(saved) : DEFAULT_INITIAL_BALANCE;
  });

  const [positions, setPositions] = useState<Position[]>(() => {
    const saved = localStorage.getItem('ts_positions');
    return saved ? JSON.parse(saved) : [];
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('ts_order_history');
    if (saved) return JSON.parse(saved);

    // Initial pre-filled demo history so the user immediately sees working analytics and post-mortem
    const now = Date.now();
    return [
      {
        id: 'ord-demo-1',
        symbol: 'TATAMOTORS',
        stockName: 'Tata Motors Ltd',
        type: 'BUY',
        mode: 'MARKET',
        quantity: 25,
        price: 792.00,
        totalAmount: 19800,
        timestamp: now - 3600 * 1000 * 24 * 2,
        source: 'TradeSense',
      },
      {
        id: 'ord-demo-2',
        symbol: 'TATAMOTORS',
        stockName: 'Tata Motors Ltd',
        type: 'SELL',
        mode: 'MARKET',
        quantity: 25,
        price: 810.00,
        totalAmount: 20250,
        realizedPnL: 450,
        timestamp: now - 3600 * 1000 * 24,
        source: 'TradeSense',
      },
      {
        id: 'ord-demo-3',
        symbol: 'RELIANCE',
        stockName: 'Reliance Industries Ltd',
        type: 'BUY',
        mode: 'MARKET',
        quantity: 10,
        price: 1310.00,
        totalAmount: 13100,
        timestamp: now - 3600 * 1000 * 48,
        source: 'Angel One',
      },
      {
        id: 'ord-demo-4',
        symbol: 'RELIANCE',
        stockName: 'Reliance Industries Ltd',
        type: 'SELL',
        mode: 'MARKET',
        quantity: 10,
        price: 1285.00,
        totalAmount: 12850,
        realizedPnL: -250,
        timestamp: now - 3600 * 1000 * 12,
        source: 'Angel One',
      }
    ];
  });

  const [resetCount, setResetCount] = useState<number>(() => {
    const saved = localStorage.getItem('ts_reset_count');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [tradeCallback, setTradeCallbackState] = useState<((order: Order) => void) | undefined>();

  // Persist state changes
  useEffect(() => {
    localStorage.setItem('ts_cash_balance', cashBalance.toString());
  }, [cashBalance]);

  useEffect(() => {
    localStorage.setItem('ts_positions', JSON.stringify(positions));
  }, [positions]);

  useEffect(() => {
    localStorage.setItem('ts_order_history', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('ts_reset_count', resetCount.toString());
  }, [resetCount]);

  // Update current values and unrealized P&L when prices move
  const updateLivePrices = (priceMap: Record<string, number>) => {
    setPositions(prevPositions => {
      let changed = false;
      const updated = prevPositions.map(pos => {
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
      return changed ? updated : prevPositions;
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

    // Deduct cash balance
    const newCash = cashBalance - totalCost;
    setCashBalance(parseFloat(newCash.toFixed(2)));

    // Update positions
    setPositions(prev => {
      const existingIndex = prev.findIndex(p => p.symbol === symbol);
      if (existingIndex >= 0) {
        const existing = prev[existingIndex];
        const newTotalQty = existing.quantity + quantity;
        const newTotalInvested = existing.investedAmount + totalCost;
        const newAvgPrice = newTotalInvested / newTotalQty;
        const newCurrentValue = newTotalQty * price;
        const newUnrealized = newCurrentValue - newTotalInvested;

        const updated = [...prev];
        updated[existingIndex] = {
          ...existing,
          quantity: newTotalQty,
          averagePrice: parseFloat(newAvgPrice.toFixed(2)),
          currentPrice: price,
          investedAmount: parseFloat(newTotalInvested.toFixed(2)),
          currentValue: parseFloat(newCurrentValue.toFixed(2)),
          unrealizedPnL: parseFloat(newUnrealized.toFixed(2)),
          unrealizedPnLPercent: parseFloat(((newUnrealized / newTotalInvested) * 100).toFixed(2))
        };
        return updated;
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
        return [...prev, newPos];
      }
    });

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

    setOrders(prev => [newOrder, ...prev]);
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

    // Credit cash balance with the gross sale proceeds
    const newCash = cashBalance + saleAmount;
    setCashBalance(parseFloat(newCash.toFixed(2)));

    // Update positions
    setPositions(prev => {
      const idx = prev.findIndex(p => p.symbol === symbol);
      if (idx === -1) return prev;

      const pos = prev[idx];
      const remainingQty = pos.quantity - quantity;

      if (remainingQty <= 0) {
        // Position completely closed
        return prev.filter(p => p.symbol !== symbol);
      } else {
        const remainingInvested = pos.investedAmount - costBasis;
        const currentVal = remainingQty * price;
        const unPnL = currentVal - remainingInvested;

        const updated = [...prev];
        updated[idx] = {
          ...pos,
          quantity: remainingQty,
          investedAmount: parseFloat(remainingInvested.toFixed(2)),
          currentPrice: price,
          currentValue: parseFloat(currentVal.toFixed(2)),
          unrealizedPnL: parseFloat(unPnL.toFixed(2)),
          unrealizedPnLPercent: parseFloat(((unPnL / remainingInvested) * 100).toFixed(2))
        };
        return updated;
      }
    });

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

    setOrders(prev => [newOrder, ...prev]);
    soundEffects.playSellSound();

    if (tradeCallback) {
      tradeCallback(newOrder);
    }

    return {
      success: true,
      message: `Successfully SOLD ${quantity} shares of ${symbol} at ₹${price.toFixed(2)}. P&L: ${realizedGainLoss >= 0 ? '+' : ''}₹${realizedGainLoss.toFixed(2)}`
    };
  };

  // 3. RESET BALANCE ONLY (HISTORY PRESERVED)
  const resetBalance = () => {
    setCashBalance(DEFAULT_INITIAL_BALANCE);
    setPositions([]);
    setResetCount(prev => prev + 1);
    soundEffects.playResetSound();
  };

  const clearHistory = () => {
    setOrders([]);
    localStorage.removeItem('ts_order_history');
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
