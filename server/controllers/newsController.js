
// newsController.js - Aggregates stock news from Yahoo Finance + StockTwits social feed

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Accept': 'application/json',
  'Referer': 'https://finance.yahoo.com/'
};

// Fetch latest news articles for a stock from Google News RSS (always related to stocks)
async function fetchStockNews(symbol) {
  try {
    const hl = symbol.includes('.NS') || symbol.includes('.BSE') ? 'en-IN' : 'en-US';
    const gl = symbol.includes('.NS') || symbol.includes('.BSE') ? 'IN' : 'US';
    const ceid = symbol.includes('.NS') || symbol.includes('.BSE') ? 'IN:en' : 'US:en';
    
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(symbol)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
      }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>([\s\S]*?)<\/item>/g) || [];
    
    const articles = items.slice(0, 8).map((item, idx) => {
      const titleRaw = item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
      const link = item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
      const pubDate = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
      const publisher = item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || 'News';
      
      let title = titleRaw;
      if (title.endsWith(` - ${publisher}`)) {
        title = title.substring(0, title.length - (publisher.length + 3));
      }
      
      const timeMs = Date.parse(pubDate);
      const providerPublishTime = !isNaN(timeMs) ? Math.floor(timeMs / 1000) : Math.floor(Date.now() / 1000);
      
      // Decode common HTML entities
      title = title
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&#39;/g, "'");
      
      return {
        id: `${link}-${idx}`,
        title,
        publisher,
        link,
        providerPublishTime,
        thumbnail: null, // RSS does not have thumbnails, frontend hides fallback cleanly
        type: 'news',
        source: 'Google News'
      };
    });
    return articles;
  } catch (e) {
    console.error('Google news fetch error:', e.message);
    return [];
  }
}

// Fetch social sentiment messages from StockTwits (no API key needed)
async function fetchStockTwits(symbol) {
  try {
    // StockTwits uses US ticker format — strip .NS suffix for Indian stocks
    const twitsSymbol = symbol.replace('.NS', '').replace('.BSE', '');
    const url = `https://api.stocktwits.com/api/2/streams/symbol/${twitsSymbol}.json?limit=10`;
    const res = await fetch(url, {
      headers: HEADERS
    });
    if (!res.ok) {
      console.warn(`StockTwits API returned status ${res.status}`);
      return { messages: [], bullish: 0, bearish: 0 };
    }
    const data = await res.json();
    if (data.response?.status !== 200) return { messages: [], bullish: 0, bearish: 0 };

    const messages = (data.messages || []).slice(0, 8).map(msg => ({
      id: msg.id,
      body: msg.body,
      created_at: msg.created_at,
      username: msg.user?.username,
      name: msg.user?.name,
      avatar: msg.user?.avatar_url_ssl,
      sentiment: msg.entities?.sentiment?.basic || null, // 'Bullish' | 'Bearish' | null
      likes: msg.likes?.total || 0,
      source: 'StockTwits'
    }));

    const bullish = messages.filter(m => m.sentiment === 'Bullish').length;
    const bearish = messages.filter(m => m.sentiment === 'Bearish').length;

    return { messages, bullish, bearish };
  } catch (e) {
    console.error('StockTwits fetch error:', e.message);
    return { messages: [], bullish: 0, bearish: 0 };
  }
}

exports.getStockNews = async (req, res) => {
  try {
    let symbol = req.params.symbol.toUpperCase();
    if (!symbol.includes('.')) symbol += '.NS';

    // Fetch sources sequentially to prevent undici connection pool crashes
    const yahooArticles = await fetchStockNews(symbol);
    const stockTwitsData = await fetchStockTwits(symbol);

    // Compute overall social sentiment score
    const totalSentiment = stockTwitsData.bullish + stockTwitsData.bearish;
    const sentimentScore = totalSentiment > 0
      ? Math.round((stockTwitsData.bullish / totalSentiment) * 100)
      : null;

    res.json({
      symbol: symbol.endsWith('.NS') ? symbol.slice(0, -3) : symbol,
      news: yahooArticles,
      social: {
        messages: stockTwitsData.messages,
        bullish: stockTwitsData.bullish,
        bearish: stockTwitsData.bearish,
        sentimentScore // 0-100, higher = more bullish
      }
    });
  } catch (err) {
    console.error('News controller error:', err);
    res.status(500).json({ error: 'Failed to fetch news data.' });
  }
};
