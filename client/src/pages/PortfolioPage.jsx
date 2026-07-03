import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { Briefcase, Activity, DollarSign, ArrowRight, PieChart as PieChartIcon, RefreshCw } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#facc15', '#10b981', '#14b8a6', '#06b6d4'];

function PortfolioPage({ user }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [holdings, setHoldings] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function fetchPortfolioData() {
    if (!user || !user.portfolio || user.portfolio.length === 0) {
      setHoldings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Get all symbols user owns
      const symbols = user.portfolio.map(item => item.symbol).join(',');
      
      // Fetch live quotes for all symbols
      const response = await axios.get(`http://localhost:5000/api/market/quotes?symbols=${symbols}`);
      const quotes = response.data; // Array of {symbol, price, ...}

      // Merge user portfolio data with live quotes
      const enhancedHoldings = user.portfolio.map(item => {
        const liveData = quotes.find(q => q.symbol === item.symbol);
        const currentPrice = liveData ? liveData.price : item.avgPrice; // Fallback to avg if quote fails
        
        const totalInvested = item.quantity * item.avgPrice;
        const currentValue = item.quantity * currentPrice;
        const pnl = currentValue - totalInvested;
        const pnlPercent = (pnl / totalInvested) * 100;

        return {
          ...item,
          currentPrice,
          totalInvested,
          currentValue,
          pnl,
          pnlPercent,
          shortName: liveData ? liveData.shortName : item.symbol
        };
      });

      // Sort by current value highest to lowest
      enhancedHoldings.sort((a, b) => b.currentValue - a.currentValue);
      setHoldings(enhancedHoldings);
    } catch {
      console.error("Failed to fetch live holding prices");
      // Fallback: Just show invested amounts without real-time prices
      const fallbackHoldings = user.portfolio.map(item => ({
        ...item,
        currentPrice: item.avgPrice,
        totalInvested: item.quantity * item.avgPrice,
        currentValue: item.quantity * item.avgPrice,
        pnl: 0,
        pnlPercent: 0,
        shortName: item.symbol
      }));
      setHoldings(fallbackHoldings);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPortfolioData();
  }, [user]);

  // Top Level Math
  const totalInvested = holdings.reduce((sum, item) => sum + item.totalInvested, 0);
  const totalValue = holdings.reduce((sum, item) => sum + item.currentValue, 0);

  // Pie Chart Data
  const pieData = holdings.map(h => ({
    name: h.symbol,
    value: h.currentValue
  }));

  const formatCurrency = (val) => Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

  return (
    <div className={`min-h-screen w-full selection:bg-indigo-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Hero Header Section */}
      <div className="relative overflow-hidden pt-20 pb-12 px-4 md:px-10 border-b border-slate-800/50">
        <div className="absolute top-0 right-0 w-[800px] h-[400px] bg-indigo-600/10 blur-[120px] rounded-full -z-10"></div>
        <div className="max-w-[1850px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 px-8">
          <div className="space-y-2">
            <h1 className="text-5xl md:text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-indigo-100 to-indigo-400 tracking-tighter">
              Live <span className="text-indigo-500">Portfolio</span>
            </h1>
            <p className="text-slate-400 text-lg font-medium">
              Real-time synchronization with global markets for <span className="text-white font-bold">{user?.username || 'Trader'}</span>.
            </p>
          </div>
          <div className="flex items-center gap-4">
             {loading && (
              <div className="bg-indigo-500/10 backdrop-blur-md border border-indigo-500/20 px-5 py-3 rounded-2xl flex items-center gap-4 group">
                <div className="relative">
                  <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">Pricing Engine</p>
                  <p className="text-sm font-bold text-indigo-200 uppercase">Syncing Live</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-[1850px] mx-auto px-4 md:px-8 py-12 space-y-12 pb-24">
        
        {holdings.length === 0 && !loading ? (
          <div className="relative group overflow-hidden bg-slate-800/20 border border-dashed border-slate-700 rounded-[50px] p-24 text-center transition-all hover:bg-slate-800/30">
            <div className="absolute inset-0 bg-indigo-500/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
            <div className="relative z-10 flex flex-col items-center">
              <div className="bg-slate-900 border border-slate-800 p-10 rounded-[35px] mb-8 shadow-2xl group-hover:scale-110 transition-transform">
                <Briefcase className="w-20 h-20 text-slate-700 italic group-hover:text-indigo-500 transition-colors" />
              </div>
              <h2 className="text-4xl font-black text-white mb-4 tracking-tighter italic uppercase">Portfolio Void</h2>
              <p className="text-slate-500 max-w-sm mx-auto mb-12 text-lg font-medium leading-relaxed">
                Your virtual vault is currently empty. Visit the analyst terminal to discover high-alpha opportunities.
              </p>
              <button 
                onClick={() => navigate('/explore')}
                className="group relative py-5 px-12 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-[24px] overflow-hidden transition-all shadow-xl shadow-indigo-900/40 active:scale-95"
              >
                <div className="relative z-10 flex items-center gap-3 uppercase tracking-widest text-sm italic">
                  Launch Market Explorer <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Top Level Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* Card: Portfolio Value */}
              <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-5 rounded-[28px] overflow-hidden hover:bg-slate-800/50 hover:border-indigo-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(99,102,241,0.1)] transition-all duration-500">
                <div className="absolute -top-10 -right-10 w-24 h-24 bg-indigo-500/10 blur-[40px] rounded-full group-hover:bg-indigo-500/20 transition-colors"></div>
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex justify-between items-start mb-5">
                    <div className="p-2.5 bg-indigo-500/10 rounded-xl border border-indigo-500/20">
                      <DollarSign className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[9px] font-bold text-slate-400 uppercase tracking-widest">Marked to Market</div>
                  </div>
                  <div>
                    <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest mb-1">Total Equity Value</p>
                    <h2 className="text-3xl md:text-4xl font-mono font-bold leading-none tracking-tighter">
                      <span className="text-slate-500 text-xl mr-1 italic">₹</span>
                      {formatCurrency(totalValue)}
                    </h2>
                    <div className="mt-3 flex items-center justify-between italic">
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Invested: ₹{formatCurrency(totalInvested)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card: Composition */}
              <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-5 rounded-[28px] overflow-hidden hover:bg-slate-800/50 hover:border-purple-500/50 hover:shadow-[0_20px_40px_-15px_rgba(30,41,59,0.5),0_0_20px_rgba(168,85,247,0.1)] transition-all duration-500 flex flex-col justify-between">
                <div className="absolute -top-10 -right-10 w-24 h-24 bg-purple-500/10 blur-[40px] rounded-full group-hover:bg-purple-500/20 transition-colors"></div>
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-2.5 bg-purple-500/10 rounded-xl border border-purple-500/20">
                      <PieChartIcon className="w-5 h-5 text-purple-400" />
                    </div>
                    <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[9px] font-bold text-slate-400 uppercase tracking-widest">Composition</div>
                  </div>
                  
                  {pieData.length > 0 ? (
                    <div className="flex flex-col items-center">
                      <div className="w-full h-36 relative group/chart">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={40}
                              outerRadius={58}
                              paddingAngle={5}
                              dataKey="value"
                              stroke="none"
                              animationDuration={1500}
                            >
                              {pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <RechartsTooltip 
                              contentStyle={{ 
                                backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                                borderColor: 'rgba(51, 65, 85, 0.5)', 
                                borderRadius: '12px',
                                backdropFilter: 'blur(8px)',
                                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                              }}
                              itemStyle={{ color: '#fff', fontWeight: 'bold', fontSize: '11px' }}
                              formatter={(value) => [`₹${formatCurrency(value)}`, 'Current Equity']}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none group-hover/chart:scale-105 transition-transform duration-500">
                          <p className="text-slate-600 text-[7px] font-black uppercase tracking-[0.15em] mb-0.5 leading-none">Net Value</p>
                          <p className="text-xs font-mono font-bold text-white tracking-tighter italic">₹{(totalValue/1000).toFixed(0)}k</p>
                        </div>
                      </div>
                      
                      {/* Legend */}
                      <div className="w-full mt-3 space-y-1 max-h-28 overflow-y-auto no-scrollbar pr-1 flex-1">
                        {pieData.map((entry, index) => (
                          <div key={entry.name} className="group/legend flex items-center justify-between p-1 rounded-lg hover:bg-slate-800/50 transition-colors border border-transparent hover:border-slate-700/50">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                              <span className="font-bold text-slate-400 group-hover/legend:text-white transition-colors text-[9px] font-mono tracking-widest">{entry.name.replace('.NS', '')}</span>
                            </div>
                            <div className="text-right">
                              <p className="text-white font-black text-[9px] font-mono tracking-tighter">{((entry.value / totalValue) * 100).toFixed(1)}%</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center flex-1">
                      <p className="text-slate-500 italic text-xs font-medium">No assets to display</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Holdings Terminal */}
              <div className="lg:col-span-3 bg-slate-800/20 border border-slate-700/50 rounded-[40px] overflow-hidden shadow-2xl backdrop-blur-lg flex flex-col">
                <div className="p-8 border-b border-slate-800/50 flex justify-between items-center">
                  <h3 className="text-2xl font-bold italic flex items-center gap-3">
                    <Briefcase className="w-6 h-6 text-indigo-400" />
                    Holding Terminal
                  </h3>
                  <div className="px-4 py-1.5 bg-slate-800/80 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest border border-slate-700/50">
                    {holdings.length} Active Positions
                  </div>
                </div>
                <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-left">
                    <thead className="bg-slate-900/40 border-b border-slate-800/50 text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">
                      <tr>
                        <th className="px-8 py-6">Asset Diagnostics</th>
                        <th className="px-6 py-6 text-right">Volume</th>
                        <th className="px-6 py-6 text-right">Avg Entry</th>
                        <th className="px-6 py-6 text-right">Live Price</th>
                        <th className="px-8 py-6 text-right">Equity Returns</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/30">
                      {holdings.map((stock) => {
                        const stockProfit = stock.pnl >= 0;
                        return (
                          <tr key={stock.symbol} className="group hover:bg-slate-800/40 transition-all cursor-pointer" onClick={() => navigate(`/stock/${stock.symbol}`)}>
                            <td className="px-8 py-8">
                               <div className="flex items-center gap-4">
                                  <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center font-black font-mono text-xs text-slate-500 group-hover:bg-indigo-500/10 group-hover:text-indigo-400 transition-all">
                                    {stock.symbol.slice(0,2)}
                                  </div>
                                  <div>
                                    <p className="font-black text-white tracking-widest group-hover:text-indigo-400 transition-colors uppercase italic">{stock.symbol.replace('.NS', '')}</p>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter truncate max-w-[120px]">{stock.shortName}</p>
                                  </div>
                                  {stock.aiTag && (
                                     <div className={`ml-2 px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-tighter shadow-sm ${stock.aiTag === 'Crash Risk' ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                                        AI {stock.aiTag}
                                     </div>
                                  )}
                               </div>
                            </td>
                            <td className="px-6 py-8 text-right font-mono font-bold text-slate-200">{stock.quantity}</td>
                            <td className="px-6 py-8 text-right font-mono text-xs text-slate-500">₹{formatCurrency(stock.avgPrice)}</td>
                            <td className="px-6 py-8 text-right font-mono font-black text-white">₹{formatCurrency(stock.currentPrice)}</td>
                            <td className="px-8 py-8 text-right">
                              <div className="flex flex-col items-end">
                                <span className={`font-mono font-bold text-lg ${stockProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {stockProfit ? '+' : ''}₹{formatCurrency(stock.pnl)}
                                </span>
                                <div className={`inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded-lg text-[10px] font-black ${stockProfit ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                                  {stockProfit ? '▲' : '▼'} {Math.abs(stock.pnlPercent).toFixed(2)}%
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
}

export default PortfolioPage;
