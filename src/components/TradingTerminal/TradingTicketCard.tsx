import React, { useState } from 'react';
import { Stock } from '../../types';
import { useTrading } from '../../context/TradingContext';
import { useMarketData } from '../../context/MarketDataContext';
import { Plane, TrendingUp, Sparkles, CheckCircle2, ShieldCheck, Zap, ArrowRight, BarChart2 } from 'lucide-react';

interface TradingTicketCardProps {
  stock: Stock;
}

export const TradingTicketCard: React.FC<TradingTicketCardProps> = ({ stock }) => {
  const { isRealMarketHours } = useMarketData();
  const { buyStock, portfolio } = useTrading();
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const targetPrice = (stock.currentPrice * 1.055).toFixed(2);
  const stopLossPrice = (stock.currentPrice * 0.98).toFixed(2);
  const potentialGain = (parseFloat(targetPrice) - stock.currentPrice).toFixed(2);
  const potentialGainPercent = '+5.50%';

  const handleQuickExecute = () => {
    setIsExecuting(true);
    setTimeout(() => {
      const res = buyStock(stock.symbol, stock.name, 10, stock.currentPrice, 'MARKET');
      setIsExecuting(false);
      if (res.success) {
        setSuccessMessage(`Order Dispatched! Bought 10 shares of ${stock.symbol}`);
        setTimeout(() => setSuccessMessage(null), 4000);
      }
    }, 400);
  };

  return (
    <div className="relative overflow-hidden rounded-3xl glass-card border border-white/15 p-1 shadow-2xl backdrop-blur-2xl transition-all duration-300 hover:shadow-cyan-500/10">
      {/* Background ambient lighting */}
      <div className="absolute -top-12 -left-12 w-48 h-48 bg-gradient-to-br from-cyan-500/20 to-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-gradient-to-tl from-emerald-500/20 to-teal-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Ticket Container */}
      <div className="relative z-10 flex flex-col md:flex-row bg-[#080d1a]/85 rounded-[22px] overflow-hidden border border-white/5">
        
        {/* Left / Main Flight Boarding Section */}
        <div className="flex-1 p-5 md:p-6 space-y-4">
          {/* Ticket Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/30">
                <Plane className="w-5 h-5 -rotate-45" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono tracking-widest text-cyan-400 uppercase font-black">TradeSense Express</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono">
                    PASS #{stock.symbol}-2026
                  </span>
                </div>
                <h3 className="text-white font-extrabold text-base md:text-lg tracking-tight flex items-center gap-2">
                  {stock.name} <span className="text-xs text-slate-400 font-normal">({stock.exchange})</span>
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                isRealMarketHours
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}>
                <span className={`w-2 h-2 rounded-full ${isRealMarketHours ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                {isRealMarketHours ? 'NSE LIVE DECK' : 'MARKET CLOSED'}
              </span>
            </div>
          </div>

          {/* Route Trajectory: CMP ─── ✈️ Trajectory Trail ───> Target Price */}
          <div className="glass-panel p-4 rounded-2xl border border-white/10 relative overflow-hidden">
            <div className="grid grid-cols-12 items-center gap-2 font-mono">
              
              {/* Origin: Current Market Price (CMP) */}
              <div className="col-span-4 text-left">
                <div className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">ENTRY / CMP</div>
                <div className="text-xl md:text-2xl font-black text-white tracking-tight mt-0.5">
                  ₹{stock.currentPrice.toFixed(2)}
                </div>
                <div className="text-[11px] text-cyan-300 flex items-center gap-1 mt-0.5">
                  <span>NSE India</span> • <span className="font-semibold">{stock.exchange}</span>
                </div>
              </div>

              {/* Trajectory Flight Trail with Animated Icon */}
              <div className="col-span-4 flex flex-col items-center justify-center px-1">
                <div className="text-[10px] text-emerald-400 font-bold mb-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  {potentialGainPercent} Gain
                </div>
                
                {/* Dotted path with sliding plane/pulse */}
                <div className="w-full relative flex items-center justify-center">
                  <div className="w-full h-0.5 border-t-2 border-dashed border-cyan-500/40" />
                  <div className="absolute w-7 h-7 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/40 animate-pulse">
                    <Plane className="w-3.5 h-3.5 rotate-45" />
                  </div>
                </div>

                <span className="text-[9px] text-slate-400 mt-1 uppercase font-semibold">1-Day Swing Trail</span>
              </div>

              {/* Destination: Target Price */}
              <div className="col-span-4 text-right">
                <div className="text-[10px] text-emerald-400 uppercase font-semibold tracking-wider">TARGET (TP)</div>
                <div className="text-xl md:text-2xl font-black text-emerald-400 tracking-tight mt-0.5">
                  ₹{targetPrice}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  SL: <strong className="text-rose-400 font-bold">₹{stopLossPrice}</strong>
                </div>
              </div>

            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-4 gap-2 text-xs font-mono">
            <div className="glass-pill p-2 rounded-xl border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block">Day High</span>
              <span className="text-white font-bold">₹{stock.dayHigh.toFixed(2)}</span>
            </div>
            <div className="glass-pill p-2 rounded-xl border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block">Day Low</span>
              <span className="text-white font-bold">₹{stock.dayLow.toFixed(2)}</span>
            </div>
            <div className="glass-pill p-2 rounded-xl border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block">52W Range</span>
              <span className="text-white font-bold">₹{stock.week52High}</span>
            </div>
            <div className="glass-pill p-2 rounded-xl border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block">Est. Profit</span>
              <span className="text-emerald-400 font-bold">+₹{(parseFloat(potentialGain) * 10).toFixed(0)}</span>
            </div>
          </div>

          {/* Success Banner */}
          {successMessage && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2 shadow-[0_0_15px_rgba(16,185,129,0.3)] animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-semibold">{successMessage}</span>
            </div>
          )}
        </div>

        {/* Perforated Divider (Flight Ticket Perforation with Circular Notches) */}
        <div className="relative flex md:flex-col items-center justify-between px-3 md:px-0 py-2 md:py-3 bg-[#080d1a]">
          {/* Top Notch */}
          <div className="hidden md:block w-6 h-6 -mt-3 bg-[#070b14] rounded-full border border-white/10 shadow-inner" />
          {/* Dotted Perforation Line */}
          <div className="w-full md:w-0.5 md:h-full h-0.5 border-dashed border-white/15 border-t-2 md:border-t-0 md:border-l-2 my-1" />
          {/* Bottom Notch */}
          <div className="hidden md:block w-6 h-6 -mb-3 bg-[#070b14] rounded-full border border-white/10 shadow-inner" />
        </div>

        {/* Right Boarding Stub */}
        <div className="w-full md:w-64 p-5 md:p-6 bg-slate-950/70 border-t md:border-t-0 md:border-l border-white/10 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs font-mono pb-2 border-b border-white/10">
              <span className="text-slate-400">CLASS</span>
              <span className="text-cyan-300 font-bold">INSTITUTIONAL L2</span>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3 text-xs font-mono">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Standard Lot</span>
                <span className="text-white font-extrabold text-sm">10 Shares</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Ticket Value</span>
                <span className="text-white font-extrabold text-sm">₹{(stock.currentPrice * 10).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
              </div>
            </div>
          </div>

          {/* Barcode & Security Stamp */}
          <div className="space-y-2 py-2">
            {/* SVG Boarding Pass Barcode */}
            <div className="flex items-center justify-between h-9 px-2 bg-white/5 rounded-lg border border-white/10 overflow-hidden">
              {[4, 2, 6, 1, 3, 5, 2, 4, 1, 7, 2, 5, 3, 2, 6, 4, 1, 3, 5, 2, 4, 6, 3, 2, 5, 1, 4, 2].map((w, i) => (
                <div
                  key={i}
                  className="h-full bg-slate-400/80"
                  style={{ width: `${w}px`, opacity: i % 2 === 0 ? 0.9 : 0.4 }}
                />
              ))}
            </div>
            <div className="text-center font-mono text-[9px] text-slate-500 tracking-wider">
              TS-{stock.symbol}-9820-2026-NSE
            </div>
          </div>

          {/* Quick Action Button */}
          <button
            onClick={handleQuickExecute}
            disabled={isExecuting || portfolio.cashBalance < stock.currentPrice * 10}
            className={`w-full py-3 rounded-2xl font-black text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-xl transition-all duration-200 active:scale-95 ${
              portfolio.cashBalance < stock.currentPrice * 10
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.35)]'
            }`}
          >
            {isExecuting ? (
              <span className="inline-flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                DISPATCHING...
              </span>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-current" />
                QUICK EXECUTE 10 QTY
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
