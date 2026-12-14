import React, { useRef, useEffect, useState } from 'react';
import { Stock } from '../../types';
import { useMarketData } from '../../context/MarketDataContext';
import { useTheme } from '../../context/ThemeContext';
import { useSentinel } from '../../context/SentinelContext';
import {
  createFreshEntrySession,
  EntrySetupSession,
  EntryTimeframe,
  evaluateEntrySessionTick,
} from '../../utils/entryTimer';
import {
  createChart,
  CandlestickSeries,
  AreaSeries,
  LineSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  IChartApi,
  ISeriesApi,
  UTCTimestamp,
} from 'lightweight-charts';
import { BarChart3, TrendingUp, Activity, Clock, X, ChevronLeft, RefreshCw, Zap } from 'lucide-react';

export interface LiveChartProps {
  stock: Stock;
  isModal?: boolean;
  onClose?: () => void;
}

type ChartType = 'CANDLE' | 'LINE';
type Timeframe = EntryTimeframe;

export const LiveChart: React.FC<LiveChartProps> = ({ stock, isModal = false, onClose }) => {
  const { isRealMarketHours, marketStatus } = useMarketData();
  const { isDark } = useTheme();
  const { pushSmartAlert } = useSentinel();

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartApiRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const areaSeriesRef = useRef<ISeriesApi<'Area'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const smaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  const [chartType, setChartType] = useState<ChartType>('CANDLE');
  const [timeframe, setTimeframe] = useState<Timeframe>('1M');
  const [showSMA, setShowSMA] = useState<boolean>(true);
  const [hoveredData, setHoveredData] = useState<{
    open: number;
    high: number;
    low: number;
    close: number;
    time: string;
    volume?: number;
  } | null>(null);

  // Feature 1: Dynamic Bar-by-Bar Entry Timer state
  const [entrySession, setEntrySession] = useState<EntrySetupSession>(() =>
    createFreshEntrySession(stock.symbol, '1M', stock.candles, stock.currentPrice)
  );
  const [barSecondsLeft, setBarSecondsLeft] = useState<number>(60);
  const prevStatusRef = useRef<string>(entrySession.status);

  // Reset setup when active stock or timeframe changes
  useEffect(() => {
    const fresh = createFreshEntrySession(stock.symbol, timeframe, stock.candles, stock.currentPrice);
    prevStatusRef.current = fresh.status;
    setEntrySession(fresh);
  }, [stock.symbol, timeframe]);

  // Evaluate bar-by-bar timer dynamically every 1s AND on candle/price updates
  useEffect(() => {
    const runTick = () => {
      setEntrySession(prev => {
        const expectedKey = `${stock.symbol.toUpperCase()}:${timeframe}`;
        const base =
          prev.key === expectedKey
            ? prev
            : createFreshEntrySession(stock.symbol, timeframe, stock.candles, stock.currentPrice);

        const { nextSession, secondsRemainingInBar } = evaluateEntrySessionTick(
          base,
          timeframe,
          stock.candles,
          stock.currentPrice,
          isRealMarketHours
        );
        setBarSecondsLeft(secondsRemainingInBar);
        return nextSession;
      });
    };

    runTick();
    const timer = setInterval(runTick, 1000);
    return () => clearInterval(timer);
  }, [stock.symbol, timeframe, stock.candles, stock.currentPrice, isRealMarketHours]);

  // Trigger audio + Bell notification when state transitions cleanly from WAITING -> TRIGGERED
  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = entrySession.status;

    if (prevStatus === 'WAITING' && entrySession.status === 'TRIGGERED') {
      pushSmartAlert({
        key: `ENTRY:${entrySession.key}:${entrySession.triggeredAtMs}`,
        level: 'INFO',
        category: 'ENTRY_TIMER',
        soundType: 'buy',
        message: `⚡ Bar-by-Bar Entry Triggered (${stock.symbol} • ${timeframe}): Broke trigger ₹${entrySession.triggerPrice.toFixed(
          2
        )} at ₹${stock.currentPrice.toFixed(2)}.`,
      });
    }
  }, [entrySession.status, entrySession.key, entrySession.triggeredAtMs, entrySession.triggerPrice, stock.symbol, stock.currentPrice, timeframe, pushSmartAlert]);

  const handleReArmEntryTimer = () => {
    const fresh = createFreshEntrySession(
      stock.symbol,
      timeframe,
      stock.candles,
      stock.currentPrice,
      Date.now(),
      true
    );
    prevStatusRef.current = fresh.status;
    setEntrySession(fresh);
  };

  const formatBarCountdown = (secs: number) => {
    if (secs <= 0) return '--:--';
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const renderEntryTimerBadge = () => {
    const isWaiting = entrySession.status === 'WAITING';
    const isTriggered = entrySession.status === 'TRIGGERED';
    const badgeStyle = isTriggered
      ? {
          backgroundColor: 'var(--ts-profit-bg)',
          color: 'var(--ts-profit)',
          borderColor: 'var(--ts-profit-border)',
        }
      : isWaiting
      ? {
          backgroundColor: 'rgba(217, 119, 6, 0.13)',
          color: '#D97706',
          borderColor: 'rgba(217, 119, 6, 0.35)',
        }
      : {
          backgroundColor: 'var(--ts-loss-bg)',
          color: 'var(--ts-loss)',
          borderColor: 'var(--ts-loss-border)',
        };

    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold transition-all shrink-0"
        style={badgeStyle}
        title={`Bar-by-Bar Entry Timer (${timeframe}): Trigger ₹${entrySession.triggerPrice.toFixed(2)} • 14-SMA ₹${entrySession.sma14.toFixed(2)}`}
      >
        {isTriggered ? (
          <Zap className="w-3 h-3 shrink-0" />
        ) : (
          <Clock className={`w-3 h-3 shrink-0 ${isWaiting ? 'animate-pulse' : ''}`} />
        )}
        <span>ENTRY: {entrySession.status}</span>
        {isWaiting && (
          <span className="opacity-90 hidden sm:inline">
            • {formatBarCountdown(barSecondsLeft)} (&gt;₹{entrySession.triggerPrice.toFixed(1)})
          </span>
        )}
        {isTriggered && (
          <span className="opacity-90 hidden sm:inline">
            • @ ₹{entrySession.triggerPrice.toFixed(1)}
          </span>
        )}
        <button
          type="button"
          onClick={handleReArmEntryTimer}
          className="ml-0.5 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition"
          title="Re-Arm Entry Timer from current bar"
        >
          <RefreshCw className="w-2.5 h-2.5" />
        </button>
      </div>
    );
  };

  // Initialize and recreate chart on stock, mode, or theme changes
  useEffect(() => {
    if (!chartContainerRef.current) return;

    if (chartApiRef.current) {
      chartApiRef.current.remove();
      chartApiRef.current = null;
    }

    const container = chartContainerRef.current;

    // Theme-aligned Swiss colors matching VIDEO 1 Charts ("Hours logged" / "Fees earned")
    const chartBg = isDark ? '#121414' : '#F7F8F7';
    const textCol = isDark ? '#8C918E' : '#6A6F6A';
    const gridCol = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(17, 19, 18, 0.06)';
    const borderCol = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(17, 19, 18, 0.10)';
    const crosshairCol = isDark ? '#EAECEC' : '#111312';
    const labelBg = isDark ? '#EAECEC' : '#090B0B';

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight || (isModal ? 550 : 450),
      layout: {
        background: { type: ColorType.Solid, color: chartBg },
        textColor: textCol,
        fontSize: 11,
        fontFamily: "'JetBrains Mono', 'Inter', monospace",
      },
      grid: {
        vertLines: { color: gridCol, style: 1 },
        horzLines: { color: gridCol, style: 1 },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: crosshairCol,
          width: 1,
          style: 3,
          labelBackgroundColor: labelBg,
        },
        horzLine: {
          color: crosshairCol,
          width: 1,
          style: 3,
          labelBackgroundColor: labelBg,
        },
      },
      rightPriceScale: {
        borderColor: borderCol,
        scaleMargins: { top: 0.1, bottom: 0.22 },
        textColor: textCol,
      },
      localization: {
        timeFormatter: (time: any) => {
          if (typeof time === 'number') {
            const date = new Date(time * 1000);
            return date.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
              timeZone: 'Asia/Kolkata',
            });
          }
          return String(time);
        },
      },
      timeScale: {
        borderColor: borderCol,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 8,
        fixLeftEdge: false,
        tickMarkFormatter: (time: any) => {
          if (typeof time === 'number') {
            const date = new Date(time * 1000);
            return date.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
              timeZone: 'Asia/Kolkata',
            });
          }
          return null;
        },
      },
    });

    chartApiRef.current = chart;

    const volumeSeries = chart.addSeries(HistogramSeries, {
      color: isDark ? '#5A5D5C' : '#9AA09A',
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });
    volumeSeriesRef.current = volumeSeries;

    if (chartType === 'CANDLE') {
      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: isDark ? '#4ADE80' : '#16A34A',
        downColor: isDark ? '#F87171' : '#DC2626',
        borderVisible: false,
        wickUpColor: isDark ? '#4ADE80' : '#16A34A',
        wickDownColor: isDark ? '#F87171' : '#DC2626',
      });
      candleSeriesRef.current = candleSeries;
      areaSeriesRef.current = null;
    } else {
      const areaSeries = chart.addSeries(AreaSeries, {
        topColor: isDark ? 'rgba(240, 242, 242, 0.22)' : 'rgba(17, 19, 18, 0.14)',
        bottomColor: isDark ? 'rgba(240, 242, 242, 0.01)' : 'rgba(17, 19, 18, 0.01)',
        lineColor: isDark ? '#F4F6F5' : '#111312',
        lineWidth: 2,
      });
      areaSeriesRef.current = areaSeries;
      candleSeriesRef.current = null;
    }

    if (showSMA) {
      const smaSeries = chart.addSeries(LineSeries, {
        color: isDark ? '#D97706' : '#9A7B2C',
        lineWidth: 2,
        lineStyle: 2,
        title: 'SMA (14)',
      });
      smaSeriesRef.current = smaSeries;
    } else {
      smaSeriesRef.current = null;
    }

    chart.subscribeCrosshairMove(param => {
      if (!param || !param.time || !param.seriesData) {
        setHoveredData(null);
        return;
      }
      const activeSeries = candleSeriesRef.current || areaSeriesRef.current;
      if (activeSeries && param.seriesData.get(activeSeries)) {
        const data: any = param.seriesData.get(activeSeries);
        const timeStr =
          typeof param.time === 'number'
            ? new Date(param.time * 1000).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
              timeZone: 'Asia/Kolkata',
            })
            : String(param.time);

        setHoveredData({
          open: data.open ?? data.value,
          high: data.high ?? data.value,
          low: data.low ?? data.value,
          close: data.close ?? data.value,
          time: timeStr,
        });
      }
    });

    const resizeObserver = new ResizeObserver(entries => {
      if (!entries || entries.length === 0 || !chart) return;
      const { width, height } = entries[0].contentRect;
      if (width > 0 && height > 0) {
        chart.applyOptions({ width, height });
        chart.timeScale().fitContent();
      }
    });

    if (container) {
      resizeObserver.observe(container);
    }

    const layoutTimer = setTimeout(() => {
      if (container && chart && container.clientWidth > 0 && container.clientHeight > 0) {
        chart.applyOptions({
          width: container.clientWidth,
          height: container.clientHeight,
        });
        chart.timeScale().fitContent();
      }
    }, 150);

    return () => {
      clearTimeout(layoutTimer);
      resizeObserver.disconnect();
      candleSeriesRef.current = null;
      areaSeriesRef.current = null;
      volumeSeriesRef.current = null;
      smaSeriesRef.current = null;
      chart.remove();
      chartApiRef.current = null;
    };
  }, [stock.symbol, chartType, showSMA, isModal, isDark]);

  // Feed candlestick & volume data
  useEffect(() => {
    if (!stock.candles || stock.candles.length === 0 || !chartApiRef.current) return;

    const baseNowSec = Math.floor(Date.now() / 1000);
    const intervalSec =
      timeframe === '5M' ? 300 : timeframe === '15M' ? 900 : timeframe === '1D' ? 86400 : 60;
    const len = stock.candles.length;
    let lastTimeSec = 0;

    const formattedCandles = stock.candles.map((c, idx) => {
      let tSec = c.timestamp ? Math.floor(c.timestamp / 1000) : 0;
      if (!tSec || tSec <= lastTimeSec) {
        tSec = (lastTimeSec || baseNowSec - (len - idx) * intervalSec) + intervalSec;
      }
      lastTimeSec = tSec;

      return {
        time: tSec as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      };
    });

    if (candleSeriesRef.current) {
      candleSeriesRef.current.setData(
        formattedCandles.map(d => ({
          time: d.time,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        }))
      );
    } else if (areaSeriesRef.current) {
      areaSeriesRef.current.setData(
        formattedCandles.map(d => ({
          time: d.time,
          value: d.close,
        }))
      );
    }

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(
        formattedCandles.map(d => ({
          time: d.time,
          value: d.volume,
          color:
            d.close >= d.open
              ? isDark
                ? 'rgba(74, 222, 128, 0.35)'
                : 'rgba(22, 163, 74, 0.32)'
              : isDark
                ? 'rgba(248, 113, 113, 0.35)'
                : 'rgba(220, 38, 38, 0.32)',
        }))
      );
    }

    if (smaSeriesRef.current && showSMA) {
      const smaData: { time: UTCTimestamp; value: number }[] = [];
      const period = 14;
      for (let i = period - 1; i < formattedCandles.length; i++) {
        let sum = 0;
        for (let j = 0; j < period; j++) {
          sum += formattedCandles[i - j].close;
        }
        smaData.push({
          time: formattedCandles[i].time,
          value: parseFloat((sum / period).toFixed(2)),
        });
      }
      smaSeriesRef.current.setData(smaData);
    }

    chartApiRef.current.timeScale().fitContent();
  }, [stock.symbol, stock.candles, stock.currentPrice, timeframe, chartType, showSMA, isModal, isDark]);

  const isUp = stock.change >= 0;

  if (isModal) {
    return (
      <div className="fixed inset-0 z-[100] bg-[var(--ts-bg-canvas)] flex flex-col w-full h-full p-2.5 sm:p-4 ts-enter select-none">
        {/* Clean Fullscreen Header */}
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[var(--ts-border-subtle)] shrink-0 gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-full ts-btn-secondary font-semibold text-xs flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div className="flex items-center gap-1.5 font-mono">
              <span className="font-bold text-[var(--ts-text-primary)] text-sm sm:text-base tracking-tight">
                {stock.symbol}
              </span>
              <span className="text-[9px] bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-bold px-2 py-0.5 rounded-full">
                {stock.exchange}
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-1.5 font-mono">
            <span className="text-base sm:text-xl font-bold text-[var(--ts-text-primary)]">
              ₹{stock.currentPrice.toFixed(2)}
            </span>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: isUp ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
                color: isUp ? 'var(--ts-profit)' : 'var(--ts-loss)',
              }}
            >
              {isUp ? '+' : ''}{stock.changePercent.toFixed(2)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 text-[9px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 border"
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
              <span className="truncate max-w-[90px] sm:max-w-none">
                {isRealMarketHours ? 'NSE Live' : marketStatus?.holidayName || 'Closed'}
              </span>
            </span>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full ts-btn-secondary flex items-center justify-center"
              title="Close Full Chart"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between pb-2 gap-1.5 shrink-0 flex-wrap">
          <div className="flex ts-nav-dock p-0.5 rounded-full text-xs">
            {(['1M', '5M', '15M', '1D'] as Timeframe[]).map(tf => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-0.5 rounded-full font-bold font-mono text-[10px] transition-all ${timeframe === tf
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                  }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {hoveredData && (
            <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--ts-text-primary)] ts-nav-dock px-2.5 py-1 rounded-full overflow-x-auto scrollbar-none">
              <span>O:<strong>₹{hoveredData.open?.toFixed(1)}</strong></span>
              <span>H:<strong style={{ color: 'var(--ts-profit)' }}>₹{hoveredData.high?.toFixed(1)}</strong></span>
              <span>L:<strong style={{ color: 'var(--ts-loss)' }}>₹{hoveredData.low?.toFixed(1)}</strong></span>
              <span>C:<strong>₹{hoveredData.close?.toFixed(1)}</strong></span>
            </div>
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            {renderEntryTimerBadge()}
            <div className="flex ts-nav-dock p-0.5 rounded-full">
              <button
                onClick={() => setChartType('CANDLE')}
                className={`p-1.5 rounded-full transition-all ${chartType === 'CANDLE'
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)]'
                  }`}
                title="Candlestick"
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setChartType('LINE')}
                className={`p-1.5 rounded-full transition-all ${chartType === 'LINE'
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)]'
                  }`}
                title="Line Area"
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={() => setShowSMA(!showSMA)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-all ${showSMA
                  ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
                  : 'ts-btn-secondary'
                }`}
            >
              <Activity className="w-3 h-3" />
              <span className="font-mono">SMA</span>
            </button>
          </div>
        </div>

        {/* Chart Canvas */}
        <div
          ref={chartContainerRef}
          className="flex-1 w-full h-full min-h-0 relative rounded-[20px] overflow-hidden border border-[var(--ts-border-subtle)]"
        />
      </div>
    );
  }

  return (
    <div className="ts-card rounded-[20px] p-3.5 sm:p-4 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between pb-3 mb-2.5 border-b border-[var(--ts-border-subtle)] gap-2">
        <div className="flex items-center gap-2.5">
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
              <span className="text-xs text-[var(--ts-text-secondary)] hidden sm:inline truncate max-w-[150px]">
                {stock.name}
              </span>
            </div>

            <div className="flex items-center gap-2 mt-0.5 font-mono">
              <span className="text-lg sm:text-2xl font-bold text-[var(--ts-text-primary)] tracking-tight">
                ₹{stock.currentPrice.toFixed(2)}
              </span>
              <span
                className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: isUp ? 'var(--ts-profit-bg)' : 'var(--ts-loss-bg)',
                  color: isUp ? 'var(--ts-profit)' : 'var(--ts-loss)',
                }}
              >
                {isUp ? '+' : ''}{stock.change.toFixed(2)} ({isUp ? '+' : ''}{stock.changePercent.toFixed(2)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Status Badge */}
        <div className="shrink-0 ml-auto">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap border"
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
            <span>{isRealMarketHours ? 'NSE Live' : 'Market Closed'}</span>
          </span>
        </div>

        {/* OHLCV Readout */}
        {hoveredData ? (
          <div className="w-full sm:w-auto flex items-center gap-2.5 text-[10px] sm:text-xs font-mono text-[var(--ts-text-primary)] bg-[var(--ts-pill-bg)] px-3 py-1 rounded-full overflow-x-auto scrollbar-none">
            <span>O: <strong>₹{hoveredData.open?.toFixed(2)}</strong></span>
            <span>H: <strong style={{ color: 'var(--ts-profit)' }}>₹{hoveredData.high?.toFixed(2)}</strong></span>
            <span>L: <strong style={{ color: 'var(--ts-loss)' }}>₹{hoveredData.low?.toFixed(2)}</strong></span>
            <span>C: <strong>₹{hoveredData.close?.toFixed(2)}</strong></span>
          </div>
        ) : (
          <div className="hidden lg:flex items-center gap-3.5 text-xs font-mono text-[var(--ts-text-secondary)] bg-[var(--ts-pill-bg)] px-3.5 py-1.5 rounded-full">
            <span>Prev: <strong className="text-[var(--ts-text-primary)]">₹{stock.previousClose.toFixed(2)}</strong></span>
            <span>H: <strong style={{ color: 'var(--ts-profit)' }}>₹{stock.dayHigh.toFixed(2)}</strong></span>
            <span>L: <strong style={{ color: 'var(--ts-loss)' }}>₹{stock.dayLow.toFixed(2)}</strong></span>
            <span>52W: <strong className="text-[var(--ts-text-primary)]">₹{stock.week52High}</strong></span>
          </div>
        )}

        {/* Controls Toolbar */}
        <div className="flex items-center justify-between gap-2 w-full flex-wrap sm:flex-nowrap pt-1">
          <div className="flex bg-[var(--ts-pill-bg)] p-0.5 rounded-full text-xs">
            {(['1M', '5M', '15M', '1D'] as Timeframe[]).map(tf => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded-full font-bold font-mono text-[10px] sm:text-xs transition-all ${timeframe === tf
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                  }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {renderEntryTimerBadge()}
            <div className="flex bg-[var(--ts-pill-bg)] p-0.5 rounded-full">
              <button
                onClick={() => setChartType('CANDLE')}
                className={`p-1.5 rounded-full transition-all ${chartType === 'CANDLE'
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                  }`}
                title="Candlestick Chart"
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setChartType('LINE')}
                className={`p-1.5 rounded-full transition-all ${chartType === 'LINE'
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                  }`}
                title="Area Chart"
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={() => setShowSMA(!showSMA)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-all ${showSMA
                  ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)]'
                  : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                }`}
            >
              <Activity className="w-3 h-3" />
              <span className="font-mono">SMA</span>
            </button>
          </div>
        </div>
      </div>

      {/* Market Closed Schedule Notice */}
      {!isRealMarketHours && (
        <div className="mb-2 px-3 py-1.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] flex items-center justify-between text-[11px] text-[var(--ts-text-secondary)] gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 truncate">
            <Clock className="w-3 h-3 shrink-0" />
            <span className="truncate">
              <strong className="text-[var(--ts-text-primary)]">NSE Closed:</strong>{' '}
              {marketStatus?.holidayName || 'Off-Hours'}
            </span>
          </div>
          <span className="text-[10px] font-mono text-[var(--ts-text-primary)] bg-[var(--ts-bg-surface)] px-2 py-0.5 rounded-full border border-[var(--ts-border-subtle)] shrink-0">
            Opens 09:15 AM
          </span>
        </div>
      )}

      {/* Lightweight Charts Container */}
      <div
        ref={chartContainerRef}
        className="flex-1 w-full min-h-[300px] h-[340px] sm:h-[400px] lg:h-full relative rounded-2xl overflow-hidden border border-[var(--ts-border-subtle)]"
      />
    </div>
  );
};
