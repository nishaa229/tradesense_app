import React, { useState } from 'react';
import { Stock, OrderMode, OrderType } from '../../types';
import { useTrading } from '../../context/TradingContext';
import { useMarketData } from '../../context/MarketDataContext';
import { useSentinel } from '../../context/SentinelContext';
import {
  ShoppingBag,
  ArrowDownRight,
  ArrowUpRight,
  ShieldAlert,
  CheckCircle2,
  Wallet,
  RefreshCw,
  Clock,
  Lock,
} from 'lucide-react';

interface OrderPanelProps {
  stock: Stock;
}

export const OrderPanel: React.FC<OrderPanelProps> = ({ stock }) => {
  const { portfolio, positions, buyStock, sellStock, resetBalance } = useTrading();
  const { isRealMarketHours, marketStatus } = useMarketData();
  const { coolDownActive, coolDownSecondsRemaining } = useSentinel();
  const [activeTab, setActiveTab] = useState<OrderType>('BUY');
  const [orderMode, setOrderMode] = useState<OrderMode>('MARKET');
  const [quantity, setQuantity] = useState<number>(10);
  const [limitPrice, setLimitPrice] = useState<number>(stock.currentPrice);
  const [enableStopLoss, setEnableStopLoss] = useState<boolean>(true);
  const [stopLoss, setStopLoss] = useState<string>((stock.currentPrice * 0.98).toFixed(1));
  const [targetPrice, setTargetPrice] = useState<string>((stock.currentPrice * 1.05).toFixed(1));
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  React.useEffect(() => {
    setStopLoss((stock.currentPrice * 0.98).toFixed(1));
    setTargetPrice((stock.currentPrice * 1.05).toFixed(1));
  }, [stock.symbol]);

  const currentHolding = positions.find(p => p.symbol === stock.symbol);
  const heldQuantity = currentHolding ? currentHolding.quantity : 0;

  const executionPrice = orderMode === 'MARKET' ? stock.currentPrice : limitPrice;
  const totalOrderValue = quantity * executionPrice;
  const maxBuyQuantity = Math.floor(portfolio.cashBalance / stock.currentPrice);

  const handleExecute = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (coolDownActive) {
      const mins = Math.floor(coolDownSecondsRemaining / 60);
      const secs = coolDownSecondsRemaining % 60;
      setFeedback({
        type: 'error',
        message: `Cool-Down Lockout Active (${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} left). Order execution is paused to prevent emotional overtrading.`,
      });
      return;
    }

    if (quantity <= 0) {
      setFeedback({ type: 'error', message: 'Quantity must be at least 1 share' });
      return;
    }

    if (activeTab === 'BUY') {
      const res = buyStock(stock.symbol, stock.name, quantity, executionPrice, orderMode);
      if (res.success) {
        setFeedback({
          type: 'success',
          message: !isRealMarketHours
            ? `AMO Placed: ${quantity} shares of ${stock.symbol} scheduled (Market Closed • Executes at 09:15 AM)`
            : `${res.message}${enableStopLoss && stopLoss ? ` • SL at ₹${stopLoss}` : ''}`,
        });
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    } else {
      const res = sellStock(stock.symbol, quantity, executionPrice, orderMode);
      if (res.success) {
        setFeedback({
          type: 'success',
          message: !isRealMarketHours
            ? `AMO Sell Placed: ${quantity} shares of ${stock.symbol} scheduled (Market Closed • Executes at 09:15 AM)`
            : res.message,
        });
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    }

    setTimeout(() => {
      setFeedback(null);
    }, 4500);
  };

  const handleQuickQuantity = (qty: number) => {
    setQuantity(qty);
  };

  return (
    /* Pitch Obsidian Contrast Card matching VIDEO 1's "Next up" dark execution feature panel */
    <div className="ts-hero-card rounded-[20px] overflow-hidden flex flex-col">
      {/* BUY vs SELL Segmented Pill Dock */}
      <div className="p-3 border-b border-white/10">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/[0.07]">
          <button
            onClick={() => {
              setActiveTab('BUY');
              setFeedback(null);
            }}
            className={`py-2 rounded-full font-bold text-xs tracking-wide flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'BUY'
                ? 'bg-white text-[#040606] shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
            BUY {stock.symbol}
          </button>
          <button
            onClick={() => {
              setActiveTab('SELL');
              setFeedback(null);
            }}
            className={`py-2 rounded-full font-bold text-xs tracking-wide flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'SELL'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <ArrowDownRight className="w-3.5 h-3.5 stroke-[2.5]" />
            SELL {stock.symbol}
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        {/* Order Mode: Market vs Limit */}
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">Order Type</div>
          <div className="flex bg-white/[0.07] p-0.5 rounded-full text-xs font-semibold">
            <button
              type="button"
              onClick={() => setOrderMode('MARKET')}
              className={`px-3 py-1 rounded-full transition-all ${
                orderMode === 'MARKET' ? 'bg-white text-[#040606] shadow-sm' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Market
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderMode('LIMIT');
                setLimitPrice(stock.currentPrice);
              }}
              className={`px-3 py-1 rounded-full transition-all ${
                orderMode === 'LIMIT' ? 'bg-white text-[#040606] shadow-sm' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Limit
            </button>
          </div>
        </div>

        {/* Quantity Input */}
        <div>
          <div className="flex justify-between items-center mb-1.5 text-xs">
            <span className="text-neutral-300 font-semibold">Quantity (Shares)</span>
            {activeTab === 'SELL' && (
              <span className="text-neutral-400 font-mono text-[11px]">
                Holding: <strong className="text-white">{heldQuantity}</strong>
              </span>
            )}
            {activeTab === 'BUY' && (
              <span className="text-neutral-400 font-mono text-[11px]">
                Max: <strong className="text-emerald-400">{maxBuyQuantity}</strong>
              </span>
            )}
          </div>
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 0))}
            className="w-full bg-[#111414] border border-white/15 rounded-xl px-3.5 py-2 text-white font-mono text-sm focus:outline-none focus:border-white/40 transition"
          />

          <div className="flex gap-1.5 mt-2">
            {[5, 10, 25, 50, 100].map(q => (
              <button
                key={q}
                type="button"
                onClick={() => handleQuickQuantity(q)}
                className="flex-1 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-neutral-200 font-mono text-[11px] transition active:scale-95"
              >
                +{q}
              </button>
            ))}
            {activeTab === 'SELL' && heldQuantity > 0 && (
              <button
                type="button"
                onClick={() => handleQuickQuantity(heldQuantity)}
                className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 font-mono text-[11px] border border-rose-500/30 hover:bg-rose-500/30 transition"
              >
                All ({heldQuantity})
              </button>
            )}
          </div>
        </div>

        {/* Limit Price Input */}
        {orderMode === 'LIMIT' && (
          <div>
            <div className="flex justify-between items-center mb-1 text-xs">
              <span className="text-neutral-300 font-medium">Limit Price (₹)</span>
              <span className="text-neutral-400 font-mono text-[11px]">CMP: ₹{stock.currentPrice.toFixed(2)}</span>
            </div>
            <input
              type="number"
              step="0.05"
              value={limitPrice}
              onChange={e => setLimitPrice(parseFloat(e.target.value) || 0)}
              className="w-full bg-[#111414] border border-white/15 rounded-xl px-3.5 py-2 text-white font-mono text-sm focus:outline-none focus:border-white/40"
            />
          </div>
        )}

        {/* Stop Loss & Target Protection */}
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-neutral-400" />
              SL & Target Bracket
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={enableStopLoss}
                onChange={e => setEnableStopLoss(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-white/15 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          {enableStopLoss && (
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#111414] p-2.5 rounded-xl border border-white/10">
                <div className="flex justify-between items-center mb-1 text-[10px]">
                  <span className="text-rose-400 font-semibold">Stop-Loss (₹)</span>
                  <button
                    type="button"
                    onClick={() => setStopLoss((executionPrice * 0.98).toFixed(1))}
                    className="text-neutral-400 hover:text-white font-mono"
                  >
                    -2%
                  </button>
                </div>
                <input
                  type="number"
                  step="0.05"
                  value={stopLoss}
                  onChange={e => setStopLoss(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-rose-300 font-mono focus:outline-none"
                />
              </div>

              <div className="bg-[#111414] p-2.5 rounded-xl border border-white/10">
                <div className="flex justify-between items-center mb-1 text-[10px]">
                  <span className="text-emerald-400 font-semibold">Target (₹)</span>
                  <button
                    type="button"
                    onClick={() => setTargetPrice((executionPrice * 1.05).toFixed(1))}
                    className="text-neutral-400 hover:text-white font-mono"
                  >
                    +5%
                  </button>
                </div>
                <input
                  type="number"
                  step="0.05"
                  value={targetPrice}
                  onChange={e => setTargetPrice(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-emerald-300 font-mono focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Calculation Breakdown */}
        <div className="p-3 bg-[#111414] rounded-2xl border border-white/10 text-xs space-y-1.5 font-mono">
          <div className="flex justify-between text-neutral-400">
            <span>Execution Price</span>
            <span className="text-white font-bold">₹{executionPrice.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-400">
            <span>Required Margin</span>
            <span className="text-white font-bold">₹{totalOrderValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-neutral-400 pt-1.5 border-t border-white/10">
            <span className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              Available Cash
            </span>
            <span className={`font-bold ${portfolio.cashBalance < totalOrderValue && activeTab === 'BUY' ? 'text-rose-400' : 'text-emerald-400'}`}>
              ₹{portfolio.cashBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-2xl text-xs flex items-start gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            )}
            <div>{feedback.message}</div>
          </div>
        )}

        {!isRealMarketHours && (
          <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-[11px] text-neutral-300 flex items-start gap-2">
            <Clock className="w-3.5 h-3.5 text-neutral-400 mt-0.5 shrink-0" />
            <div className="leading-tight">
              <strong className="text-white">AMO Mode ({marketStatus?.holidayName || 'Closed'}):</strong> Queues for 09:15 AM open.
            </div>
          </div>
        )}

        {coolDownActive && (
          <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-rose-400 shrink-0" />
              <div className="leading-tight truncate">
                <span className="font-bold text-white block">Cool-Down Lockout Active</span>
                <span className="text-[10px] text-rose-300">Trades restricted until timer ends</span>
              </div>
            </div>
            <span className="font-mono font-bold text-sm text-rose-300 bg-black/40 px-2.5 py-1 rounded-full shrink-0">
              {String(Math.floor(coolDownSecondsRemaining / 60)).padStart(2, '0')}:
              {String(coolDownSecondsRemaining % 60).padStart(2, '0')}
            </span>
          </div>
        )}

        {/* Primary CTA Pill Button */}
        <button
          onClick={handleExecute}
          disabled={coolDownActive}
          className={`w-full py-3 rounded-full font-bold text-xs tracking-wide transition active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed ${
            activeTab === 'BUY'
              ? 'bg-white hover:bg-neutral-200 text-[#040606]'
              : 'bg-rose-500 hover:bg-rose-600 text-white'
          }`}
        >
          {coolDownActive ? (
            <>
              <Lock className="w-4 h-4 stroke-[2.2]" />
              <span>
                LOCKED ({String(Math.floor(coolDownSecondsRemaining / 60)).padStart(2, '0')}:
                {String(coolDownSecondsRemaining % 60).padStart(2, '0')})
              </span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
              <span>
                {activeTab === 'BUY'
                  ? `PLACE BUY ORDER ${!isRealMarketHours ? '[AMO]' : ''} • ₹${totalOrderValue.toFixed(0)}`
                  : `PLACE SELL ORDER ${!isRealMarketHours ? '[AMO]' : ''} • ₹${totalOrderValue.toFixed(0)}`}
              </span>
            </>
          )}
        </button>

        {portfolio.cashBalance < 500 && (
          <div className="p-2.5 bg-white/[0.06] border border-white/10 rounded-xl text-xs text-neutral-300 flex items-center justify-between">
            <span>Low virtual cash?</span>
            <button
              onClick={resetBalance}
              className="px-2.5 py-1 bg-white text-[#040606] font-bold rounded-full hover:bg-neutral-200 flex items-center gap-1 text-[11px]"
            >
              <RefreshCw className="w-3 h-3" />
              Reset ₹1L
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
