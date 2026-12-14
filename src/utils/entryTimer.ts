import { Candle } from '../types';

export type EntryTimeframe = '1M' | '5M' | '15M' | '1D';
export type EntryTimerStatus = 'WAITING' | 'TRIGGERED' | 'EXPIRED';

export interface EntrySetupSession {
  key: string; // `${symbol}:${timeframe}`
  triggerPrice: number;
  sma14: number;
  armedAtMs: number;
  armedBarCount: number;
  triggeredAtMs: number | null;
  triggeredBarCount: number | null;
  status: EntryTimerStatus;
}

export function getTimeframeSeconds(timeframe: EntryTimeframe): number {
  switch (timeframe) {
    case '1M':
      return 60;
    case '5M':
      return 300;
    case '15M':
      return 900;
    case '1D':
      return 86400;
  }
}

export function aggregateCandlesByTimeframe(
  candles: Candle[],
  timeframe: EntryTimeframe
): Candle[] {
  if (!candles || candles.length === 0) return [];
  if (timeframe === '1M') return candles;

  const tfMs = getTimeframeSeconds(timeframe) * 1000;
  // Detect typical spacing between source candles
  const avgStepMs =
    candles.length >= 2 && candles[candles.length - 1].timestamp > candles[0].timestamp
      ? (candles[candles.length - 1].timestamp - candles[0].timestamp) / (candles.length - 1)
      : 60000;

  // If timestamps are missing/flat or source already coarser than bucket, group by count cleanly
  if (avgStepMs <= 0 || avgStepMs >= tfMs * 0.9) {
    const groupSize = timeframe === '5M' ? 3 : timeframe === '15M' ? 5 : Math.max(8, Math.ceil(candles.length / 6));
    const grouped: Candle[] = [];
    for (let i = 0; i < candles.length; i += groupSize) {
      const slice = candles.slice(i, i + groupSize);
      if (slice.length === 0) continue;
      grouped.push({
        time: slice[slice.length - 1].time,
        timestamp: slice[slice.length - 1].timestamp,
        open: slice[0].open,
        high: Math.max(...slice.map(c => c.high)),
        low: Math.min(...slice.map(c => c.low)),
        close: slice[slice.length - 1].close,
        volume: slice.reduce((s, c) => s + (c.volume || 0), 0),
      });
    }
    return grouped;
  }

  const buckets = new Map<number, Candle[]>();
  for (const c of candles) {
    const bucketKey = Math.floor((c.timestamp || 0) / tfMs);
    const list = buckets.get(bucketKey) || [];
    list.push(c);
    buckets.set(bucketKey, list);
  }

  const result: Candle[] = [];
  Array.from(buckets.keys())
    .sort((a, b) => a - b)
    .forEach(k => {
      const slice = buckets.get(k)!;
      result.push({
        time: slice[slice.length - 1].time,
        timestamp: slice[slice.length - 1].timestamp,
        open: slice[0].open,
        high: Math.max(...slice.map(c => c.high)),
        low: Math.min(...slice.map(c => c.low)),
        close: slice[slice.length - 1].close,
        volume: slice.reduce((s, c) => s + (c.volume || 0), 0),
      });
    });

  return result;
}

export function createFreshEntrySession(
  symbol: string,
  timeframe: EntryTimeframe,
  candles: Candle[],
  currentPrice: number,
  nowMs: number = Date.now(),
  forceAboveCurrent: boolean = false
): EntrySetupSession {
  const bars = aggregateCandlesByTimeframe(candles, timeframe);
  const recent = bars.slice(-14);
  const sma14 =
    recent.length > 0
      ? recent.reduce((sum, b) => sum + b.close, 0) / recent.length
      : currentPrice;

  const lookback = bars.length > 2 ? bars.slice(-6, -1) : bars;
  const resistanceHigh =
    lookback.length > 0 ? Math.max(...lookback.map(b => b.high)) : currentPrice * 1.003;

  const tfBuffer = timeframe === '1D' ? 0.006 : timeframe === '15M' ? 0.004 : timeframe === '5M' ? 0.0025 : 0.0015;
  let triggerPrice = parseFloat(Math.max(resistanceHigh, sma14).toFixed(2));
  if (forceAboveCurrent && triggerPrice <= currentPrice) {
    triggerPrice = parseFloat((currentPrice * (1 + tfBuffer)).toFixed(2));
  }

  const latestBar = bars[bars.length - 1];
  const alreadyTriggered =
    !forceAboveCurrent &&
    latestBar &&
    currentPrice >= triggerPrice &&
    latestBar.close >= latestBar.open;

  return {
    key: `${symbol.toUpperCase()}:${timeframe}`,
    triggerPrice,
    sma14: parseFloat(sma14.toFixed(2)),
    armedAtMs: nowMs,
    armedBarCount: bars.length,
    triggeredAtMs: alreadyTriggered ? nowMs : null,
    triggeredBarCount: alreadyTriggered ? bars.length : null,
    status: alreadyTriggered ? 'TRIGGERED' : 'WAITING',
  };
}

