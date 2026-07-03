import { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, Compass, TrendingUp, TrendingDown, Activity, AlertCircle, Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

function MarketExplorer({ user }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [query, setQuery] = useState('');
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const defaultStocks = ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS', 'SBIN.NS'];

  useEffect(() => {
    if (!query) {
      fetchQuotes(defaultStocks.join(','));
    } else {
      const timeoutId = setTimeout(() => {
        searchStocks(query);
      }, 500); // debounce search
      return () => clearTimeout(timeoutId);
    }
  }, [query]);

  const fetchQuotes = async (symbols) => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`http://localhost:5000/api/market/quotes?symbols=${symbols}`);
      setStocks(response.data);
    } catch (err) {
      setError("Failed to fetch stock quotes.");
    }
    setLoading(false);
  };

  const searchStocks = async (searchQuery) => {
    setLoading(true);
    setError('');
    try {
      // First get search results to find symbols
      const searchRes = await axios.get(`http://localhost:5000/api/market/search?q=${searchQuery}`);
      if (searchRes.data && searchRes.data.length > 0) {
        // Extract symbols and get their quotes
        const symbols = searchRes.data.map(item => item.symbol).join(',');
        await fetchQuotes(symbols);
      } else {
        setStocks([]);
      }
    } catch (err) {
      setError("Failed to search stocks.");
      setStocks([]);
    }
    setLoading(false);
  };

  const handleStockClick = (symbol) => {
    // Navigate to stock detail page
    navigate(`/stock/${symbol}`);
  };

  const [filter, setFilter] = useState('All');

  const filteredStocks = stocks.filter(stock => {
    if (filter === 'All') return true;
    if (filter === 'Gainers') return stock.changePercent > 0;
    if (filter === 'Losers') return stock.changePercent < 0;
    if (filter === 'Finance') return stock.shortName?.toLowerCase().includes('bank') || stock.symbol.toLowerCase().includes('bank');
    if (filter === 'Tech') return ['TCS.NS', 'INFY.NS', 'WIPRO.NS', 'HCLTECH.NS'].includes(stock.symbol);
    return true;
  });

  return (
    <div className={`min-h-screen w-full selection:bg-blue-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>
      {/* Hero Section */}
      <div className="relative overflow-hidden pt-20 pb-16 px-4 md:px-10 border-b border-slate-800/50">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-blue-600/10 blur-[120px] rounded-full -z-10"></div>
        <div className="max-w-[1600px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase tracking-widest animate-pulse">
                <Activity className="h-3 w-3" /> Live Market Data
              </div>
              <h1 className="text-5xl md:text-7xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-b from-white to-slate-400">
                Market <span className="text-blue-500">Explorer</span>
              </h1>
              <p className="text-slate-400 text-lg md:text-xl font-medium max-w-2xl leading-relaxed">
                Unlock real-time insights and discover high-potential opportunities across global markets with our advanced tracking engine.
              </p>
            </div>
            
            {/* Market Quick Stats */}
            <div className="flex gap-4 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
              {[
                { name: 'NIFTY 50', val: '22,453.30', chg: '+0.85%', up: true },
                { name: 'SENSEX', val: '74,120.45', chg: '+0.92%', up: true },
                { name: 'BANK NIFTY', val: '47,820.15', chg: '-0.12%', up: false }
              ].map((idx) => (
                <div key={idx.name} className="flex-shrink-0 bg-slate-800/40 backdrop-blur-md border border-slate-700/50 p-4 rounded-2xl min-w-[200px] hover:border-slate-500/50 transition-colors cursor-default group">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">{idx.name}</p>
                    <div className="w-1 h-1 rounded-full bg-blue-500 animate-ping group-hover:bg-green-500"></div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-mono font-bold italic">{idx.val}</span>
                    <span className={`text-sm font-bold flex items-center gap-1 ${idx.up ? 'text-green-400' : 'text-red-400'}`}>
                      {idx.up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                      {idx.chg}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 md:px-10 pt-12 pb-24">
        {/* Actions Bar */}
        <div className="flex flex-col lg:flex-row gap-8 items-center justify-between mb-16">
          {/* Enhanced Search */}
          <div className="w-full lg:max-w-2xl group">
            <div className="relative overflow-hidden rounded-[24px] bg-slate-800/40 border border-slate-700 backdrop-blur-sm transition-all duration-300 focus-within:border-blue-500/50 focus-within:bg-slate-800/80 focus-within:shadow-[0_0_40px_rgba(59,130,246,0.1)]">
              <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none">
                <Search className="h-6 w-6 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent pl-16 pr-20 py-5 outline-none text-white text-lg placeholder-slate-500 font-medium"
                placeholder="Search stocks, indices, or sectors..."
              />
              {query && (
                <button 
                  onClick={() => setQuery('')}
                  className="absolute inset-y-0 right-6 flex items-center text-slate-500 hover:text-white transition-colors"
                >
                  <AlertCircle className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>

          {/* Quick Filters */}
          <div className="flex items-center gap-3 overflow-x-auto w-full lg:w-auto pb-2 lg:pb-0 no-scrollbar">
            <span className="text-slate-500 text-sm font-bold flex items-center gap-2 mr-2 whitespace-nowrap">
              <Filter className="h-4 w-4" /> FILTERS
            </span>
            {['All', 'Gainers', 'Losers', 'Tech', 'Finance'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-6 py-2.5 rounded-full text-sm font-bold border transition-all whitespace-nowrap ${
                  filter === f 
                  ? 'bg-blue-500 border-blue-400 text-white shadow-[0_0_20px_rgba(59,130,246,0.3)]' 
                  : 'border-slate-700 bg-slate-800/30 text-slate-400 hover:bg-slate-700 hover:border-slate-500 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Content Section */}
        {loading && stocks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="relative">
              <Activity className="h-16 w-16 text-blue-500 animate-pulse" />
              <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full"></div>
            </div>
            <p className="mt-6 text-slate-400 text-lg font-medium animate-pulse">Syncing with global exchanges...</p>
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto flex flex-col items-center justify-center p-12 bg-red-500/5 border border-red-500/20 rounded-[32px] text-center">
            <div className="bg-red-500/10 p-4 rounded-full mb-6">
              <AlertCircle className="h-12 w-12 text-red-500" />
            </div>
            <h3 className="text-xl font-bold mb-2">Connection Interrupted</h3>
            <p className="text-red-400/80 mb-6">{error}</p>
            <button 
              onClick={() => query ? searchStocks(query) : fetchQuotes(defaultStocks.join(','))}
              className="px-8 py-3 bg-red-500 hover:bg-red-600 rounded-xl font-bold transition-colors"
            >
              Retry Sync
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold flex items-center gap-3">
                {query ? 'Search Results' : 'Market Leaders'}
                <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 text-xs font-bold">{filteredStocks.length} Assets</span>
              </h2>
              <p className="text-slate-500 text-sm font-medium">Sorted by Volume</p>
            </div>

            {filteredStocks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                {filteredStocks.map((stock) => (
                  <div
                    key={stock.symbol}
                    onClick={() => handleStockClick(stock.symbol)}
                    className="group relative bg-slate-800/30 border border-slate-700/50 rounded-[28px] p-6 hover:bg-slate-800/60 hover:border-blue-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(59,130,246,0.1)] transition-all duration-500 cursor-pointer overflow-hidden h-[220px]"
                  >
                    {/* Hover Glow Effect */}
                    <div className="absolute -top-24 -right-24 w-48 h-48 bg-blue-500/10 blur-[60px] rounded-full group-hover:bg-blue-500/20 transition-colors"></div>

                    <div className="relative z-10 flex flex-col h-full">
                      <div className="flex justify-between items-start mb-6">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-2xl font-black font-mono tracking-tighter group-hover:text-blue-400 transition-colors">
                              {stock.symbol.replace('.NS', '')}
                            </h3>
                            <div className="px-1.5 py-0.5 rounded-sm bg-slate-700 text-[10px] font-bold text-slate-400 uppercase">EQ</div>
                          </div>
                          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider line-clamp-1 h-4 max-w-[150px]">
                            {stock.shortName || 'Unknown Company'}
                          </p>
                        </div>
                        <div className={`p-2 rounded-xl border ${stock.changePercent >= 0 ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                           {stock.changePercent >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                        </div>
                      </div>

                      <div className="mt-auto">
                        <div className="flex items-end justify-between">
                          <div>
                            <span className="text-slate-500 text-[10px] font-black uppercase tracking-widest block mb-1">Last Price</span>
                            <div className="text-3xl font-mono font-bold leading-none">
                              <span className="text-slate-500 text-xl mr-1">₹</span>
                              {stock.price?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || 'N/A'}
                            </div>
                          </div>
                          <div className="text-right">
                             <div className={`text-xl font-mono font-black ${stock.changePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                {stock.changePercent > 0 && '+'}
                                {stock.changePercent?.toFixed(2) || '0.00'}%
                             </div>
                             <p className="text-slate-500 text-[10px] font-bold">Vol: {stock.volume >= 1000000 ? (stock.volume / 1000000).toFixed(1) + 'M' : (stock.volume / 1000).toFixed(1) + 'K'}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-32 flex flex-col items-center justify-center text-center max-w-sm mx-auto">
                <div className="bg-slate-800/50 p-6 rounded-full mb-8 border border-slate-700">
                  <Search className="h-10 w-10 text-slate-500" />
                </div>
                <h3 className="text-xl font-bold mb-2">No Matching Assets</h3>
                <p className="text-slate-500">We couldn't find any stocks matching the current filter and search query. Try broadening your criteria.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default MarketExplorer;
