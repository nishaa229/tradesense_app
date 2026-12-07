import React, { useState } from 'react';
import { Stock } from '../../types';
import { useMarketData } from '../../context/MarketDataContext';
import { LiveChart } from './LiveChart';
import { OrderPanel } from './OrderPanel';
import { DepthOrderBook } from './DepthOrderBook';
import { CompanyForensicCard } from './CompanyForensicCard';
import {
  BarChart2,
  TrendingUp,
  TrendingDown,
  Search,
  Maximize2,
  Sliders,
} from 'lucide-react';

interface MobileStockOverviewProps {
  stock: Stock;
  companionStock?: Stock;
  onSelectStock: (symbol: string) => void;
  onOpenSearch: () => void;
}

export const MobileStockOverview: React.FC<MobileStockOverviewProps> = ({
  stock,
  companionStock,
  onSelectStock,
  onOpenSearch,
}) => {
  const { isRealMarketHours, marketStatus } = useMarketData();
  const [showFullChart, setShowFullChart] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'DEPTH' | 'FORENSIC'>('OVERVIEW');

  const isPositive = stock.change >= 0;

  const dayRange = stock.dayHigh - stock.dayLow || 1;
  const dayPositionPct = Math.min(
    Math.max(((stock.currentPrice - stock.dayLow) / dayRange) * 100, 0),
    100
  );

  const week52Range = stock.week52High - stock.week52Low || 1;
  const week52PositionPct = Math.min(
    Math.max(((stock.currentPrice - stock.week52Low) / week52Range) * 100, 0),
    100
  );

  return (
    <div className="space-y-3 pb-4">
      {/* 1. Top 2-Stock Quick Switcher + Search */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
          <div className="px-3 py-1.5 rounded-full text-xs font-bold font-mono bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center gap-1.5 shadow-sm shrink-0">
            <span>{stock.symbol}</span>
            <span className="text-[11px] opacity-85">₹{stock.currentPrice.toFixed(1)}</span>
          </div>

          {companionStock && companionStock.symbol.toUpperCase() !== stock.symbol.toUpperCase() && (
            <button
              onClick={() => onSelectStock(companionStock.symbol)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold font-mono ts-nav-dock text-[var(--ts-text-primary)] flex items-center gap-1.5 shrink-0 active:scale-95 transition"
            >
              <span>{companionStock.symbol}</span>
              <span className="text-[11px] text-[var(--ts-text-secondary)]">₹{companionStock.currentPrice.toFixed(1)}</span>
            </button>
          )}
        </div>

        <button
          onClick={onOpenSearch}
          className="px-3 py-1.5 rounded-full text-xs font-semibold ts-nav-dock text-[var(--ts-text-primary)] flex items-center gap-1.5 shrink-0 active:scale-95 transition"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>
      </div>

      {/* 2. Stock Digits Summary Card */}
      <div className="ts-card rounded-[20px] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center font-bold text-xs shrink-0">
              {stock.symbol.substring(0, 2)}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[var(--ts-text-primary)] text-base tracking-tight font-mono">
                  {stock.symbol}
                </span>
                <span className="text-[9px] bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-bold px-2 py-0.5 rounded-full font-mono">
                  {stock.exchange}
                </span>
              </div>
              <div className="text-xs text-[var(--ts-text-secondary)] truncate max-w-[190px] mt-0.5">
                {stock.name}
              </div>
            </div>
          </div>

          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0 border"
            style={{
              backgroundColor: isRealMarketHours ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
              color: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)',
              borderColor: isRealMarketHours ? 'var(--ts-profit-border)' : 'var(--ts-loss-border)',
            }}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${isRealMarketHours ? 'animate-pulse' : ''}`}
              style={{ backgroundColor: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
            />
            <span>{isRealMarketHours ? 'NSE Live' : 'Closed'}</span>
          </span>
        </div>

        {/* Big Live Digits */}
        <div className="flex items-baseline gap-2.5 pt-0.5">
          <span className="text-3xl font-bold text-[var(--ts-text-primary)] font-mono tracking-tight">
            ₹{stock.currentPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span
            className="text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-0.5 font-mono"
            style={{
              backgroundColor: isPositive ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
              color: isPositive ? 'var(--ts-profit)' : 'var(--ts-loss)',
            }}
          >
            {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            <span>
              {isPositive ? '+' : ''}
              {stock.change.toFixed(2)} ({isPositive ? '+' : ''}
              {stock.changePercent.toFixed(2)}%)
            </span>
          </span>
        </div>

        {!isRealMarketHours && (
          <div className="py-1.5 px-3 rounded-full bg-[var(--ts-bg-surface-muted)] text-[11px] text-[var(--ts-text-secondary)] flex items-center justify-between">
            <span className="truncate">
              <strong className="text-[var(--ts-text-primary)]">NSE Closed:</strong>{' '}
              {marketStatus?.holidayName || 'Off-Hours'}
            </span>
            <span className="font-mono text-[10px] shrink-0">Opens 09:15 AM</span>
          </div>
        )}

        {/* 3. Hero Obsidian Full Chart Launcher (Exact VIDEO 1 contrast card) */}
        <button
          onClick={() => setShowFullChart(true)}
          className="w-full py-3 px-4 rounded-2xl ts-hero-card flex items-center justify-between transition active:scale-[0.98]"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white">
              <BarChart2 className="w-4 h-4" />
            </div>
            <div className="text-left">
              <div className="text-white font-bold text-xs flex items-center gap-1.5">
                <span>View Full Interactive Chart</span>
                <span className="text-[9px] bg-white text-[#040606] font-bold px-1.5 py-0.2 rounded-full font-mono">
                  PRO
                </span>
              </div>
              <div className="text-[10px] text-[var(--ts-text-on-hero-muted)]">
                1M • 5M • 15M • 1D • Candlesticks • SMA(14)
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-mono bg-white text-[#040606] font-bold px-3 py-1 rounded-full">
            <span>Open</span>
            <Maximize2 className="w-3 h-3" />
          </div>
        </button>
      </div>

      {/* 4. Digits & Range Performance */}
      <div className="ts-card rounded-[20px] p-4 space-y-3">
        <div className="text-xs font-bold text-[var(--ts-text-primary)] flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
          <span>Price Performance & Metrics</span>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-[var(--ts-text-secondary)]">
            <span>Low: <strong className="text-[var(--ts-text-primary)]">₹{stock.dayLow.toFixed(2)}</strong></span>
            <span>High: <strong className="text-[var(--ts-text-primary)]">₹{stock.dayHigh.toFixed(2)}</strong></span>
          </div>
          <div className="h-2 w-full bg-[var(--ts-track-bg)] rounded-full overflow-hidden">
            <div
              style={{ width: `${dayPositionPct}%`, backgroundColor: 'var(--ts-track-fill)' }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-[var(--ts-text-secondary)]">
            <span>52W Low: <strong className="text-[var(--ts-text-primary)]">₹{stock.week52Low.toFixed(2)}</strong></span>
            <span>52W High: <strong className="text-[var(--ts-text-primary)]">₹{stock.week52High.toFixed(2)}</strong></span>
          </div>
          <div className="h-2 w-full bg-[var(--ts-track-bg)] rounded-full overflow-hidden">
            <div
              style={{ width: `${week52PositionPct}%`, backgroundColor: 'var(--ts-track-fill)' }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
            <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase">Prev Close</div>
            <div className="font-bold text-[var(--ts-text-primary)] mt-0.5">₹{stock.previousClose.toFixed(2)}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
            <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase">Open</div>
            <div className="font-bold text-[var(--ts-text-primary)] mt-0.5">
              ₹{(stock.candles[0]?.open || stock.previousClose).toFixed(2)}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
            <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase">Volume</div>
            <div className="font-bold text-[var(--ts-text-primary)] mt-0.5">
              {(stock.volume / 1000000).toFixed(2)}M
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
            <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase">Mkt Cap</div>
            <div className="font-bold text-[var(--ts-text-primary)] mt-0.5 truncate">{stock.marketCap}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
            <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase">P/E Ratio</div>
            <div className="font-bold text-[var(--ts-text-primary)] mt-0.5">{stock.peRatio}x</div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
            <div className="text-[10px] text-[var(--ts-text-secondary)] uppercase">52W Range</div>
            <div className="font-bold text-[var(--ts-text-primary)] mt-0.5 truncate">
              {stock.week52Low}-{stock.week52High}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Segmented Switcher: Order vs Depth vs Audit */}
      <div className="ts-nav-dock p-1 rounded-full grid grid-cols-3 gap-1 text-center font-semibold text-xs">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`py-2 rounded-full transition ${activeTab === 'OVERVIEW'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
            }`}
        >
          Place Order
        </button>

        <button
          onClick={() => setActiveTab('DEPTH')}
          className={`py-2 rounded-full transition ${activeTab === 'DEPTH'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
            }`}
        >
          Market Depth
        </button>

        <button
          onClick={() => setActiveTab('FORENSIC')}
          className={`py-2 rounded-full transition ${activeTab === 'FORENSIC'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
            }`}
        >
          Audit
        </button>
      </div>

      {activeTab === 'OVERVIEW' && (
        <div className="ts-enter">
          <OrderPanel stock={stock} />
        </div>
      )}

      {activeTab === 'DEPTH' && (
        <div className="ts-enter">
          <DepthOrderBook stock={stock} />
        </div>
      )}

      {activeTab === 'FORENSIC' && (
        <div className="ts-enter">
          <CompanyForensicCard stock={stock} />
        </div>
      )}

      {showFullChart && (
        <LiveChart
          stock={stock}
          isModal={true}
          onClose={() => setShowFullChart(false)}
        />
      )}
    </div>
  );
};