export function evaluateEntrySessionTick(
  session: EntrySetupSession,
  timeframe: EntryTimeframe,
  candles: Candle[],
  currentPrice: number,
  isMarketOpen: boolean,
  nowMs: number = Date.now()
): {
  nextSession: EntrySetupSession;
  secondsRemainingInBar: number;
  barsElapsed: number;
} {
  const bars = aggregateCandlesByTimeframe(candles, timeframe);
  const tfSec = getTimeframeSeconds(timeframe);
  const tfMs = tfSec * 1000;
  const nowSec = Math.floor(nowMs / 1000);

  // Remaining seconds in active candle window
  let secondsRemainingInBar = tfSec - (nowSec % tfSec);
  if (timeframe === '1D') {
    // Remaining seconds until 15:30 IST NSE close during market hours
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date(nowMs));
    const h = Number(parts.find(p => p.type === 'hour')?.value || 0);
    const m = Number(parts.find(p => p.type === 'minute')?.value || 0);
    const s = Number(parts.find(p => p.type === 'second')?.value || 0);
    const secOfDay = h * 3600 + m * 60 + s;
    const closeSec = 15 * 3600 + 30 * 60;
    secondsRemainingInBar = isMarketOpen && secOfDay < closeSec ? closeSec - secOfDay : 0;
  }

  const candleDelta = Math.max(0, bars.length - session.armedBarCount);
  const wallDelta = isMarketOpen && timeframe !== '1D' ? Math.floor(Math.max(0, nowMs - session.armedAtMs) / tfMs) : 0;
  const barsElapsed = Math.max(candleDelta, wallDelta);

  let nextStatus: EntryTimerStatus = session.status;
  let triggeredAtMs = session.triggeredAtMs;
  let triggeredBarCount = session.triggeredBarCount;

  const latestBar = bars[bars.length - 1];
  const priceBroken =
    currentPrice >= session.triggerPrice ||
    (latestBar ? latestBar.close >= session.triggerPrice && latestBar.close >= latestBar.open : false);

  if (session.status === 'WAITING') {
    if (priceBroken) {
      nextStatus = 'TRIGGERED';
      triggeredAtMs = nowMs;
      triggeredBarCount = bars.length;
    } else if (barsElapsed >= 3) {
      nextStatus = 'EXPIRED';
    }
  } else if (session.status === 'TRIGGERED' && triggeredAtMs !== null) {
    const postTriggerCandleDelta = triggeredBarCount !== null ? Math.max(0, bars.length - triggeredBarCount) : 0;
    const postTriggerWallDelta =
      isMarketOpen && timeframe !== '1D' ? Math.floor(Math.max(0, nowMs - triggeredAtMs) / tfMs) : 0;
    if (Math.max(postTriggerCandleDelta, postTriggerWallDelta) >= 2) {
      nextStatus = 'EXPIRED';
    }
  }

  // Recompute rolling SMA14 dynamically on latest bars
  const recent = bars.slice(-14);
  const sma14 =
    recent.length > 0
      ? parseFloat((recent.reduce((sum, b) => sum + b.close, 0) / recent.length).toFixed(2))
      : currentPrice;

  return {
    nextSession: {
      ...session,
      sma14,
      status: nextStatus,
      triggeredAtMs,
      triggeredBarCount,
    },
    secondsRemainingInBar,
    barsElapsed,
  };
}
