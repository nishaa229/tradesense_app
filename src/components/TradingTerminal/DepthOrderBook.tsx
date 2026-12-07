import React, { useMemo } from 'react';
import { Stock } from '../../types';
import { useMarketData } from '../../context/MarketDataContext';

interface DepthOrderBookProps {
  stock: Stock;
}

export const DepthOrderBook: React.FC<DepthOrderBookProps> = ({ stock }) => {
  const { isRealMarketHours, marketStatus } = useMarketData();
  const current = stock.currentPrice;

  const { bids, asks, totalBidQty, totalAskQty } = useMemo(() => {
    const seed = Math.round(current * 10) % 500;
    const rnd = (offset: number) =>
      isRealMarketHours ? Math.floor(Math.random() * 800) : seed + offset * 120;

    const rawBids = [
      { price: current - 0.05, qty: rnd(1) + 200, orders: 4 },
      { price: current - 0.15, qty: rnd(2) + 350, orders: 8 },
      { price: current - 0.25, qty: rnd(3) + 600, orders: 12 },
      { price: current - 0.40, qty: rnd(4) + 900, orders: 19 },
      { price: current - 0.65, qty: rnd(5) + 1200, orders: 25 },
    ];

    const rawAsks = [
      { price: current + 0.05, qty: rnd(1) + 210, orders: 5 },
      { price: current + 0.15, qty: rnd(2) + 320, orders: 7 },
      { price: current + 0.30, qty: rnd(3) + 550, orders: 14 },
      { price: current + 0.45, qty: rnd(4) + 850, orders: 18 },
      { price: current + 0.70, qty: rnd(5) + 1100, orders: 22 },
    ];

    const bTotal = rawBids.reduce((acc, b) => acc + b.qty, 0);
    const aTotal = rawAsks.reduce((acc, a) => acc + a.qty, 0);

    return { bids: rawBids, asks: rawAsks, totalBidQty: bTotal, totalAskQty: aTotal };
  }, [current, isRealMarketHours]);

  const maxQty = Math.max(...bids.map(b => b.qty), ...asks.map(a => a.qty));
  const buyRatio = Math.round((totalBidQty / (totalBidQty + totalAskQty)) * 100);
  const sellRatio = 100 - buyRatio;

  return (
    <div className="ts-card rounded-[20px] p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${isRealMarketHours ? 'animate-pulse' : ''}`}
            style={{ backgroundColor: isRealMarketHours ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
          />
          <span className="text-xs font-bold text-[var(--ts-text-primary)] tracking-tight">
            Market Depth (L2)
          </span>
        </div>
        <span className="text-[10px] bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-mono px-2.5 py-0.5 rounded-full font-semibold">
          {isRealMarketHours ? 'Spread: ₹0.10' : 'Snapshot'}
        </span>
      </div>

      {!isRealMarketHours && (
        <div className="mb-2.5 py-1 px-2.5 rounded-full bg-[var(--ts-bg-surface-muted)] text-[10px] text-[var(--ts-text-secondary)] text-center font-mono">
          Closed ({marketStatus?.holidayName || 'Off-Hours'})
        </div>
      )}

      {/* Sentiment Bar matching VIDEO 1 progress track aesthetic */}
      <div className="mb-3 p-2.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
        <div className="flex justify-between text-[11px] font-mono font-bold mb-1.5">
          <span style={{ color: 'var(--ts-profit)' }}>Buyers {buyRatio}%</span>
          <span style={{ color: 'var(--ts-loss)' }}>Sellers {sellRatio}%</span>
        </div>
        <div className="h-2 w-full bg-[var(--ts-track-bg)] rounded-full flex overflow-hidden">
          <div
            style={{ width: `${buyRatio}%`, backgroundColor: 'var(--ts-profit)' }}
            className="h-full transition-all duration-300"
          />
          <div
            style={{ width: `${sellRatio}%`, backgroundColor: 'var(--ts-loss)' }}
            className="h-full transition-all duration-300"
          />
        </div>
      </div>

      {/* 2-Column Bid / Ask Table */}
      <div className="grid grid-cols-2 gap-2.5 text-[11px] font-mono">
        <div>
          <div className="flex justify-between text-[10px] text-[var(--ts-text-secondary)] pb-1.5 px-1 border-b border-[var(--ts-border-subtle)] font-semibold uppercase">
            <span>Bid</span>
            <span>Qty</span>
          </div>
          <div className="space-y-1 mt-1.5">
            {bids.map((b, i) => (
              <div key={i} className="relative flex justify-between py-1 px-1.5 rounded-lg overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 pointer-events-none"
                  style={{ width: `${(b.qty / maxQty) * 100}%`, backgroundColor: 'var(--ts-profit-bg)' }}
                />
                <span className="font-bold relative z-10" style={{ color: 'var(--ts-profit)' }}>
                  ₹{b.price.toFixed(2)}
                </span>
                <span className="text-[var(--ts-text-primary)] relative z-10">{b.qty}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[10px] text-[var(--ts-text-secondary)] pb-1.5 px-1 border-b border-[var(--ts-border-subtle)] font-semibold uppercase">
            <span>Ask</span>
            <span>Qty</span>
          </div>
          <div className="space-y-1 mt-1.5">
            {asks.map((a, i) => (
              <div key={i} className="relative flex justify-between py-1 px-1.5 rounded-lg overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 pointer-events-none"
                  style={{ width: `${(a.qty / maxQty) * 100}%`, backgroundColor: 'var(--ts-loss-bg)' }}
                />
                <span className="font-bold relative z-10" style={{ color: 'var(--ts-loss)' }}>
                  ₹{a.price.toFixed(2)}
                </span>
                <span className="text-[var(--ts-text-primary)] relative z-10">{a.qty}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
