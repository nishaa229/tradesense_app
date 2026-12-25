import React, { useState, useEffect, useMemo } from 'react';
import { Stock } from '../../types';
import { Search, TrendingUp, TrendingDown, Layers, Globe, Loader2, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { searchAllIndianStocks, fetchStockAsEntity, YahooSearchResultItem } from '../../services/yfinanceService';
import { useMarketData } from '../../context/MarketDataContext';

interface StockSelectorProps {
  stocks: Stock[];
  selectedStock: Stock;
  onSelectStock: (symbol: string) => void;
}

export const StockSelector: React.FC<StockSelectorProps> = ({
  stocks,
  selectedStock,
  onSelectStock,
}) => {
  const { addOrSelectDynamicStock, isRealMarketHours, isQuoteReady } = useMarketData();
  const [search, setSearch] = useState<string>('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [isSearchingOnline, setIsSearchingOnline] = useState<boolean>(false);
  const [onlineResults, setOnlineResults] = useState<YahooSearchResultItem[]>([]);
  const [isAddingStock, setIsAddingStock] = useState<string | null>(null);
  const [showAllStocks, setShowAllStocks] = useState<boolean>(false);

  const sectors = [
    'ALL',
    'Automobile',
    'Energy & Oil',
    'Banking & Financial',
    'Information Tech',
    'FMCG & Consumer',
    'Metals & Mining',
    'Healthcare & Pharma',
    'Infrastructure',
    'Telecommunication',
  ];

  const filteredStocks = useMemo(() => {
    return stocks.filter(s => {
      const matchesSearch =
        s.symbol.toLowerCase().includes(search.toLowerCase()) ||
        s.name.toLowerCase().includes(search.toLowerCase());
      const matchesSector = selectedSector === 'ALL' || s.sector.includes(selectedSector);
      return matchesSearch && matchesSector;
    });
  }, [stocks, search, selectedSector]);

  const isDefaultTwoOnly = search.trim() === '' && selectedSector === 'ALL' && !showAllStocks;

  const displayStocks = useMemo(() => {
    if (!isDefaultTwoOnly) {
      return filteredStocks;
    }

    const defaultCompanionSymbol =
      selectedStock.symbol.toUpperCase() === 'TATAMOTORS' ? 'RELIANCE' : 'TATAMOTORS';
    const companionStock =
      stocks.find(s => s.symbol.toUpperCase() === defaultCompanionSymbol) ||
      stocks.find(s => s.symbol.toUpperCase() !== selectedStock.symbol.toUpperCase()) ||
      stocks[0];

    const result = [selectedStock];
    if (companionStock && companionStock.symbol.toUpperCase() !== selectedStock.symbol.toUpperCase()) {
      result.push(companionStock);
    }
    return result;
  }, [isDefaultTwoOnly, filteredStocks, selectedStock, stocks]);

  useEffect(() => {
    const query = search.trim();
    if (query.length < 2) {
      setOnlineResults([]);
      setIsSearchingOnline(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingOnline(true);
      try {
        const results = await searchAllIndianStocks(query);
        const existingSymbols = new Set(stocks.map(s => s.symbol.toUpperCase()));
        const uniqueOnline = results.filter(r => !existingSymbols.has(r.symbol.toUpperCase()));
        setOnlineResults(uniqueOnline);
      } catch {
        setOnlineResults([]);
      } finally {
        setIsSearchingOnline(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [search, stocks]);

  const handleSelectLocalStock = (symbol: string) => {
    onSelectStock(symbol);
    if (search.trim()) {
      setSearch('');
    }
  };

  const handleSelectOnlineItem = async (item: YahooSearchResultItem) => {
    setIsAddingStock(item.symbol);
    try {
      const stockEntity = await fetchStockAsEntity(item);
      addOrSelectDynamicStock(stockEntity);
      setSearch('');
      setOnlineResults([]);
    } catch (err) {
      console.error('Failed to add dynamic stock:', err);
    } finally {
      setIsAddingStock(null);
    }
  };

  return (
    <div className="ts-card rounded-[20px] overflow-hidden flex flex-col h-full">
      {/* Header & Search */}
      <div className="p-3.5 border-b border-[var(--ts-border-subtle)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ts-text-primary)] tracking-tight">
            <Layers className="w-4 h-4 text-[var(--ts-text-secondary)]" />
            <span>Watchlist</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-semibold">
              {isDefaultTwoOnly ? `2 / ${stocks.length}` : `${displayStocks.length}`}
            </span>
          </div>
          <span
            className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border flex items-center gap-1.5"
            style={{
              backgroundColor: isRealMarketHours ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
              color: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)',
              borderColor: isRealMarketHours ? 'var(--ts-profit-border)' : 'var(--ts-loss-border)',
            }}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isRealMarketHours ? 'animate-pulse' : ''}`}
              style={{ backgroundColor: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
            />
            {isRealMarketHours ? 'Live' : 'Closed'}
          </span>
        </div>

        {/* Search Input Pill */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search NSE/BSE (Tata, MRF, Suzlon)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full ts-input rounded-full pl-9 pr-9 py-2 text-xs"
          />
          {isSearchingOnline && (
            <Loader2 className="w-3.5 h-3.5 text-[var(--ts-text-secondary)] absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin" />
          )}
        </div>

        {/* 2-Company Default Toggle */}
        {search.trim() === '' && selectedSector === 'ALL' && (
          <div className="flex items-center justify-between text-[11px] px-1 text-[var(--ts-text-secondary)]">
            <span>{isDefaultTwoOnly ? '2 stocks pinned' : `All ${stocks.length} stocks`}</span>
            <button
              onClick={() => setShowAllStocks(prev => !prev)}
              className="text-[11px] font-semibold text-[var(--ts-text-primary)] hover:underline flex items-center gap-0.5"
            >
              {isDefaultTwoOnly ? (
                <>Show all ({stocks.length}) <ChevronDown className="w-3 h-3" /></>
              ) : (
                <>Show top 2 <ChevronUp className="w-3 h-3" /></>
              )}
            </button>
          </div>
        )}

        {/* Sector Filter Pills */}
        <div className="flex gap-1 overflow-x-auto pb-0.5 scrollbar-none">
          {sectors.map(sec => (
            <button
              key={sec}
              onClick={() => setSelectedSector(sec)}
              className={`px-2.5 py-1 rounded-full whitespace-nowrap text-[10px] font-semibold transition-all ${
                selectedSector === sec
                  ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                  : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* Stock List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--ts-border-subtle)] max-h-[520px]">
        {onlineResults.length > 0 && (
          <div className="p-2.5 bg-[var(--ts-bg-surface-muted)] border-b border-[var(--ts-border-subtle)] space-y-1.5">
            <div className="text-[10px] font-bold text-[var(--ts-text-secondary)] uppercase tracking-wider flex items-center gap-1.5 px-1">
              <Globe className="w-3 h-3" />
              <span>Market Discoveries ({onlineResults.length})</span>
            </div>
            <div className="space-y-1">
              {onlineResults.map(item => (
                <button
                  key={item.rawSymbol}
                  onClick={() => handleSelectOnlineItem(item)}
                  disabled={isAddingStock === item.symbol}
                  className="w-full p-2.5 rounded-2xl bg-[var(--ts-bg-surface)] border border-[var(--ts-border-subtle)] hover:border-[var(--ts-border-strong)] text-left transition flex items-center justify-between"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-[var(--ts-text-primary)] font-mono">{item.symbol}</span>
                      <span className="text-[9px] bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-bold px-1.5 py-0.2 rounded-full">
                        {item.exchange}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--ts-text-secondary)] truncate">{item.name}</div>
                  </div>
                  <div className="shrink-0">
                    {isAddingStock === item.symbol ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ts-text-secondary)]" />
                    ) : (
                      <span className="px-2.5 py-1 rounded-full ts-btn-primary text-[10px] font-bold flex items-center gap-1">
                        <Plus className="w-3 h-3" /> Select
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {displayStocks.map(stock => {
          const isSelected = stock.symbol.toUpperCase() === selectedStock.symbol.toUpperCase();
          const isPositive = stock.change >= 0;

          return (
            <button
              key={stock.symbol}
              onClick={() => handleSelectLocalStock(stock.symbol)}
              className={`w-full px-3.5 py-3 text-left transition-all flex items-center justify-between group ${
                isSelected
                  ? 'bg-[var(--ts-bg-surface-muted)] border-l-[3px] border-[var(--ts-pill-active-bg)]'
                  : 'hover:bg-[var(--ts-bg-surface-muted)]/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-mono font-bold text-[10px] shrink-0 ${
                    isSelected
                      ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
                      : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]'
                  }`}
                >
                  {stock.symbol.substring(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-xs tracking-tight text-[var(--ts-text-primary)]">
                      {stock.symbol}
                    </span>
                    <span className="text-[9px] text-[var(--ts-text-secondary)] font-mono bg-[var(--ts-pill-bg)] px-1.5 py-0.2 rounded-full">
                      {stock.exchange}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--ts-text-secondary)] truncate">{stock.name}</div>
                </div>
              </div>

              <div className="text-right shrink-0">
                {isDefaultTwoOnly && !isQuoteReady(stock.symbol) ? (
                  <div className="flex flex-col items-end gap-1 animate-pulse">
                    <div className="h-3.5 w-16 rounded-full bg-[var(--ts-pill-bg)]" />
                    <div className="h-3 w-12 rounded-full bg-[var(--ts-pill-bg)]" />
                  </div>
                ) : (
                  <>
                    <div className="font-mono font-bold text-xs text-[var(--ts-text-primary)]">
                      ₹{stock.currentPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div
                      className="text-[10px] font-mono font-bold flex items-center justify-end gap-0.5 mt-0.5 px-1.5 py-0.2 rounded-full"
                      style={{
                        backgroundColor: isPositive ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
                        color: isPositive ? 'var(--ts-profit)' : 'var(--ts-loss)',
                      }}
                    >
                      {isPositive ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                      <span>{isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%</span>
                    </div>
                  </>
                )}
              </div>
            </button>
          );
        })}

        {displayStocks.length === 0 && onlineResults.length === 0 && !isSearchingOnline && (
          <div className="p-6 text-center text-[var(--ts-text-secondary)] text-xs">
            No stocks matched &quot;{search}&quot;. Try searching Tata, Reliance, Infosys, etc.
          </div>
        )}
      </div>
    </div>
  );
};
