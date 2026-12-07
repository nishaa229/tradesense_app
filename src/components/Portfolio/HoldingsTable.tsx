import React from 'react';
import { useTrading } from '../../context/TradingContext';
import { TrendingUp, TrendingDown, ArrowDownRight, Layers } from 'lucide-react';

export const HoldingsTable: React.FC = () => {
  const { positions, sellStock } = useTrading();

  const handleSquareOff = (symbol: string, qty: number, currentPrice: number) => {
    if (
      confirm(
        `Are you sure you want to Square-Off / Sell all ${qty} shares of ${symbol} at ₹${currentPrice.toFixed(2)}?`
      )
    ) {
      sellStock(symbol, qty, currentPrice, 'MARKET');
    }
  };

  return (
    <div className="ts-card rounded-[20px] overflow-hidden">
      <div className="p-4 border-b border-[var(--ts-border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-[var(--ts-text-secondary)]" />
          <h3 className="font-bold text-[var(--ts-text-primary)] text-sm">
            Active Holdings ({positions.length})
          </h3>
        </div>
        <span className="text-[11px] text-[var(--ts-text-secondary)] font-mono bg-[var(--ts-pill-bg)] px-2.5 py-0.5 rounded-full">
          Live tick synced
        </span>
      </div>

      {positions.length === 0 ? (
        <div className="p-8 text-center text-[var(--ts-text-secondary)] text-xs space-y-1.5">
          <div className="font-semibold text-[var(--ts-text-primary)]">No open stock positions currently held.</div>
          <p className="text-[11px]">
            Use the Trading Studio above to place BUY orders with your ₹1,00,000 virtual capital.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[var(--ts-text-secondary)] uppercase font-mono text-[10px] tracking-wider border-b border-[var(--ts-border-subtle)] bg-[var(--ts-bg-surface-muted)]">
              <tr>
                <th className="py-3 px-4">Instrument</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Avg Price</th>
                <th className="py-3 px-4 text-right">CMP (Live)</th>
                <th className="py-3 px-4 text-right">Invested</th>
                <th className="py-3 px-4 text-right">Current Val</th>
                <th className="py-3 px-4 text-right">Unrealized P&amp;L</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ts-border-subtle)] font-mono">
              {positions.map(pos => {
                const isProfitable = pos.unrealizedPnL >= 0;
                return (
                  <tr key={pos.symbol} className="hover:bg-[var(--ts-bg-surface-muted)]/60 transition">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[var(--ts-text-primary)] text-xs">{pos.symbol}</div>
                      <div className="text-[10px] text-[var(--ts-text-secondary)] font-sans truncate max-w-[140px]">
                        {pos.stockName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[var(--ts-text-primary)]">
                      {pos.quantity}
                    </td>
                    <td className="py-3 px-4 text-right text-[var(--ts-text-secondary)]">
                      ₹{pos.averagePrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right text-[var(--ts-text-primary)] font-bold">
                      ₹{pos.currentPrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right text-[var(--ts-text-secondary)]">
                      ₹{pos.investedAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right text-[var(--ts-text-primary)] font-semibold">
                      ₹{pos.currentValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div
                        className="font-bold flex items-center justify-end gap-1"
                        style={{ color: isProfitable ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                      >
                        {isProfitable ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        <span>{isProfitable ? '+' : ''}₹{pos.unrealizedPnL.toFixed(2)}</span>
                      </div>
                      <div
                        className="text-[10px]"
                        style={{ color: isProfitable ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                      >
                        ({isProfitable ? '+' : ''}{pos.unrealizedPnLPercent.toFixed(2)}%)
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleSquareOff(pos.symbol, pos.quantity, pos.currentPrice)}
                        className="px-3 py-1 rounded-full font-semibold text-[11px] border transition flex items-center justify-center gap-1 mx-auto"
                        style={{
                          backgroundColor: 'var(--ts-loss-bg)',
                          color: 'var(--ts-loss)',
                          borderColor: 'var(--ts-loss-border)',
                        }}
                      >
                        <ArrowDownRight className="w-3 h-3" />
                        Square-off
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
