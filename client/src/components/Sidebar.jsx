import { Star, TrendingUp, Zap, LayoutDashboard, LineChart, Search, Briefcase, Clock, BrainCircuit } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

function Sidebar({ watchlist, onSelect }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Feature 5: Hardcoded "Random" or Trending stocks for discovery
  const marketMovers = ["RELIANCE", "INFY", "HDFCBANK", "TATAMOTORS", "ZOMATO", "PAYTM"];

  return (
    <div className="hidden lg:flex flex-col w-64 bg-slate-800/30 border-r border-slate-700 p-6 h-screen sticky top-0 overflow-y-auto">
      
      {/* --- NAVIGATION SECTION --- */}
      <div className="mb-8">
        <h3 className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-4">
          Navigation
        </h3>
        <div className="space-y-2">
          <button
            onClick={() => navigate('/dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${location.pathname === '/dashboard' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/50' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-500'}`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="font-bold">Overview</span>
          </button>
          <button
            onClick={() => navigate('/explore')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${location.pathname === '/explore' ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/50' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-500'}`}
          >
            <Search className="w-5 h-5" />
            <span className="font-bold">Market Explorer</span>
          </button>
          <button
            onClick={() => navigate('/watchlist')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${location.pathname === '/watchlist' ? 'bg-yellow-600/20 text-yellow-400 border border-yellow-500/50' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-500'}`}
          >
            <Star className="w-5 h-5" />
            <span className="font-bold">Watchlist</span>
          </button>
          <button
            onClick={() => navigate('/portfolio')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${location.pathname === '/portfolio' ? 'bg-purple-600/20 text-purple-400 border border-purple-500/50' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-500'}`}
          >
            <Briefcase className="w-5 h-5" />
            <span className="font-bold">Portfolio</span>
          </button>
          <button
            onClick={() => navigate('/history')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${location.pathname === '/history' ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/50' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-500'}`}
          >
            <Clock className="w-5 h-5" />
            <span className="font-bold">Trade History</span>
          </button>
          <button
            onClick={() => navigate('/behavior')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${location.pathname === '/behavior' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/50' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-500'}`}
          >
            <BrainCircuit className="w-5 h-5" />
            <span className="font-bold">Behavioral Insight</span>
          </button>
        </div>
      </div>

      {/* --- MARKET MOVERS SECTION --- */}
      <div>
        <h3 className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-blue-400" /> Trending Now
        </h3>
        
        <div className="space-y-2">
          {marketMovers.map((symbol) => (
            <button
                key={symbol}
                onClick={() => {
                    navigate(`/stock/${symbol}`);
                    if (onSelect) onSelect(symbol);
                }}
                className="w-full flex justify-between items-center px-4 py-3 rounded-xl bg-slate-800/50 hover:bg-slate-700/80 border border-slate-800 hover:border-slate-600 transition"
            >
                <span className="text-sm font-medium text-slate-300">{symbol}</span>
                <TrendingUp className="w-3 h-3 text-green-500 opacity-50" />
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}

export default Sidebar;