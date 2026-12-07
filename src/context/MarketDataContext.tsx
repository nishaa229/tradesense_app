import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { Stock, Candle } from '../types';
import { INITIAL_STOCKS, INDICES } from '../data/mockStocks';
import { fetchLiveQuote, fetchLiveIndices } from '../services/yfinanceService';
import { getIndianMarketStatus, IndianMarketStatus } from '../utils/indianMarketCalendar';

interface MarketDataContextType {
  stocks: Stock[];
  selectedStock: Stock;
  selectStock: (symbol: string) => void;
  addOrSelectDynamicStock: (stock: Stock) => void;
  indices: typeof INDICES;
  isMarketLive: boolean;
  toggleMarketLive: () => void;
  tickCounter: number;
  isRealMarketHours: boolean;
  marketStatusText: string;
  marketStatus: IndianMarketStatus;
}

const MarketDataContext = createContext<MarketDataContextType | undefined>(undefined);

export const MarketDataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [stocks, setStocks] = useState<Stock[]>(INITIAL_STOCKS);
  const [selectedSymbol, setSelectedSymbol] = useState<string>('TATAMOTORS');
  const [isMarketLive, setIsMarketLive] = useState<boolean>(true);
  const [tickCounter, setTickCounter] = useState<number>(0);
  const [indices, setIndices] = useState(INDICES);
  const [marketStatus, setMarketStatus] = useState<IndianMarketStatus>(getIndianMarketStatus);

  useEffect(() => {
    const timer = setInterval(() => {
      setMarketStatus(getIndianMarketStatus());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const selectStock = useCallback((symbol: string) => {
    setSelectedSymbol(symbol);
  }, []);

  const addOrSelectDynamicStock = useCallback((newStock: Stock) => {
    setStocks(prev => {
      const idx = prev.findIndex(s => s.symbol.toUpperCase() === newStock.symbol.toUpperCase());
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...newStock };
        return copy;
      }
      return [newStock, ...prev];
    });
    setSelectedSymbol(newStock.symbol);
  }, []);

  // Fetch real-time live quotes & candles for selected stock from NSE/BSE feed
  useEffect(() => {
    let isCancelled = false;

    const fetchLive = async () => {
      try {
        const live = await fetchLiveQuote(selectedSymbol);
        if (isCancelled || !live || !live.currentPrice) return;

        setStocks(prev => prev.map(s => {
          if (s.symbol.toUpperCase() === selectedSymbol.toUpperCase()) {
            return {
              ...s,
              currentPrice: live.currentPrice ?? s.currentPrice,
              previousClose: live.previousClose ?? s.previousClose,
              dayHigh: Math.max(s.dayHigh, live.dayHigh ?? s.dayHigh),
              dayLow: Math.min(s.dayLow, live.dayLow ?? s.dayLow),
              change: live.change ?? s.change,
              changePercent: live.changePercent ?? s.changePercent,
              volume: live.volume ?? s.volume,
              candles: (live.candles && live.candles.length > 0) ? live.candles : s.candles,
            };
          }
          return s;
        }));
      } catch {
        // Fallback to local data
      }
    };

    fetchLive();
    const interval = setInterval(fetchLive, 6000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [selectedSymbol]);

  // Round-robin background polling for watchlist stocks
  useEffect(() => {
    let isCancelled = false;
    let pointer = 0;

    const refreshWatchlistChunk = async () => {
      if (stocks.length === 0) return;
      const subset = stocks.slice(pointer, pointer + 3);
      pointer = (pointer + 3) % stocks.length;

      for (const st of subset) {
        if (st.symbol.toUpperCase() === selectedSymbol.toUpperCase()) continue;
        try {
          const live = await fetchLiveQuote(st.symbol);
          if (isCancelled || !live || !live.currentPrice) continue;
          setStocks(prev => prev.map(s => {
            if (s.symbol.toUpperCase() === st.symbol.toUpperCase()) {
              return {
                ...s,
                currentPrice: live.currentPrice ?? s.currentPrice,
                previousClose: live.previousClose ?? s.previousClose,
                dayHigh: Math.max(s.dayHigh, live.dayHigh ?? s.dayHigh),
                dayLow: Math.min(s.dayLow, live.dayLow ?? s.dayLow),
                change: live.change ?? s.change,
                changePercent: live.changePercent ?? s.changePercent,
                volume: live.volume ?? s.volume,
              };
            }
            return s;
          }));
        } catch {}
      }
    };

    const timer = setInterval(refreshWatchlistChunk, 5000);
    return () => {
      isCancelled = true;
      clearInterval(timer);
    };
  }, [stocks.length, selectedSymbol]);

  // Continuously fetch real-time live market indices (NIFTY 50, BANK NIFTY, SENSEX, INDIA VIX)
  useEffect(() => {
    let isCancelled = false;

    const syncLiveIndices = async () => {
      try {
        const liveIdx = await fetchLiveIndices();
        if (isCancelled || liveIdx.length === 0) return;
        setIndices(prev =>
          prev.map(existing => {
            const match = liveIdx.find(l => l.symbol === existing.symbol);
            return match ? { ...existing, ...match } : existing;
          })
        );
      } catch {}
    };

    syncLiveIndices();
    const timer = setInterval(syncLiveIndices, 15000);
    return () => {
      isCancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Live simulation tick engine - ONLY runs when Indian Market is open in real environment!
  useEffect(() => {
    // If real market is closed (holiday, weekend, pre/post-market), DO NOT TICK! Keep all prices & candles completely static.
    if (!marketStatus.isOpen || !isMarketLive) return;

    const interval = setInterval(() => {
      setTickCounter(c => c + 1);

      setStocks(prevStocks => {
        return prevStocks.map(stock => {
          // Tight order-book tick flutter (+-0.05 to +-0.15) anchored to exchange quote
          const spread = stock.currentPrice > 1000 ? 0.20 : 0.05;
          const delta = parseFloat(((Math.random() - 0.5) * spread).toFixed(2));
          const newPrice = Math.max(parseFloat((stock.currentPrice + delta).toFixed(2)), 1.0);

          const change = parseFloat((newPrice - stock.previousClose).toFixed(2));
          const changePercent = parseFloat(((change / stock.previousClose) * 100).toFixed(2));
          const dayHigh = Math.max(stock.dayHigh, newPrice);
          const dayLow = Math.min(stock.dayLow, newPrice);
          const volumeIncrement = Math.floor(Math.random() * 80) + 10;

          // Update last candle in-place or append new minute candle
          const now = Date.now();
          const lastCandle = stock.candles[stock.candles.length - 1];
          const isSameMinute = lastCandle && now - lastCandle.timestamp < 60000;

          let updatedCandles = [...stock.candles];
          if (isSameMinute) {
            const updatedLast: Candle = {
              ...lastCandle,
              close: newPrice,
              high: Math.max(lastCandle.high, newPrice),
              low: Math.min(lastCandle.low, newPrice),
              volume: lastCandle.volume + volumeIncrement
            };
            updatedCandles[updatedCandles.length - 1] = updatedLast;
          } else {
            const newCandleTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const newCandle: Candle = {
              time: newCandleTime,
              timestamp: now,
              open: stock.currentPrice,
              high: Math.max(stock.currentPrice, newPrice),
              low: Math.min(stock.currentPrice, newPrice),
              close: newPrice,
              volume: volumeIncrement
            };
            updatedCandles = [...updatedCandles.slice(1), newCandle];
          }

          return {
            ...stock,
            currentPrice: newPrice,
            change,
            changePercent,
            dayHigh,
            dayLow,
            volume: stock.volume + volumeIncrement,
            candles: updatedCandles
          };
        });
      });

      // Update indices with realistic minor fluctuations
      setIndices(prevIndices =>
        prevIndices.map(idx => {
          const delta = (Math.random() - 0.5) * (idx.price * 0.0001);
          const price = parseFloat((idx.price + delta).toFixed(2));
          return {
            ...idx,
            price,
            change: parseFloat((idx.change + delta).toFixed(2)),
          };
        })
      );
    }, 2000);

    return () => clearInterval(interval);
  }, [isMarketLive, marketStatus.isOpen]);

  const selectedStock = stocks.find(s => s.symbol === selectedSymbol) || stocks[0];

  const toggleMarketLive = () => setIsMarketLive(prev => !prev);

  return (
    <MarketDataContext.Provider
      value={{
        stocks,
        selectedStock,
        selectStock,
        addOrSelectDynamicStock,
        indices,
        isMarketLive,
        toggleMarketLive,
        tickCounter,
        isRealMarketHours: marketStatus.isOpen,
        marketStatusText: marketStatus.statusDescription,
        marketStatus,
      }}
    >
      {children}
    </MarketDataContext.Provider>
  );
};

export const useMarketData = (): MarketDataContextType => {
  const context = useContext(MarketDataContext);
  if (!context) {
    throw new Error('useMarketData must be used within a MarketDataProvider');
  }
  return context;
};
