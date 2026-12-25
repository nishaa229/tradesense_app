import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { Stock, Candle } from '../types';
import { INITIAL_STOCKS, INDICES } from '../data/mockStocks';
import { fetchLiveQuote, fetchLiveIndices, fetchStockAsEntity } from '../services/yfinanceService';
import { getIndianMarketStatus, IndianMarketStatus } from '../utils/indianMarketCalendar';
import { useAuth } from './AuthContext';
import { apiFetchWatchlist, apiSaveWatchlist } from '../services/tradingApi';

const INITIAL_SYMBOLS_SET = new Set(INITIAL_STOCKS.map(s => s.symbol.toUpperCase()));
const getWatchlistStorageKey = (accountId: string) => `ts_acct_${accountId}_watchlist`;

function loadLocalWatchlist(accountId: string | null): string[] {
  if (!accountId) return [];
  try {
    const raw = localStorage.getItem(getWatchlistStorageKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((s: unknown) => String(s).trim().toUpperCase()).filter(Boolean)));
  } catch {
    return [];
  }
}

interface MarketDataContextType {
  stocks: Stock[];
  selectedStock: Stock;
  selectStock: (symbol: string) => void;
  addOrSelectDynamicStock: (stock: Stock) => void;
  isQuoteReady: (symbol: string) => boolean;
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
  const { user } = useAuth();
  const activeAccountId = user?.id || null;

  const [stocks, setStocks] = useState<Stock[]>(INITIAL_STOCKS);
  const [customWatchlist, setCustomWatchlist] = useState<string[]>(() => loadLocalWatchlist(activeAccountId));
  const [selectedSymbol, setSelectedSymbol] = useState<string>('TATAMOTORS');
  const [isMarketLive, setIsMarketLive] = useState<boolean>(true);
  const [tickCounter, setTickCounter] = useState<number>(0);
  const [indices, setIndices] = useState(INDICES);
  const [marketStatus, setMarketStatus] = useState<IndianMarketStatus>(getIndianMarketStatus);
  const [readySymbols, setReadySymbols] = useState<Record<string, boolean>>({});

  const hydratedWatchlistRef = useRef<string | null>(null);
  const watchlistMutatedRef = useRef<boolean>(false);

