// marketController.js
//
// IMPORTANT ARCHITECTURE NOTE:
// This controller is a lightweight, fast-path market data layer. It computes
// its own simplified RSI and a basic threshold-based Buy/Sell/Hold "signal"
// directly in JavaScript, using live data fetched straight from Yahoo
// Finance. It is intentionally separate from, and simpler than, the trained
// ML ensemble in /ml/predict.py (Random Forest + HistGradientBoosting,
// proxied via aiController.js -> /api/check-behavior).
//
// Use this layer for fast page-load display data (price, RSI, day high/low,
// 52-week range). Use /api/check-behavior for the actual trained model's
// market-state prediction (Stable / Crash Risk / Surge Potential) and for
// behavioral bias detection.

function calculateRSI(prices) {
  if (prices.length < 15) return 50;
  let gains = 0, losses = 0;
  for (let i = prices.length - 14; i < prices.length; i++) {
    let diff = prices[i] - prices[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / 14, avgLoss = losses / 14;
  return avgLoss === 0 ? 100 : 100 - (100 / (1 + (avgGain / avgLoss)));
}

exports.predict = async (req, res) => {
  try {
    let symbol = req.params.symbol.toUpperCase();
    if (!symbol.includes('.')) {
      symbol += '.NS';
    }
    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=3mo`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'application/json',
        'Referer': 'https://finance.yahoo.com/'
      }
    });

    if (response.status === 429) {
      return res.status(429).json({ error: "Yahoo Finance is throttling requests. Wait 2 minutes." });
    }

    const data = await response.json();
    const result = data.chart.result[0];
    const timestamps = result.timestamp;
    const closePrices = result.indicators.quote[0].close;

    const quotes = timestamps.map((ts, i) => ({
      date: new Date(ts * 1000),
      close: closePrices[i]
    })).filter(q => q.close != null);

    if (quotes.length < 15) return res.status(404).json({ error: "Not enough historical data" });

    const currentPrice = quotes[quotes.length - 1].close;
    const prevPrice = quotes[quotes.length - 5].close;
    const priceRunup = ((currentPrice - prevPrice) / prevPrice) * 100;
    const rsi = calculateRSI(quotes.map(q => q.close));

    res.json({
      symbol: symbol.endsWith('.NS') ? symbol.slice(0, -3) : symbol,
      current_price: currentPrice.toFixed(2),
      change_percent: priceRunup.toFixed(2),
      rsi: rsi.toFixed(2),
      // NOTE: this "signal" is a simple, hardcoded RSI threshold rule
      // (RSI>70 => SELL, RSI<30 => BUY, else HOLD). It is NOT the trained
      // ML model's output. The model's prediction (Stable/Crash Risk/Surge
      // Potential) is only available via POST /api/check-behavior.
      signal: rsi > 70 ? "SELL" : (rsi < 30 ? "BUY" : "HOLD"),
      last_trained: new Date().toLocaleDateString(),
      market_info: {
        fiftyTwoWeekHigh: result.meta.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: result.meta.fiftyTwoWeekLow,
        dayHigh: result.meta.regularMarketDayHigh,
        dayLow: result.meta.regularMarketDayLow,
        volume: result.meta.regularMarketVolume,
        shortName: result.meta.shortName || result.meta.longName || result.meta.symbol
      },
      history: quotes.slice(-30).map(q => ({
        date: q.date.toISOString().split('T')[0],
        price: q.close.toFixed(2)
      }))
    });
  } catch (err) {
    res.status(500).json({ error: "Yahoo Finance connection failed." });
  }
};

exports.searchStocks = async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) return res.status(400).json({ error: "Query is required" });

    const response = await fetch(`https://query2.finance.yahoo.com/v1/finance/search?q=${query}&quotesCount=10`, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });
    
    if (!response.ok) throw new Error("Yahoo Finance API Error");
    
    const data = await response.json();
    const results = data.quotes.filter(q => q.quoteType === 'EQUITY').map(q => ({
      symbol: q.symbol,
      shortname: q.shortname || q.longname,
      exchDisp: q.exchDisp
    }));

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: "Failed to search stocks" });
  }
};

exports.getQuotes = async (req, res) => {
  try {
    const symbolsParam = req.query.symbols;
    if (!symbolsParam) return res.status(400).json({ error: "Symbols are required" });

    const symbols = symbolsParam.split(',');
    
    const promises = symbols.map(async (sym) => {
      let formatSym = sym.toUpperCase();
      if (!formatSym.includes('.')) {
        formatSym += '.NS';
      }

      const response = await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${formatSym}?interval=1d&range=1d`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
        }
      });
      if (!response.ok) return null;
      const data = await response.json();
      if (!data.chart || !data.chart.result || data.chart.result.length === 0) return null;
      
      const meta = data.chart.result[0].meta;
      return {
        symbol: meta.symbol,
        shortName: meta.shortName || meta.longName || meta.symbol,
        price: meta.regularMarketPrice,
        changePercent: meta.chartPreviousClose ? ((meta.regularMarketPrice - meta.chartPreviousClose) / meta.chartPreviousClose) * 100 : 0,
        volume: meta.regularMarketVolume || 0
      };
    });

    let results = await Promise.all(promises);
    results = results.filter(r => r !== null);

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: "Failed to get quotes" });
  }
};
