import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTrading } from '../../context/TradingContext';
import { useMarketData } from '../../context/MarketDataContext';
import { getSavedRiskPercent, savePreferredRiskPercent } from '../../utils/riskGuardrail';
import { Calculator, ShieldCheck, AlertTriangle, ArrowRight, Building2, TrendingUp, Compass, Search, ChevronDown, Check } from 'lucide-react';

export const RiskCalculator: React.FC = () => {
  const { portfolio } = useTrading();
  const { stocks, selectedStock, selectStock } = useMarketData();

  const [chosenSymbol, setChosenSymbol] = useState<string>(selectedStock?.symbol || 'TATAMOTORS');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const searchDropdownRef = useRef<HTMLDivElement | null>(null);

  const [entryPrice, setEntryPrice] = useState<number>(selectedStock ? selectedStock.currentPrice : 812.50);
  const [stopLossPrice, setStopLossPrice] = useState<number>(selectedStock ? parseFloat((selectedStock.currentPrice * 0.98).toFixed(2)) : 796.25);
  const [targetPrice, setTargetPrice] = useState<number>(selectedStock ? parseFloat((selectedStock.currentPrice * 1.05).toFixed(2)) : 853.10);
  const [riskPercent, setRiskPercent] = useState<number>(() => getSavedRiskPercent()); // Synced with OrderPanel Guardrail
  const [customQuantity, setCustomQuantity] = useState<number | null>(null); // Dynamic user-entered position size

  // Close search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchDropdownRef.current && !searchDropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter stocks by search query
  const filteredStocks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return stocks;
    return stocks.filter(s => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.sector.toLowerCase().includes(q));
  }, [stocks, searchQuery]);

  // When company is selected, update entry, stop-loss, and target
  const handleSelectCompany = (sym: string) => {
    setChosenSymbol(sym);
    selectStock(sym);
    setDropdownOpen(false);
    setSearchQuery('');
    const matched = stocks.find(s => s.symbol === sym);
    if (matched) {
      const livePrice = matched.currentPrice;
      setEntryPrice(livePrice);
      setStopLossPrice(parseFloat((livePrice * 0.98).toFixed(2))); // Default 2% SL
      setTargetPrice(parseFloat((livePrice * 1.05).toFixed(2)));   // Default 5% Target (1:2.5 Risk-Reward)
    }
  };

  const currentChosenStock = stocks.find(s => s.symbol === chosenSymbol) || stocks[0];

  // Keep live sync if current selected stock price updates
  useEffect(() => {
    const matched = stocks.find(s => s.symbol === chosenSymbol);
    if (matched && entryPrice === matched.previousClose) {
      setEntryPrice(matched.currentPrice);
    }
  }, [stocks]);

  const accountCapital = Math.max(1000, portfolio.cashBalance + portfolio.totalCurrentValue);
  const maxRiskCapital = (accountCapital * riskPercent) / 100;

  const perShareRisk = Math.max(0.1, Math.abs(entryPrice - stopLossPrice));
  const perShareReward = Math.max(0.1, Math.abs(targetPrice - entryPrice));

  const autoCalculatedQuantity = Math.max(1, Math.floor(maxRiskCapital / perShareRisk));
  const effectiveQuantity = customQuantity !== null && customQuantity > 0 ? customQuantity : autoCalculatedQuantity;
  const totalInvestmentRequired = effectiveQuantity * entryPrice;

  const actualRiskAmount = effectiveQuantity * perShareRisk;
  const actualRiskPercent = (actualRiskAmount / accountCapital) * 100;
  const actualRewardAmount = effectiveQuantity * perShareReward;

  const riskRewardRatio = (perShareReward / perShareRisk).toFixed(2);
  const isHealthyRatio = parseFloat(riskRewardRatio) >= 2.0;

  return (
    <div className="space-y-4">
      {/* Swiss Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
            Risk Calculator
          </h1>
          <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5">
            Configure entry, stop-loss, and risk tolerance to determine exact share sizing.
          </p>
        </div>
        <div className="ts-card rounded-full px-4 py-1.5 text-xs font-mono font-bold text-[var(--ts-text-primary)] w-fit">
          Total Capital: ₹{accountCapital.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
        </div>
      </div>

      {/* Main Card */}
      <div className="ts-card rounded-[20px] p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {/* Searchable Company Picker */}
          <div className="relative" ref={searchDropdownRef}>
            <label className="text-xs text-[var(--ts-text-secondary)] mb-1.5 font-semibold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Select Stock
            </label>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="w-full ts-input rounded-2xl p-2.5 text-xs text-left flex items-center justify-between"
            >
              <div className="truncate pr-1">
                <span className="font-bold font-mono text-[var(--ts-text-primary)]">
                  {currentChosenStock?.symbol}
                </span>
                <span className="text-[var(--ts-text-secondary)] text-[11px] ml-1.5 font-mono">
                  ₹{currentChosenStock?.currentPrice.toFixed(2)}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[var(--ts-text-secondary)] shrink-0 transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1.5 ts-card rounded-2xl shadow-2xl p-2 z-50 ts-enter space-y-2 min-w-[240px]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--ts-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search symbol..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    autoFocus
                    className="w-full ts-input rounded-full pl-8 pr-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-[var(--ts-border-subtle)] pr-1">
                  {filteredStocks.map(s => {
                    const isCur = s.symbol === chosenSymbol;
                    return (
                      <button
                        key={s.symbol}
                        type="button"
                        onClick={() => handleSelectCompany(s.symbol)}
                        className={`w-full py-2 px-2.5 text-left text-xs transition flex items-center justify-between rounded-xl ${
                          isCur
                            ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
                            : 'hover:bg-[var(--ts-bg-surface-muted)] text-[var(--ts-text-primary)]'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-bold font-mono flex items-center gap-1.5">
                            <span>{s.symbol}</span>
                            {isCur && <Check className="w-3 h-3" />}
                          </div>
                          <div className="text-[10px] opacity-75 truncate">{s.name}</div>
                        </div>
                        <div className="font-mono text-right font-semibold shrink-0">
                          ₹{s.currentPrice.toFixed(2)}
                        </div>
                      </button>
                    );
                  })}
                  {filteredStocks.length === 0 && (
                    <div className="py-4 text-center text-xs text-[var(--ts-text-secondary)]">
                      No matching stocks found.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Entry Price */}
          <div>
            <div className="flex justify-between items-center mb-1.5 text-xs">
              <span className="text-[var(--ts-text-secondary)] font-semibold">Entry Price (₹)</span>
              <span className="text-[10px] font-mono font-bold" style={{ color: 'var(--ts-profit)' }}>
                Live
              </span>
            </div>
            <input
              type="number"
              step="0.05"
              value={entryPrice}
              onChange={e => setEntryPrice(parseFloat(e.target.value) || 0)}
              className="w-full ts-input rounded-2xl p-2.5 text-xs font-mono font-semibold"
            />
          </div>

          {/* Stop Loss */}
          <div>
            <div className="flex justify-between items-center mb-1.5 text-xs">
              <span className="text-[var(--ts-text-secondary)] font-semibold">Stop-Loss (₹)</span>
              <button
                type="button"
                onClick={() => setStopLossPrice(parseFloat((entryPrice * 0.98).toFixed(2)))}
                className="text-[10px] font-mono font-bold hover:underline"
                style={{ color: 'var(--ts-loss)' }}
              >
                -2% Auto
              </button>
            </div>
            <input
              type="number"
              step="0.05"
              value={stopLossPrice}
              onChange={e => setStopLossPrice(parseFloat(e.target.value) || 0)}
              className="w-full ts-input rounded-2xl p-2.5 text-xs font-mono font-semibold"
              style={{ color: 'var(--ts-loss)' }}
            />
          </div>

          {/* Target Price */}
          <div>
            <div className="flex justify-between items-center mb-1.5 text-xs">
              <span className="text-[var(--ts-text-secondary)] font-semibold">Target Price (₹)</span>
              <button
                type="button"
                onClick={() => setTargetPrice(parseFloat((entryPrice * 1.05).toFixed(2)))}
                className="text-[10px] font-mono font-bold hover:underline"
                style={{ color: 'var(--ts-profit)' }}
              >
                +5% Auto
              </button>
            </div>
            <input
              type="number"
              step="0.05"
              value={targetPrice}
              onChange={e => setTargetPrice(parseFloat(e.target.value) || 0)}
              className="w-full ts-input rounded-2xl p-2.5 text-xs font-mono font-semibold"
              style={{ color: 'var(--ts-profit)' }}
            />
          </div>

          {/* Risk % */}
          <div>
            <label className="text-xs text-[var(--ts-text-secondary)] block mb-1.5 font-semibold">
              Max Risk %
            </label>
            <select
              value={riskPercent}
              onChange={e => {
                const nextPct = parseFloat(e.target.value);
                setRiskPercent(nextPct);
                savePreferredRiskPercent(nextPct);
              }}
              className="w-full ts-input rounded-2xl p-2.5 text-xs font-mono font-semibold cursor-pointer"
            >
              <option value={0.5}>0.5% (Ultra Safe)</option>
              <option value={1}>1% (Conservative)</option>
              <option value={2}>2% (Standard Pro)</option>
              <option value={3}>3% (Aggressive)</option>
              <option value={5}>5% (High Limit)</option>
            </select>
          </div>
        </div>

        {/* Output Cards (Card 1 Obsidian Hero + 2 Swiss Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          {/* Card 1: Obsidian Hero Position Size */}
          <div className="ts-hero-card rounded-[20px] p-4 space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-[11px] text-[var(--ts-text-on-hero-muted)] uppercase font-semibold">
                Position Size (Shares)
              </span>
              {customQuantity !== null && (
                <button
                  type="button"
                  onClick={() => setCustomQuantity(null)}
                  className="text-[10px] text-white hover:underline font-mono"
                >
                  Auto ({autoCalculatedQuantity})
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                value={customQuantity !== null ? customQuantity : autoCalculatedQuantity}
                onChange={e => {
                  const val = parseInt(e.target.value);
                  setCustomQuantity(isNaN(val) || val <= 0 ? 1 : val);
                }}
                className="w-full bg-[#111414] border border-white/15 rounded-xl px-3 py-1.5 text-xl font-bold font-mono text-white focus:outline-none focus:border-white/40"
              />
              <span className="text-xs text-[var(--ts-text-on-hero-muted)] font-mono shrink-0">qty</span>
            </div>

            <div className="text-[11px] text-[var(--ts-text-on-hero-muted)] font-mono">
              Capital Required:{' '}
              <span className="text-white font-bold">
                ₹{totalInvestmentRequired.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </span>
            </div>
          </div>

          {/* Card 2: Max Risk */}
          <div className="p-4 bg-[var(--ts-bg-surface-muted)] rounded-[20px] border border-[var(--ts-border-subtle)] space-y-1.5 flex flex-col justify-between">
            <div className="text-[11px] text-[var(--ts-text-secondary)] uppercase font-semibold">
              Risk If SL Hits
            </div>
            <div className="text-2xl font-bold font-mono" style={{ color: 'var(--ts-loss)' }}>
              -₹{actualRiskAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-[var(--ts-text-secondary)] font-mono">
              <span
                className="font-bold"
                style={{ color: actualRiskPercent > riskPercent ? 'var(--ts-loss)' : 'var(--ts-profit)' }}
              >
                {actualRiskPercent.toFixed(2)}%
              </span>{' '}
              of total capital
              {actualRiskPercent > riskPercent && (
                <span className="block text-[10px] font-semibold mt-0.5" style={{ color: 'var(--ts-loss)' }}>
                  Exceeds {riskPercent}% target risk limit!
                </span>
              )}
            </div>
          </div>

          {/* Card 3: Risk-to-Reward */}
          <div className="p-4 bg-[var(--ts-bg-surface-muted)] rounded-[20px] border border-[var(--ts-border-subtle)] space-y-1.5 flex flex-col justify-between">
            <div className="text-[11px] text-[var(--ts-text-secondary)] uppercase font-semibold">
              Risk-to-Reward Ratio
            </div>
            <div
              className="text-2xl font-bold font-mono"
              style={{ color: isHealthyRatio ? 'var(--ts-profit)' : '#D97706' }}
            >
              1 : {riskRewardRatio}
            </div>
            <div className="text-[11px] font-semibold">
              {isHealthyRatio ? (
                <span style={{ color: 'var(--ts-profit)' }}>Favorable Setup (≥ 1:2.0)</span>
              ) : (
                <span style={{ color: '#D97706' }}>Unfavorable (Target ≥ 1:2)</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
