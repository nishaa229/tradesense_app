const fs = require('fs');

const snapshot = JSON.parse(fs.readFileSync('src/data/liveMarketSnapshot.json', 'utf8'));
let mockStocksContent = fs.readFileSync('src/data/mockStocks.ts', 'utf8');

let updated = 0;
for (const [sym, data] of Object.entries(snapshot)) {
  const symBlockRegex = new RegExp("(symbol:\\s*'" + sym + "',[\\s\\S]*?candles:\\s*generateInitialCandles\\()[0-9.]+(,[\\s\\S]*?\\})");
  const match = mockStocksContent.match(symBlockRegex);
  if (match) {
    let block = match[0];
    const change = parseFloat((data.price - data.prevClose).toFixed(2));
    const changePercent = parseFloat(((change / data.prevClose) * 100).toFixed(2));

    block = block.replace(/(currentPrice:\s*)[0-9.]+/, `$1${data.price}`);
    block = block.replace(/(previousClose:\s*)[0-9.]+/, `$1${data.prevClose}`);
    block = block.replace(/(change:\s*)[-0-9.]+/, `$1${change}`);
    block = block.replace(/(changePercent:\s*)[-0-9.]+/, `$1${changePercent}`);
    if (data.high) block = block.replace(/(dayHigh:\s*)[0-9.]+/, `$1${data.high}`);
    if (data.low) block = block.replace(/(dayLow:\s*)[0-9.]+/, `$1${data.low}`);
    if (data.week52High) block = block.replace(/(week52High:\s*)[0-9.]+/, `$1${data.week52High}`);
    if (data.week52Low) block = block.replace(/(week52Low:\s*)[0-9.]+/, `$1${data.week52Low}`);
    block = block.replace(/(candles:\s*generateInitialCandles\()[0-9.]+/, `$1${data.price}`);

    mockStocksContent = mockStocksContent.replace(match[0], block);
    updated++;
  }
}

// Update Indices
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'NIFTY 50'[\s\S]*?price:\s*)[-0-9.]+/, '$125511.30');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'NIFTY 50'[\s\S]*?change:\s*)[-0-9.]+/, '$1-289.30');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'NIFTY 50'[\s\S]*?changePercent:\s*)[-0-9.]+/, '$1-1.12');

mockStocksContent = mockStocksContent.replace(/(symbol:\s*'BANK NIFTY'[\s\S]*?price:\s*)[-0-9.]+/, '$163292.50');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'BANK NIFTY'[\s\S]*?change:\s*)[-0-9.]+/, '$1-1342.70');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'BANK NIFTY'[\s\S]*?changePercent:\s*)[-0-9.]+/, '$1-2.08');

mockStocksContent = mockStocksContent.replace(/(symbol:\s*'SENSEX'[\s\S]*?price:\s*)[-0-9.]+/, '$182928.49');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'SENSEX'[\s\S]*?change:\s*)[-0-9.]+/, '$1-991.22');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'SENSEX'[\s\S]*?changePercent:\s*)[-0-9.]+/, '$1-1.18');

mockStocksContent = mockStocksContent.replace(/(symbol:\s*'INDIA VIX'[\s\S]*?price:\s*)[-0-9.]+/, '$118.36');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'INDIA VIX'[\s\S]*?change:\s*)[-0-9.]+/, '$11.04');
mockStocksContent = mockStocksContent.replace(/(symbol:\s*'INDIA VIX'[\s\S]*?changePercent:\s*)[-0-9.]+/, '$16.00');

fs.writeFileSync('src/data/mockStocks.ts', mockStocksContent, 'utf8');
console.log('Successfully updated mockStocks.ts with live snapshot for', updated, 'stocks!');

