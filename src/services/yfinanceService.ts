import { Stock, Candle } from '../types';
import { generateInitialCandles } from '../data/mockStocks';

export interface YahooSearchResultItem {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  type: string;
  rawSymbol: string;
}

// Localhost par relative '/api/yfinance' chalega (Vite proxy ke through),
// aur production (Vercel) par seedha aapka Render backend call hoga.
const API_BASE =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? ''
    : 'https://tradesense-app-iwo0.onrender.com';

// Fetch live quote for any ticker via backend proxy
export async function fetchLiveQuote(
  rawSymbol: string
): Promise<(Partial<Stock> & { candles?: Candle[] }) | null> {
  const symbolWithExt =
    rawSymbol.startsWith('^') || rawSymbol.includes('.')
      ? rawSymbol
      : `${rawSymbol}.NS`;
  const enc = encodeURIComponent(symbolWithExt);
  const cacheBust = Date.now();

  const url = `${API_BASE}/api/yfinance/v8/finance/chart/${enc}?interval=5m&range=1d&_t=${cacheBust}`;

  try {
    const res = await fetch(url, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return null;

    const meta = result.meta;
    const price = meta.regularMarketPrice || meta.chartPreviousClose || 100;
    const prevClose = meta.chartPreviousClose || meta.previousClose || price;
    const change = parseFloat((price - prevClose).toFixed(2));
    const changePercent = parseFloat(((change / prevClose) * 100).toFixed(2));

    const timestamps = result.timestamp || [];
    const quoteData = result.indicators?.quote?.[0] || {};
    const candles: Candle[] = [];

    if (timestamps.length > 0 && quoteData.open) {
      for (let i = 0; i < timestamps.length; i++) {
        if (quoteData.open[i] != null && quoteData.close[i] != null) {
          const dt = new Date(timestamps[i] * 1000);
          candles.push({
            time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: timestamps[i] * 1000,
            open: parseFloat(quoteData.open[i].toFixed(2)),
            high: parseFloat((quoteData.high?.[i] ?? quoteData.open[i]).toFixed(2)),
            low: parseFloat((quoteData.low?.[i] ?? quoteData.open[i]).toFixed(2)),
            close: parseFloat(quoteData.close[i].toFixed(2)),
            volume: quoteData.volume?.[i] || 1000,
          });
        }
      }
    }

    return {
      currentPrice: price,
      previousClose: prevClose,
      dayHigh: meta.regularMarketDayHigh || meta.dayHigh || price,
      dayLow: meta.regularMarketDayLow || meta.dayLow || price,
      change,
      changePercent,
      week52High: meta.fiftyTwoWeekHigh || parseFloat((price * 1.3).toFixed(2)),
      week52Low: meta.fiftyTwoWeekLow || parseFloat((price * 0.75).toFixed(2)),
      volume: meta.regularMarketVolume || 1000000,
      candles: candles.length > 0 ? candles : undefined,
    };
  } catch {
    return null;
  }
}

// Search all NSE / BSE companies dynamically via backend proxy
export async function searchAllIndianStocks(
  query: string
): Promise<YahooSearchResultItem[]> {
  const q = query.trim();
  if (!q) return [];

  const enc = encodeURIComponent(q);
  const url = `${API_BASE}/api/yfinance/v1/finance/search?q=${enc}&quotesCount=15&newsCount=0`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const data = await res.json();
    const quotes = data?.quotes || [];

    const filtered: YahooSearchResultItem[] = [];

    for (const item of quotes) {
      const sym = item.symbol || '';
      const exchDisp = (item.exchDisp || '').toUpperCase();
      const isNSE = sym.endsWith('.NS') || exchDisp === 'NSE';
      const isBSE =
        sym.endsWith('.BO') || exchDisp === 'BSE' || exchDisp === 'BOMBAY';

      if (isNSE || isBSE) {
        const cleanSymbol = sym.replace(/\.(NS|BO)$/i, '');
        filtered.push({
          symbol: cleanSymbol,
          name: item.shortname || item.longname || cleanSymbol,
          exchange: isNSE ? 'NSE' : 'BSE',
          type: item.quoteType || 'EQUITY',
          rawSymbol: sym,
        });
      }
    }

    return filtered;
  } catch {
    return [];
  }
}

// Dynamically create or convert Yahoo item into full Stock object
export async function fetchStockAsEntity(
  item: YahooSearchResultItem
): Promise<Stock> {
  const quote = await fetchLiveQuote(
    item.rawSymbol ||
    (item.exchange === 'BSE' ? `${item.symbol}.BO` : `${item.symbol}.NS`)
  );
  const price = quote?.currentPrice || 100.0;
  const prevClose = quote?.previousClose || price;
  const change = quote?.change ?? parseFloat((price - prevClose).toFixed(2));
  const changePercent =
    quote?.changePercent ?? parseFloat(((change / prevClose) * 100).toFixed(2));

  return {
    symbol: item.symbol,
    name: item.name,
    exchange: item.exchange,
    sector: 'NSE / BSE Equity',
    currentPrice: price,
    previousClose: prevClose,
    dayHigh: quote?.dayHigh || price,
    dayLow: quote?.dayLow || price,
    volume: quote?.volume || 1200000,
    change,
    changePercent,
    marketCap: `₹${Math.round(price * 250).toLocaleString('en-IN')} Cr`,
    peRatio: parseFloat((20 + (price % 25)).toFixed(1)),
    week52High: quote?.week52High || parseFloat((price * 1.25).toFixed(2)),
    week52Low: quote?.week52Low || parseFloat((price * 0.75).toFixed(2)),
    candles:
      quote?.candles && quote.candles.length > 0
        ? quote.candles
        : generateInitialCandles(price, 0.003, 45),
  };
}

// Fetch real-time quotes for benchmark indices
export async function fetchLiveIndices(): Promise<
  { symbol: string; price: number; change: number; changePercent: number }[]
> {
  const indexTickers = [
    { key: '^NSEI', name: 'NIFTY 50' },
    { key: '^NSEBANK', name: 'BANK NIFTY' },
    { key: '^BSESN', name: 'SENSEX' },
    { key: '^INDIAVIX', name: 'INDIA VIX' },
  ];

  const results: {
    symbol: string;
    price: number;
    change: number;
    changePercent: number;
  }[] = [];

  for (const item of indexTickers) {
    try {
      const q = await fetchLiveQuote(item.key);
      if (q && q.currentPrice) {
        results.push({
          symbol: item.name,
          price: q.currentPrice,
          change: q.change ?? 0,
          changePercent: q.changePercent ?? 0,
        });
      }
    } catch {
      // ignore single index failure
    }
  }

  return results;
}