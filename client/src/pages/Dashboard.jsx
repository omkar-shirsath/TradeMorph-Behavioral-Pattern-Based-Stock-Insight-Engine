import { useState, useEffect } from 'react';
import axios from 'axios';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { 
  Activity, Wallet, Star, RefreshCw, Briefcase, 
  TrendingUp, TrendingDown, Clock 
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

function Dashboard({ user }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [trades, setTrades] = useState([]);
  const [watchlistData, setWatchlistData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    if (user?.id) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const tradeRes = await axios.get(`http://localhost:5000/api/trades/${user.id}`);
      setTrades(tradeRes.data.slice(0, 5)); // Just 5 recent

      // Fetch prices for up to 4 watchlist items
      if (user?.watchlist?.length > 0) {
        const topSymbols = user.watchlist.slice(0, 4);
        const pricePromises = topSymbols.map(sym => 
          axios.get(`http://localhost:5000/api/predict/${sym}`).catch(() => null)
        );
        const results = await Promise.all(pricePromises);
        const validData = results.filter(r => r && r.data).map(r => r.data);
        setWatchlistData(validData);
      }
    } catch (error) {
      console.error("Dashboard fetch error", error);
    }
    
    // Initialize chart
    const totalInvested = user?.portfolio?.reduce((acc, stock) => acc + (stock.quantity * stock.avgPrice), 0) || 0;
    setChartData(generateMockChartData(totalInvested > 0 ? totalInvested : user?.balance || 100000));
    setLoading(false);
  };

  const totalInvested = user?.portfolio?.reduce((acc, stock) => acc + (stock.quantity * stock.avgPrice), 0) || 0;
  
  // Real-time batch pricing is rate-limited. We mock the "current" daily value based on the chart's last tick.
  const mockCurrentValue = chartData.length > 0 ? chartData[chartData.length - 1].value : totalInvested; 
  const totalPL = mockCurrentValue - totalInvested;
  const plPercent = totalInvested > 0 ? (totalPL / totalInvested) * 100 : 0;
  const isProfit = totalPL >= 0;

  return (
    <div className={`min-h-screen w-full selection:bg-blue-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Hero Header Section */}
      <div className="relative overflow-hidden pt-20 pb-12 px-4 md:px-10 border-b border-slate-800/50">
        <div className="absolute top-0 right-0 w-[800px] h-[400px] bg-indigo-600/10 blur-[120px] rounded-full -z-10"></div>
        <div className="max-w-[1850px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 px-8">
          <div className="space-y-2">
            <h1 className="text-5xl md:text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-slate-400 tracking-tighter">
              Trading <span className="text-blue-500">Dashboard</span>
            </h1>
            <p className="text-slate-400 text-lg font-medium">
              Welcome back, <span className="text-white font-bold">{user?.username || 'Trader'}</span>. Here's your market performance.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-slate-800/40 backdrop-blur-md border border-slate-700/50 px-5 py-3 rounded-2xl flex items-center gap-4 group hover:border-blue-500/30 transition-all">
              <div className="relative">
                <Activity className="w-5 h-5 text-blue-400 group-hover:animate-pulse" />
                <div className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-ping"></div>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">Market Status</p>
                <p className="text-sm font-bold text-slate-200">LIVE TRADING</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1850px] mx-auto px-4 md:px-8 py-12 space-y-12 pb-24">
        
        {/* Metric Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          
          {/* Card: Portfolio Value */}
          <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-indigo-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(99,102,241,0.1)] transition-all duration-500">
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-indigo-500/10 blur-[40px] rounded-full group-hover:bg-indigo-500/20 transition-colors"></div>
            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex justify-between items-start mb-8">
                <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20">
                  <Briefcase className="w-6 h-6 text-indigo-400" />
                </div>
                {plPercent !== 0 && (
                  <div className={`px-2 py-1 rounded-lg text-xs font-bold font-mono ${isProfit ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                    {isProfit ? '+' : ''}{plPercent.toFixed(2)}%
                  </div>
                )}
              </div>
              <div>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Portfolio Equity</p>
                <h2 className="text-4xl font-mono font-bold leading-none tracking-tighter">
                  <span className="text-slate-500 text-2xl mr-1 italic">₹</span>
                  {totalInvested.toLocaleString('en-IN', {maximumFractionDigits: 2})}
                </h2>
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-1 flex-1 bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-indigo-500 rounded-full" 
                      style={{ width: `${Math.min(100, (totalInvested / (user?.balance || 1)) * 100)}%` }}
                    ></div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Invested</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card: Available Balance */}
          <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-blue-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(59,130,246,0.1)] transition-all duration-500">
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-blue-500/10 blur-[40px] rounded-full group-hover:bg-blue-500/20 transition-colors"></div>
            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex justify-between items-start mb-8">
                <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-500/20">
                  <Wallet className="w-6 h-6 text-blue-400" />
                </div>
                <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">Available</div>
              </div>
              <div>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Trading Power</p>
                <h2 className="text-4xl font-mono font-bold leading-none tracking-tighter">
                  <span className="text-slate-500 text-2xl mr-1 italic">₹</span>
                  {user?.balance !== undefined ? user.balance.toLocaleString('en-IN', {maximumFractionDigits: 2}) : "0.00"}
                </h2>
                <p className="mt-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider italic">Unlocked for immediate deployment</p>
              </div>
            </div>
          </div>

          {/* Card: Profit/Loss */}
          <div className={`group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden transition-all duration-500 ${totalInvested > 0 ? (isProfit ? 'hover:border-green-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(34,197,94,0.1)]' : 'hover:border-red-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(239,68,68,0.1)]') : ''}`}>
             <div className={`absolute -top-12 -right-12 w-32 h-32 blur-[40px] rounded-full transition-colors ${isProfit ? 'bg-green-500/10 group-hover:bg-green-500/20' : 'bg-red-500/10 group-hover:bg-red-500/20'}`}></div>
             <div className="relative z-10 flex flex-col h-full justify-between">
               <div className="flex justify-between items-start mb-8">
                 <div className={`p-3 rounded-2xl border ${isProfit ? 'bg-green-500/10 border-green-500/20' : 'bg-red-500/10 border-red-500/20'}`}>
                   {isProfit ? <TrendingUp className={`w-6 h-6 ${isProfit ? 'text-green-400' : 'text-red-400'}`} /> : <TrendingDown className="w-6 h-6 text-red-400" />}
                 </div>
                 <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${isProfit ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>Realized & Unset</div>
               </div>
               <div>
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Total Performance</p>
                  <h2 className={`text-4xl font-mono font-bold leading-none tracking-tighter ${totalInvested === 0 ? 'text-slate-500' : (isProfit ? 'text-green-400' : 'text-red-400')}`}>
                    <span className="text-xl mr-1 italic">{totalInvested > 0 ? (isProfit ? '+' : '-') : ''}₹</span>
                    {Math.abs(totalPL).toLocaleString('en-IN', {maximumFractionDigits: 2})}
                  </h2>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">All-time trend</span>
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map(i => (
                        <div key={i} className={`w-1.5 h-3 rounded-sm ${i > 3 ? (isProfit ? 'bg-green-500/50 animate-pulse' : 'bg-red-500/50 animate-pulse') : 'bg-slate-700'}`}></div>
                      ))}
                    </div>
                  </div>
               </div>
             </div>
          </div>
        </div>

        {/* Chart & Watchlist Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 group relative bg-slate-800/20 border border-slate-700/50 rounded-[32px] p-8 transition-all hover:bg-slate-800/30 overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="flex justify-between items-center mb-10">
              <div>
                <h3 className="text-2xl font-bold flex items-center gap-3">
                  <Activity className="w-6 h-6 text-indigo-400" />
                  Performance Pulse
                </h3>
                <p className="text-slate-500 text-xs font-medium uppercase tracking-widest mt-1">Simulated 24H Account Value</p>
              </div>
            </div>
            
            <div className="h-[400px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashboardGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis 
                    dataKey="time" 
                    stroke="#475569" 
                    fontSize={10} 
                    fontFamily="monospace"
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="#475569" 
                    fontSize={10} 
                    fontFamily="monospace"
                    tickLine={false} 
                    axisLine={false} 
                    domain={['auto', 'auto']} 
                    tickFormatter={(tick) => `₹${(tick/1000).toFixed(0)}k`}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                      borderColor: 'rgba(51, 65, 85, 0.5)', 
                      borderRadius: '16px',
                      backdropFilter: 'blur(8px)',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                    }}
                    itemStyle={{ color: '#818cf8', fontWeight: 'bold', fontSize: '14px' }}
                    labelStyle={{ color: '#94a3b8', marginBottom: '4px', fontSize: '10px', textTransform: 'uppercase' }}
                    formatter={(value) => [`₹${value.toLocaleString()}`, 'Portfolio']}
                  />
                  <Area type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={4} fillOpacity={1} fill="url(#dashboardGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Watchlist Section */}
          <div className="bg-slate-800/20 border border-slate-700/50 rounded-[32px] p-8 flex flex-col">
            <h3 className="text-2xl font-bold flex items-center gap-3 mb-8">
              <Star className="w-6 h-6 text-yellow-500" />
              Watchlist
            </h3>

            {loading ? (
              <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
                <p className="text-slate-500 text-xs font-bold uppercase animate-pulse">Scanning Markets...</p>
              </div>
            ) : watchlistData.length === 0 ? (
              <div className="flex-1 flex flex-col justify-center items-center text-slate-500 text-center p-6 bg-slate-900/40 rounded-[24px] border border-dashed border-slate-700">
                <Star className="w-12 h-12 mb-4 opacity-10" />
                <p className="text-sm font-medium">Your portfolio monitors are empty. Add symbols from Market Explorer to start tracking.</p>
              </div>
            ) : (
              <div className="space-y-4 flex-1">
                {watchlistData.map((data, idx) => {
                  const isPositive = parseFloat(data.change_percent) >= 0;
                  return (
                    <div key={idx} className="group flex justify-between items-center p-5 bg-slate-900/40 border border-slate-800 rounded-2xl hover:border-slate-500/30 hover:bg-slate-800/80 transition-all duration-300 cursor-pointer">
                      <div className="flex gap-4 items-center">
                        <div className={`w-1 rounded-full h-8 ${isPositive ? 'bg-green-500/50' : 'bg-red-500/50'}`}></div>
                        <div>
                          <h4 className="text-lg font-black font-mono tracking-tighter group-hover:text-blue-400 transition-colors uppercase">{data.symbol}</h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-widest ${data.signal === 'BUY' ? 'bg-green-500/10 text-green-400' : data.signal === 'SELL' ? 'bg-red-500/10 text-red-400' : 'bg-slate-800 text-slate-500'}`}>
                            {data.signal}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold text-lg">₹{data.current_price?.toLocaleString()}</p>
                        <p className={`text-xs font-bold font-mono flex items-center justify-end gap-1 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                          {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {data.change_percent}%
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Trade Activity Section */}
        <div className="bg-slate-800/20 border border-slate-700/50 rounded-[32px] p-8 overflow-hidden">
           <div className="flex justify-between items-center mb-10">
             <h3 className="text-2xl font-bold flex items-center gap-3">
               <Clock className="w-6 h-6 text-blue-400" />
               Recent Activity
             </h3>
             <button className="text-xs font-bold text-slate-500 hover:text-white uppercase tracking-widest transition-colors flex items-center gap-2">
               View Full History <Briefcase className="w-4 h-4"/>
             </button>
           </div>

            {loading ? (
              <div className="py-20 text-center flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-slate-700 border-t-blue-500 rounded-full animate-spin"></div>
              </div>
            ) : trades.length === 0 ? (
               <div className="py-20 text-center p-12 bg-slate-900/40 rounded-[28px] border border-dashed border-slate-700">
                <Clock className="w-16 h-16 text-slate-800 mx-auto mb-6" />
                <h4 className="text-xl font-bold mb-2">No Transactions Yet</h4>
                <p className="text-slate-500 max-w-xs mx-auto text-sm">Deploy your virtual capital to start building your trade history and analytics.</p>
              </div>
            ) : (
              <div className="overflow-x-auto no-scrollbar">
                 <table className="w-full text-left">
                  <thead className="border-b border-slate-800 text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">
                    <tr>
                      <th className="px-6 py-4">Asset</th>
                      <th className="px-6 py-4">Transaction</th>
                      <th className="px-6 py-4">Execution Date</th>
                      <th className="px-6 py-4 text-right">Unit Price</th>
                      <th className="px-6 py-4 text-right">Total Volume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {trades.map(trade => (
                      <tr key={trade._id} className="group hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-6">
                           <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center font-black font-mono text-sm text-slate-400 group-hover:text-blue-400 transition-colors">
                                {trade.symbol.slice(0,2)}
                              </div>
                              <span className="font-bold text-white tracking-widest">{trade.symbol}</span>
                           </div>
                        </td>
                         <td className="px-6 py-6">
                          <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-black tracking-widest ${trade.type === 'BUY' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                            {trade.type}
                          </span>
                        </td>
                        <td className="px-6 py-6 font-mono text-xs text-slate-500">{new Date(trade.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                        <td className="px-6 py-6 font-mono font-bold text-right">₹{trade.price.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
                        <td className="px-6 py-6 font-mono font-black text-blue-400 text-right">₹{trade.totalAmount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>

      </div>
    </div>
  );
}

// Small helper for mock value fallback
const MockVal = (val, min) => {
  if (val < min * 0.5 || isNaN(val)) return min;
  return val;
}

// Helper to generate mock chart data
const generateMockChartData = (baseValue) => {
  const data = [];
  const now = new Date();
  for (let i = 24; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 60 * 60 * 1000);
    const randomFactor = 0.98 + Math.random() * 0.04; // +/- 2%
    data.push({
      time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      value: baseValue * randomFactor
    });
  }
  return data;
};

export default Dashboard;
