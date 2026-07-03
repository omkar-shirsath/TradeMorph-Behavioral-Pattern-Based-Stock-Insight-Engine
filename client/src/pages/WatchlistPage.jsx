import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Star, TrendingUp, TrendingDown, Activity, ArrowRight, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

function WatchlistPage({ user, onUpdateWatchlist }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [watchlistData, setWatchlistData] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function fetchWatchlistPrices() {
    if (!user || !user.watchlist || user.watchlist.length === 0) {
      setWatchlistData([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const symbols = user.watchlist.join(',');
      const response = await axios.get(`http://localhost:5000/api/market/quotes?symbols=${symbols}`);

      // Sort to match watchlist order or by name
      const sortedData = response.data.sort((a, b) => a.symbol.localeCompare(b.symbol));
      setWatchlistData(sortedData);
    } catch (err) {
      console.error("Failed to fetch live watchlist prices", err);
      // Construct fallback UI
      const fallback = user.watchlist.map(sym => ({
        symbol: sym,
        shortName: "Unavailable",
        price: 0,
        changePercent: 0,
        volume: 0
      }));
      setWatchlistData(fallback);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchWatchlistPrices();
  }, [user]);

  const removeFromWatchlist = async (symbol, e) => {
    e.stopPropagation(); // Prevent triggering row click
    if (!user) return;
    try {
      const res = await axios.post('http://localhost:5000/api/watchlist/toggle', {
        userId: user.id,
        symbol: symbol
      });
      if (onUpdateWatchlist) {
        onUpdateWatchlist(res.data.watchlist);
      }
      // Optimistically remove from view
      setWatchlistData(prev => prev.filter(item => item.symbol !== symbol));
    } catch {
      console.error("Watchlist Error");
    }
  };

  const formatCurrency = (val) => Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const formatVolume = (val) => Number(val).toLocaleString('en-IN');

  // Calculate Telemetry
  const avgChange = watchlistData.length > 0
    ? watchlistData.reduce((sum, item) => sum + item.changePercent, 0) / watchlistData.length
    : 0;
  const topGainer = watchlistData.length > 0
    ? [...watchlistData].sort((a, b) => b.changePercent - a.changePercent)[0]
    : null;

  return (
    <div className={`min-h-screen w-full selection:bg-amber-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>

      {/* Cinematic Monitoring Header */}
      <div className="relative overflow-hidden pt-20 pb-12 px-4 md:px-10 border-b border-slate-800/50">
        <div className="absolute top-0 right-0 w-[800px] h-[400px] bg-amber-600/10 blur-[120px] rounded-full -z-10"></div>
        <div className="max-w-[1850px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-8 px-8">
          <div className="space-y-3">
            <h1 className="text-5xl md:text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-amber-100 to-amber-400 tracking-tighter">
              Active <span className="text-amber-500">Watchlist</span>
            </h1>
            <p className="text-slate-400 text-lg font-medium flex items-center gap-2">
              <Activity className="w-5 h-5 text-amber-500/50" />
              Real-time telemetry for <span className="text-white font-bold">{watchlistData.length}</span> monitored assets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => navigate('/explore')}
              className="group relative py-4 px-8 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 hover:border-amber-500/50 text-white font-black rounded-2xl overflow-hidden transition-all shadow-2xl active:scale-95 flex items-center gap-3 italic uppercase tracking-widest text-sm"
            >
              Discover Assets <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1850px] mx-auto px-4 md:px-8 py-12 space-y-12 pb-24">

        {loading ? (
          <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-xl rounded-[40px] p-24 text-center shadow-2xl flex flex-col items-center">
            <div className="relative mb-8">
              <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full animate-pulse"></div>
              <Activity className="w-16 h-16 text-blue-500 animate-spin relative z-10" />
            </div>
            <h2 className="text-2xl font-black text-white italic tracking-tighter uppercase mb-2">Syncing Neural Grid</h2>
            <p className="text-slate-500 font-medium">Calibrating live market data feeds...</p>
          </div>
        ) : watchlistData.length === 0 ? (
          <div className="relative group overflow-hidden bg-slate-800/20 border border-dashed border-slate-700 rounded-[50px] p-24 text-center transition-all hover:bg-slate-800/30">
            <div className="absolute inset-0 bg-amber-500/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
            <div className="relative z-10 flex flex-col items-center">
              <div className="bg-slate-900 border border-slate-800 p-10 rounded-[35px] mb-8 shadow-2xl group-hover:scale-110 transition-transform">
                <Star className="w-20 h-20 text-slate-700 italic group-hover:text-amber-500 transition-colors" />
              </div>
              <h2 className="text-4xl font-black text-white mb-4 tracking-tighter italic uppercase">Watchlist Void</h2>
              <p className="text-slate-500 max-w-sm mx-auto mb-12 text-lg font-medium leading-relaxed">
                Your tracking grid is currently offline. Deploy the explorer algorithms to find promising market vectors.
              </p>
              <button
                onClick={() => navigate('/explore')}
                className="group relative py-5 px-12 bg-amber-600 hover:bg-amber-500 text-white font-black rounded-[24px] overflow-hidden transition-all shadow-xl shadow-amber-900/40 active:scale-95"
              >
                <div className="relative z-10 flex items-center gap-3 uppercase tracking-widest text-sm italic">
                  Initiate Market Scan <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Telemetry Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

              {/* Monitored Assets */}
              <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-amber-500/50 transition-all duration-500">
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-500/10 blur-[40px] rounded-full group-hover:bg-amber-500/20 transition-colors"></div>
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex justify-between items-start mb-6">
                    <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20">
                      <Star className="w-6 h-6 text-amber-500 fill-amber-500/20" />
                    </div>
                    <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">Grid Status</div>
                  </div>
                  <div>
                    <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Active Monitors</p>
                    <h2 className="text-5xl font-mono font-bold leading-none tracking-tighter text-white">
                      {watchlistData.length}
                      <span className="text-slate-600 text-xl ml-2 italic">PTS</span>
                    </h2>
                  </div>
                </div>
              </div>

              {/* Avg Sentiment */}
              <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-blue-500/50 transition-all duration-500">
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-blue-500/10 blur-[40px] rounded-full group-hover:bg-blue-500/20 transition-colors"></div>
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex justify-between items-start mb-6">
                    <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-500/20">
                      <Activity className="w-6 h-6 text-blue-400" />
                    </div>
                    <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sentiment</div>
                  </div>
                  <div>
                    <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Avg Volatility</p>
                    <h2 className={`text-5xl font-mono font-bold leading-none tracking-tighter ${avgChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {avgChange >= 0 ? '+' : ''}{avgChange.toFixed(2)}
                      <span className="text-slate-600 text-xl ml-1 italic">%</span>
                    </h2>
                  </div>
                </div>
              </div>

              {/* Top Gainer */}
              <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-emerald-500/50 transition-all duration-500">
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-500/10 blur-[40px] rounded-full group-hover:bg-emerald-500/20 transition-colors"></div>
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex justify-between items-start mb-6">
                    <div className="p-3 bg-emerald-500/10 rounded-2xl border border-emerald-500/20">
                      <TrendingUp className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">Alpha Lead</div>
                  </div>
                  {topGainer ? (
                    <div>
                      <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">{topGainer.symbol} Velocity</p>
                      <h2 className="text-5xl font-mono font-bold leading-none tracking-tighter text-emerald-400">
                        +{topGainer.changePercent.toFixed(2)}
                        <span className="text-slate-600 text-xl ml-1 italic">%</span>
                      </h2>
                    </div>
                  ) : (
                    <div className="flex items-center text-slate-600 italic text-sm font-medium">Calculating Alpha...</div>
                  )}
                </div>
              </div>

            </div>

            {/* Tracking Terminal */}
            <div className="bg-slate-800/20 border border-slate-700/50 rounded-[40px] overflow-hidden shadow-2xl backdrop-blur-lg flex flex-col">
              <div className="p-8 border-b border-slate-800/50 flex justify-between items-center">
                <h3 className="text-2xl font-black italic flex items-center gap-3">
                  <Activity className="w-6 h-6 text-amber-500" />
                  Tracking Terminal
                </h3>
                <div className="px-4 py-1.5 bg-slate-800/80 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest border border-slate-700/50">
                  Live Telemetry Engaged
                </div>
              </div>
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left">
                  <thead className="bg-slate-900/40 border-b border-slate-800/50 text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">
                    <tr>
                      <th className="px-8 py-6 w-20 text-center">Pin</th>
                      <th className="px-6 py-6">Asset Diagnostics</th>
                      <th className="px-6 py-6 text-right">Live Price</th>
                      <th className="px-6 py-6 text-right">Market Vector</th>
                      <th className="px-8 py-6 text-right">Volume (24h)</th>
                      <th className="px-8 py-6 text-center w-24">Diagnostics</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/30">
                    {watchlistData.map((stock) => {
                      const isPositive = stock.changePercent >= 0;
                      return (
                        <tr
                          key={stock.symbol}
                          className="group hover:bg-slate-800/40 transition-all cursor-pointer"
                          onClick={() => navigate(`/stock/${stock.symbol}`)}
                        >
                          <td className="px-8 py-8 text-center" onClick={(e) => removeFromWatchlist(stock.symbol, e)}>
                            <Star className="w-6 h-6 text-amber-500 fill-amber-500 hover:fill-slate-700 hover:text-slate-600 transition-all scale-110 active:scale-95" />
                          </td>
                          <td className="px-6 py-8">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center font-black font-mono text-xs text-slate-500 group-hover:bg-amber-500/10 group-hover:text-amber-400 transition-all border border-slate-700/50">
                                {stock.symbol.slice(0, 2)}
                              </div>
                              <div>
                                <p className="font-black text-white tracking-widest group-hover:text-amber-400 transition-colors uppercase italic">{stock.symbol.replace('.NS', '')}</p>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter truncate max-w-[150px]">{stock.shortName}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-8 text-right font-mono font-black text-xl text-white">
                            ₹{formatCurrency(stock.price)}
                          </td>
                          <td className="px-6 py-8 text-right">
                            <div className="flex flex-col items-end">
                              <div className={`px-4 py-1.5 rounded-xl text-sm font-black italic flex items-center gap-2 ${isPositive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                                {isPositive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                                {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
                              </div>
                            </div>
                          </td>
                          <td className="px-8 py-8 text-right font-mono text-xs text-slate-500 uppercase tracking-widest italic">
                            {formatVolume(stock.volume)} <span className="text-[10px] ml-1">Units</span>
                          </td>
                          <td className="px-8 py-8 text-center">
                            <button
                              className="w-10 h-10 flex items-center justify-center bg-slate-800/80 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-500/50 text-slate-400 hover:text-amber-400 rounded-xl transition-all group/btn"
                              onClick={(e) => { e.stopPropagation(); navigate(`/stock/${stock.symbol}`); }}
                            >
                              <ArrowRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
}

export default WatchlistPage;
