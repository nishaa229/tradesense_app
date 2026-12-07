import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { History, Download, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const OrderHistoryTable: React.FC = () => {
  const { orders } = useTrading();
  const [filterType, setFilterType] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [searchSymbol, setSearchSymbol] = useState<string>('');

  const filteredOrders = orders.filter(ord => {
    const matchesType = filterType === 'ALL' || ord.type === filterType;
    const matchesSymbol =
      ord.symbol.toLowerCase().includes(searchSymbol.toLowerCase()) ||
      ord.stockName.toLowerCase().includes(searchSymbol.toLowerCase());
    return matchesType && matchesSymbol;
  });

  const exportCSV = () => {
    if (orders.length === 0) return;
    const headers = [
      'Order ID',
      'Timestamp',
      'Symbol',
      'Type',
      'Mode',
      'Quantity',
      'Price',
      'Total Amount',
      'Realized PnL',
      'Broker Source',
    ];
    const rows = orders.map(o => [
      o.id,
      new Date(o.timestamp).toLocaleString(),
      o.symbol,
      o.type,
      o.mode,
      o.quantity,
      o.price,
      o.totalAmount,
      o.realizedPnL !== undefined ? o.realizedPnL : 0,
      o.source,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `tradesense_trade_book_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="ts-card rounded-[20px] overflow-hidden">
      {/* Header & Controls matching VIDEO 1 Table card */}
      <div className="p-4 border-b border-[var(--ts-border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--ts-pill-bg)] flex items-center justify-center text-[var(--ts-text-primary)]">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-[var(--ts-text-primary)] text-sm tracking-tight">
              Trade Book &amp; Ledger ({orders.length})
            </h3>
            <span className="text-[11px] text-[var(--ts-text-secondary)] font-mono">
              Timestamped execution audit trail
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-[var(--ts-pill-bg)] p-0.5 rounded-full text-xs font-semibold">
            {(['ALL', 'BUY', 'SELL'] as const).map(t => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-3 py-1 rounded-full transition-all ${
                  filterType === t
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Filter stock..."
            value={searchSymbol}
            onChange={e => setSearchSymbol(e.target.value)}
            className="ts-input rounded-full px-3.5 py-1.5 text-xs w-28 md:w-36 font-mono"
          />

          <button
            onClick={exportCSV}
            className="px-3.5 py-1.5 rounded-full ts-btn-primary text-xs font-bold flex items-center gap-1.5"
            title="Download CSV Statement"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="p-8 text-center text-[var(--ts-text-secondary)] text-xs">
          No orders found matching the filter.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--ts-bg-surface-muted)] text-[var(--ts-text-secondary)] uppercase font-mono text-[10px] tracking-wider border-b border-[var(--ts-border-subtle)] sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Instrument</th>
                <th className="py-2.5 px-4 text-right">Qty</th>
                <th className="py-2.5 px-4 text-right">Price</th>
                <th className="py-2.5 px-4 text-right">Value</th>
                <th className="py-2.5 px-4 text-right">Realized P&amp;L</th>
                <th className="py-2.5 px-4 text-center">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ts-border-subtle)] font-mono">
              {filteredOrders.map(ord => {
                const isBuy = ord.type === 'BUY';
                const hasPnL = ord.realizedPnL !== undefined;
                const isProfitable = hasPnL && (ord.realizedPnL || 0) >= 0;
                const dateStr = new Date(ord.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });
                const dateFull = new Date(ord.timestamp).toLocaleDateString();

                return (
                  <tr key={ord.id} className="hover:bg-[var(--ts-bg-surface-muted)]/60 transition">
                    <td className="py-2.5 px-4 text-[var(--ts-text-secondary)] text-[11px]">
                      <div>{dateStr}</div>
                      <div className="text-[10px] text-[var(--ts-text-muted)]">{dateFull}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border"
                        style={{
                          backgroundColor: isBuy ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
                          color: isBuy ? 'var(--ts-profit)' : 'var(--ts-loss)',
                          borderColor: isBuy ? 'var(--ts-profit-border)' : 'var(--ts-loss-border)',
                        }}
                      >
                        {isBuy ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {ord.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-[var(--ts-text-primary)] text-xs">{ord.symbol}</div>
                      <div className="text-[10px] text-[var(--ts-text-secondary)] font-sans">{ord.mode} Order</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-[var(--ts-text-primary)]">
                      {ord.quantity}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--ts-text-secondary)]">
                      ₹{ord.price.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-[var(--ts-text-primary)] font-semibold">
                      ₹{ord.totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {hasPnL ? (
                        <span
                          className="font-bold"
                          style={{ color: isProfitable ? 'var(--ts-profit)' : 'var(--ts-loss)' }}
                        >
                          {isProfitable ? '+' : ''}₹{ord.realizedPnL?.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-[var(--ts-text-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full font-sans font-semibold bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)]">
                        {ord.source}
                      </span>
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