  // Swap and hydrate custom watchlist whenever active account changes (isolated per account)
  useEffect(() => {
    const localSymbols = loadLocalWatchlist(activeAccountId);
    hydratedWatchlistRef.current = null;
    watchlistMutatedRef.current = false;
    setStocks(INITIAL_STOCKS);
    setCustomWatchlist(localSymbols);
    setSelectedSymbol(prev => (INITIAL_SYMBOLS_SET.has(prev.toUpperCase()) ? prev : 'TATAMOTORS'));

    if (!activeAccountId) return;

    let cancelled = false;

    const loadMissingEntities = async (symbols: string[]) => {
      const customOnly = symbols.filter(sym => !INITIAL_SYMBOLS_SET.has(sym.toUpperCase()));
      for (const sym of customOnly) {
        if (cancelled) return;
        try {
          const entity = await fetchStockAsEntity({
            symbol: sym,
            name: sym,
            exchange: 'NSE',
            type: 'EQUITY',
            rawSymbol: `${sym}.NS`,
          });
          if (cancelled) return;
          setStocks(prev => {
            if (prev.some(s => s.symbol.toUpperCase() === sym.toUpperCase())) return prev;
            return [entity, ...prev];
          });
        } catch {
          // Non-blocking fallback
        }
      }
    };

    (async () => {
      try {
        const res = await apiFetchWatchlist(activeAccountId);
        if (cancelled) return;
        const remoteSymbols = res.ok && Array.isArray(res.watchlist)
          ? Array.from(new Set(res.watchlist.map(s => String(s).trim().toUpperCase()).filter(Boolean)))
          : null;

        if (remoteSymbols && !watchlistMutatedRef.current) {
          if (remoteSymbols.length > 0 || localSymbols.length === 0) {
            setCustomWatchlist(remoteSymbols);
            localStorage.setItem(getWatchlistStorageKey(activeAccountId), JSON.stringify(remoteSymbols));
            void loadMissingEntities(remoteSymbols);
          } else {
            // Hydrate server from offline watchlist cache
            watchlistMutatedRef.current = true;
            void loadMissingEntities(localSymbols);
          }
        } else if (localSymbols.length > 0) {
          void loadMissingEntities(localSymbols);
        }
      } finally {
        if (!cancelled) {
          hydratedWatchlistRef.current = activeAccountId;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeAccountId]);

  // Persist custom watchlist locally and auto-sync to MongoDB (400ms debounce)
  useEffect(() => {
    if (!activeAccountId) return;
    localStorage.setItem(getWatchlistStorageKey(activeAccountId), JSON.stringify(customWatchlist));

    if (hydratedWatchlistRef.current !== activeAccountId || !watchlistMutatedRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      if (!watchlistMutatedRef.current) return;
      void apiSaveWatchlist(activeAccountId, customWatchlist).then((res) => {
        if (res.ok) {
          watchlistMutatedRef.current = false;
        }
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [activeAccountId, customWatchlist]);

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
    const normalizedSymbol = newStock.symbol.trim().toUpperCase();
    setStocks(prev => {
      const idx = prev.findIndex(s => s.symbol.toUpperCase() === normalizedSymbol);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...newStock };
        return copy;
      }
      return [newStock, ...prev];
    });
    if (!INITIAL_SYMBOLS_SET.has(normalizedSymbol)) {
      watchlistMutatedRef.current = true;
      setCustomWatchlist(prev => (prev.includes(normalizedSymbol) ? prev : [...prev, normalizedSymbol]));
    }
    setSelectedSymbol(newStock.symbol);
  }, []);

  const isQuoteReady = useCallback(
    (symbol: string) => Boolean(readySymbols[symbol.trim().toUpperCase()]),
    [readySymbols]
  );

  // Immediately fetch live quotes on mount for quick-select pinned stocks (TATAMOTORS & RELIANCE)
  useEffect(() => {
    let isCancelled = false;
    const prioritySymbols = ['TATAMOTORS', 'RELIANCE'];

    Promise.allSettled(
      prioritySymbols.map(async sym => {
        try {
          const live = await fetchLiveQuote(sym);
          if (isCancelled) return;
          if (live && live.currentPrice) {
            setStocks(prev =>
              prev.map(s =>
                s.symbol.toUpperCase() === sym
                  ? {
                      ...s,
                      currentPrice: live.currentPrice ?? s.currentPrice,
                      previousClose: live.previousClose ?? s.previousClose,
                      dayHigh: Math.max(s.dayHigh, live.dayHigh ?? s.dayHigh),
                      dayLow: Math.min(s.dayLow, live.dayLow ?? s.dayLow),
                      change: live.change ?? s.change,
                      changePercent: live.changePercent ?? s.changePercent,
                      volume: live.volume ?? s.volume,
                      candles: live.candles && live.candles.length > 0 ? live.candles : s.candles,
                    }
                  : s
              )
            );
          }
        } finally {
          if (!isCancelled) {
            setReadySymbols(prev => (prev[sym] ? prev : { ...prev, [sym]: true }));
          }
        }
      })
    );

    return () => {
      isCancelled = true;
    };
  }, []);

  // Fetch real-time live quotes & candles for selected stock from NSE/BSE feed
  useEffect(() => {
    let isCancelled = false;
    const symUpper = selectedSymbol.trim().toUpperCase();

    const fetchLive = async () => {
      try {
        const live = await fetchLiveQuote(selectedSymbol);
        if (isCancelled || !live || !live.currentPrice) return;

        setStocks(prev => prev.map(s => {
          if (s.symbol.toUpperCase() === symUpper) {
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
      } finally {
        if (!isCancelled) {
          setReadySymbols(prev => (prev[symUpper] ? prev : { ...prev, [symUpper]: true }));
        }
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
        isQuoteReady,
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
