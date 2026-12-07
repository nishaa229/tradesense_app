const https = require('https');
const fs = require('fs');

const symbols = [
  'RELIANCE.NS', 'TMCV.NS', 'TMPV.NS', 'M%26M.NS', 'MARUTI.NS', 'BAJAJ-AUTO.NS',
  'EICHERMOT.NS', 'HEROMOTOCO.NS', 'ONGC.NS', 'BPCL.NS', 'NTPC.NS', 'POWERGRID.NS',
  'COALINDIA.NS', 'HDFCBANK.NS', 'ICICIBANK.NS', 'SBIN.NS', 'AXISBANK.NS', 'KOTAKBANK.NS',
  'INDUSINDBK.NS', 'BAJFINANCE.NS', 'BAJAJFINSV.NS', 'HDFCLIFE.NS', 'SBILIFE.NS',
  'TCS.NS', 'INFY.NS', 'HCLTECH.NS', 'WIPRO.NS', 'TECHM.NS', 'ETERNAL.NS', 'HINDUNILVR.NS',
  'ITC.NS', 'BRITANNIA.NS', 'NESTLEIND.NS', 'TATACONSUM.NS', 'TATASTEEL.NS', 'JSWSTEEL.NS',
  'HINDALCO.NS', 'ADANIENT.NS', 'ADANIPORTS.NS', 'LT.NS', 'ULTRACEMCO.NS', 'GRASIM.NS',
  'SUNPHARMA.NS', 'DRREDDY.NS', 'CIPLA.NS', 'APOLLOHOSP.NS', 'BHARTIARTL.NS', 'TITAN.NS',
  'TRENT.NS', 'ASIANPAINT.NS', 'SHRIRAMFIN.NS', 'TATAPOWER.NS', 'BEL.NS', 'HAL.NS', 'JIOFIN.NS'
];

async function fetchQuote(sym) {
  return new Promise(resolve => {
    https.get('https://query1.finance.yahoo.com/v8/finance/chart/' + sym + '?interval=5m&range=1d', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    }, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const res0 = JSON.parse(d).chart.result[0];
          const meta = res0.meta;
          const timestamps = res0.timestamp || [];
          const quote = res0.indicators.quote[0] || {};
          const cleanSym = sym.replace('.NS', '').replace('%26', '&');
          
          // Form candles array
          const candles = [];
          for (let i = 0; i < timestamps.length; i++) {
            if (quote.open[i] != null && quote.close[i] != null) {
              const dt = new Date(timestamps[i] * 1000);
              candles.push({
                time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                timestamp: timestamps[i] * 1000,
                open: parseFloat(quote.open[i].toFixed(2)),
                high: parseFloat(quote.high[i].toFixed(2)),
                low: parseFloat(quote.low[i].toFixed(2)),
                close: parseFloat(quote.close[i].toFixed(2)),
                volume: quote.volume[i] || 1000
              });
            }
          }

          resolve({
            sym: cleanSym,
            price: meta.regularMarketPrice,
            prevClose: meta.chartPreviousClose || meta.previousClose,
            high: meta.regularMarketDayHigh || meta.dayHigh,
            low: meta.regularMarketDayLow || meta.dayLow,
            volume: meta.regularMarketVolume,
            week52High: meta.fiftyTwoWeekHigh,
            week52Low: meta.fiftyTwoWeekLow,
            candles
          });
        } catch (e) { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });
}

async function run() {
  const map = {};
  for (const s of symbols) {
    const q = await fetchQuote(s);
    if (q) {
      map[q.sym] = q;
    }
  }

  // Also map TATAMOTORS to TMCV (Commercial/Main NSE entity)
  if (map['TMCV']) {
    map['TATAMOTORS'] = {
      ...map['TMCV'],
      sym: 'TATAMOTORS'
    };
  }

  // Map ZOMATO to ETERNAL
  if (map['ETERNAL']) {
    map['ZOMATO'] = {
      ...map['ETERNAL'],
      sym: 'ZOMATO'
    };
  }

  fs.writeFileSync('src/data/liveMarketSnapshot.json', JSON.stringify(map, null, 2));
  console.log('Successfully saved snapshot for', Object.keys(map).length, 'stocks!');
}

run();

