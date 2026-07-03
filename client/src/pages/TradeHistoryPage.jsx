import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Clock, TrendingUp, TrendingDown, Search, Calendar, ChevronLeft, ChevronRight, Activity, FilterX, BrainCircuit } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

function TradeHistoryPage({ user }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [rawTrades, setRawTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Filters
  const [filterSymbol, setFilterSymbol] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const tradesPerPage = 10;

  async function fetchTrades() {
    setLoading(true);
    try {
      const res = await axios.get(`http://localhost:5000/api/trades/${user.id}`);
      setRawTrades(res.data);
    } catch {
      console.error("Failed to load trades");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user?.id) fetchTrades();
  }, [user]);

  // --- 1. Compute Pl P&L Logically ---
  const processedTrades = useMemo(() => {
    if (!rawTrades.length) return [];
    
    // Sort oldest to newest to dynamically build running average memory
    const chronological = [...rawTrades].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    const runningAvg = {}; // e.g. { "RELIANCE": { avgPrice: 2500, quantity: 10 } }
    
    const enhanced = chronological.map(trade => {
      const sym = trade.symbol;
      if (!runningAvg[sym]) {
          runningAvg[sym] = { avgPrice: 0, quantity: 0 };
      }

      let pnl = null;
      let isProfit = null;

      if (trade.type === 'BUY') {
         const oldAvg = runningAvg[sym].avgPrice;
         const oldQty = runningAvg[sym].quantity;
         const newAvg = oldQty + trade.quantity > 0 
            ? ((oldAvg * oldQty) + (trade.price * trade.quantity)) / (oldQty + trade.quantity) 
            : trade.price;
         
         runningAvg[sym].avgPrice = newAvg;
         runningAvg[sym].quantity += trade.quantity;
      } else if (trade.type === 'SELL') {
         const avgCost = runningAvg[sym].avgPrice;
         pnl = (trade.price - avgCost) * trade.quantity;
         isProfit = pnl >= 0;
         runningAvg[sym].quantity -= trade.quantity;
         // if zero, we could reset avgPrice, but preserving it is fine
      }

      return {
        ...trade,
        realizedPnL: pnl,
        isProfit
      };
    });

    // Reverse back to newest first for table display
    return enhanced.reverse();
  }, [rawTrades]);

  // --- 2. Apply Filters ---
  const filteredTrades = useMemo(() => {
    return processedTrades.filter(trade => {
      const matchSymbol = filterSymbol ? trade.symbol.toLowerCase().includes(filterSymbol.toLowerCase()) : true;
      
      let matchStart = true;
      let matchEnd = true;
      if (startDate) {
          matchStart = new Date(trade.date) >= new Date(startDate);
      }
      if (endDate) {
          // Add 1 day to end date to include the full day
          const endObj = new Date(endDate);
          endObj.setDate(endObj.getDate() + 1);
          matchEnd = new Date(trade.date) < endObj;
      }

      return matchSymbol && matchStart && matchEnd;
    });
  }, [processedTrades, filterSymbol, startDate, endDate]);

  // --- 3. Apply Pagination ---
  const totalPages = Math.ceil(filteredTrades.length / tradesPerPage);
  const currentTrades = filteredTrades.slice((currentPage - 1) * tradesPerPage, currentPage * tradesPerPage);

  // Formatting helpers
  const formatCurrency = (val) => Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const clearFilters = () => {
    setFilterSymbol('');
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  // Calculate Telemetry (based on filtered results)
  const totalTransacted = filteredTrades.reduce((sum, t) => sum + t.totalAmount, 0);
  const totalNetPnL = filteredTrades.reduce((sum, t) => sum + (t.realizedPnL || 0), 0);
  const totalExecutions = filteredTrades.length;

  const stockNameStrip = (sym) => sym.replace('.NS', '').replace('.BO', '');

  return (
    <div className={`min-h-screen w-full selection:bg-emerald-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Cinematic History Header */}
      <div className="relative overflow-hidden pt-20 pb-12 px-4 md:px-10 border-b border-slate-800/50">
        <div className="absolute top-0 right-0 w-[800px] h-[400px] bg-emerald-600/10 blur-[120px] rounded-full -z-10"></div>
        <div className="max-w-[1850px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 px-8">
          <div className="space-y-2">
            <h1 className="text-5xl md:text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-emerald-100 to-emerald-400 tracking-tighter">
              Executive <span className="text-emerald-500">Ledger</span>
            </h1>
            <p className="text-slate-400 text-lg font-medium italic">
              Historical execution logs for <span className="text-white font-bold">{user?.username || 'Trader'}</span>'s strategy.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="px-5 py-3 bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl flex items-center gap-4 group">
               <div className="relative">
                  <Clock className="w-5 h-5 text-emerald-400 group-hover:rotate-12 transition-transform" />
               </div>
               <div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">Time Range</p>
                  <p className="text-sm font-bold text-slate-200">All-Time Activity</p>
               </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1850px] mx-auto px-4 md:px-8 py-12 space-y-12 pb-24">
        
        {/* History Telemetry Cards */}
        {!loading && filteredTrades.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Card: Total Volume */}
            <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-emerald-500/50 transition-all duration-500">
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-500/10 blur-[40px] rounded-full transition-colors"></div>
              <div className="relative z-10 flex flex-col h-full justify-between">
                <div className="flex justify-between items-start mb-8">
                  <div className="p-3 bg-emerald-500/10 rounded-2xl border border-emerald-500/20">
                    <TrendingUp className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">Transaction Vol</div>
                </div>
                <div>
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Cumulative Value</p>
                  <h2 className="text-4xl md:text-5xl font-mono font-bold leading-none tracking-tighter">
                    <span className="text-slate-500 text-2xl mr-1 italic">₹</span>
                    {formatCurrency(totalTransacted)}
                  </h2>
                </div>
              </div>
            </div>

            {/* Card: Net Realized P&L */}
            <div className={`group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden transition-all duration-500 ${totalNetPnL >= 0 ? 'hover:border-emerald-500/50' : 'hover:border-rose-500/50'}`}>
              <div className={`absolute -top-12 -right-12 w-32 h-32 blur-[40px] rounded-full transition-colors ${totalNetPnL >= 0 ? 'bg-emerald-500/10 group-hover:bg-emerald-500/20' : 'bg-rose-500/10 group-hover:bg-rose-500/20'}`}></div>
              <div className="relative z-10 flex flex-col h-full justify-between">
                <div className="flex justify-between items-start mb-8">
                  <div className={`p-3 rounded-2xl border ${totalNetPnL >= 0 ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-rose-500/10 border-rose-500/20'}`}>
                    {totalNetPnL >= 0 ? <TrendingUp className="w-6 h-6 text-emerald-400" /> : <TrendingDown className="w-6 h-6 text-rose-400" />}
                  </div>
                  <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${totalNetPnL >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>Net Equity Gained</div>
                </div>
                <div>
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Total Realized</p>
                  <h2 className={`text-4xl md:text-5xl font-mono font-bold leading-none tracking-tighter ${totalNetPnL === 0 ? 'text-slate-500' : (totalNetPnL > 0 ? 'text-emerald-400' : 'text-rose-400')}`}>
                    <span className="text-xl mr-1 italic">{totalNetPnL > 0 ? '+' : (totalNetPnL < 0 ? '-' : '')}₹</span>
                    {formatCurrency(Math.abs(totalNetPnL))}
                  </h2>
                </div>
              </div>
            </div>

            {/* Card: Trade Frequency */}
            <div className="group relative bg-slate-800/30 border border-slate-700/50 backdrop-blur-md p-8 rounded-[32px] overflow-hidden hover:bg-slate-800/50 hover:border-indigo-500/50 transition-all duration-500">
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-indigo-500/10 blur-[40px] rounded-full group-hover:bg-indigo-500/20 transition-colors"></div>
              <div className="relative z-10 flex flex-col h-full justify-between">
                <div className="flex justify-between items-start mb-8">
                  <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20">
                    <Search className="w-6 h-6 text-indigo-400" />
                  </div>
                  <div className="px-2 py-1 bg-slate-700/50 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">Execution Depth</div>
                </div>
                <div>
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Verified Actions</p>
                  <h2 className="text-5xl font-mono font-bold leading-none tracking-tighter text-white">
                    {totalExecutions}
                    <span className="text-slate-600 text-xl ml-2 italic">LOGS</span>
                  </h2>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Advanced Filter Terminal */}
        <div className="relative group p-[2px] rounded-[30px] bg-gradient-to-r from-slate-700/50 via-emerald-500/20 to-slate-700/50 transition-all duration-500 hover:shadow-[0_0_30px_rgba(16,185,129,0.1)]">
          <div className="bg-slate-900/90 backdrop-blur-xl rounded-[28px] p-10 flex flex-wrap gap-10 items-end">
            
            <div className="flex-1 min-w-[280px] space-y-3">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] pl-1">Symbol Search</label>
              <div className="relative group/input">
                <div className="absolute inset-0 bg-blue-500/5 rounded-2xl transition-all group-focus-within/input:bg-blue-500/10"></div>
                <Search className="absolute left-4 top-4 w-5 h-5 text-slate-600 transition-colors group-focus-within/input:text-emerald-400" />
                <input 
                  type="text" 
                  value={filterSymbol}
                  onChange={(e) => { setFilterSymbol(e.target.value); setCurrentPage(1); }}
                  placeholder="e.g. RELIANCE"
                  className="w-full bg-transparent border border-white/5 rounded-2xl py-4 pl-12 pr-6 text-white font-mono placeholder:text-slate-700 outline-none focus:border-emerald-500/30 transition-all relative z-10"
                />
              </div>
            </div>

            <div className="w-[200px] space-y-3">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] pl-1">Period Start</label>
                 <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                  className="w-full bg-slate-800/50 border border-white/5 rounded-2xl py-4 px-6 text-sm text-slate-300 outline-none focus:border-emerald-500/30 transition-all"
                />
            </div>

            <div className="w-[200px] space-y-3">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] pl-1">Period End</label>
                 <input 
                  type="date" 
                  value={endDate}
                  onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                  className="w-full bg-slate-800/50 border border-white/5 rounded-2xl py-4 px-6 text-sm text-slate-300 outline-none focus:border-emerald-500/30 transition-all"
                />
            </div>

            <button 
              onClick={clearFilters}
              className="h-[56px] px-8 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-2xl border border-white/5 transition-all flex items-center justify-center group/btn"
              title="Reset Filters"
            >
              <FilterX className="w-6 h-6 group-hover/btn:rotate-90 transition-transform" />
            </button>
          </div>
        </div>

        {/* Transaction Ledger Table */}
        {loading ? (
          <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-xl rounded-[40px] p-24 text-center shadow-2xl flex flex-col items-center">
             <div className="relative mb-8">
               <div className="absolute inset-0 bg-emerald-500/20 blur-2xl rounded-full animate-pulse"></div>
               <Activity className="w-16 h-16 text-emerald-500 animate-spin relative z-10" />
             </div>
             <h2 className="text-2xl font-black text-white italic tracking-tighter uppercase mb-2">Compiling Ledger</h2>
             <p className="text-slate-500 font-medium">Synchronizing cross-transaction history data...</p>
          </div>
        ) : filteredTrades.length === 0 ? (
           <div className="bg-slate-800/20 border border-dashed border-slate-700 rounded-[50px] p-24 text-center shadow-2xl flex flex-col items-center">
               <Clock className="w-20 h-20 text-slate-800 mb-6 italic" />
               <h2 className="text-3xl font-black text-white italic tracking-tighter uppercase mb-4">Ledger Inactive</h2>
               <p className="text-slate-500 max-w-sm mx-auto text-lg font-medium leading-relaxed">
                 The transaction scanner returned zero results for the specified parameters. Redefining query criteria.
               </p>
               <button 
                  onClick={clearFilters}
                  className="mt-10 py-4 px-10 bg-slate-800 hover:bg-slate-700 text-white font-black rounded-2xl uppercase tracking-widest text-xs italic transition-all active:scale-95"
               >
                  Reset Scanner Filter
               </button>
           </div>
        ) : (
          <div className="bg-slate-800/20 border border-slate-700/50 rounded-[40px] shadow-2xl overflow-hidden backdrop-blur-lg flex flex-col">
            <div className="p-8 border-b border-slate-800/50 flex justify-between items-center">
              <h3 className="text-2xl font-bold italic flex items-center gap-3">
                <Clock className="w-6 h-6 text-emerald-400" />
                Execution Ledger
              </h3>
              <div className="px-4 py-1.5 bg-slate-800/80 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest border border-slate-700/50">
                Verified Transactions
              </div>
            </div>
            
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left">
                <thead className="bg-slate-900/40 border-b border-slate-800/50 text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">
                  <tr>
                    <th className="px-8 py-6">Timestamp</th>
                    <th className="px-6 py-6">Asset Diagnostics</th>
                    <th className="px-6 py-6 text-center">Direction</th>
                    <th className="px-6 py-6 text-right">Unit Price</th>
                    <th className="px-6 py-6 text-right">Volume</th>
                    <th className="px-6 py-6 text-right">Execution Total</th>
                    <th className="px-6 py-6 text-center">Behavioral Diagnostics</th>
                    <th className="px-8 py-6 text-right">Equity Realized</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/30">
                  {currentTrades.map((trade) => (
                    <tr key={trade._id} className="group hover:bg-slate-800/40 transition-all">
                      <td className="px-8 py-8 font-mono text-[10px] text-slate-500 font-bold uppercase tracking-tight">
                        <p className="text-white mb-1 group-hover:text-emerald-400 transition-colors">
                          {new Date(trade.date).toLocaleString('en-IN', { dateStyle: 'medium' })}
                        </p>
                        {new Date(trade.date).toLocaleString('en-IN', { timeStyle: 'short' })}
                      </td>
                      <td 
                        className="px-6 py-8 cursor-pointer"
                        onClick={() => navigate(`/stock/${trade.symbol}`)}
                      >
                         <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center font-black font-mono text-xs text-slate-500 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 transition-all border border-slate-700/50">
                              {trade.symbol.slice(0,2)}
                            </div>
                            <p className="font-black text-white tracking-widest group-hover:text-emerald-400 transition-colors uppercase italic">{stockNameStrip(trade.symbol)}</p>
                         </div>
                      </td>
                      <td className="px-6 py-8 text-center">
                         <span className={`px-4 py-1.5 rounded-xl font-black text-[10px] italic tracking-widest uppercase transition-all shadow-sm ${trade.type === 'BUY' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-orange-500/10 text-orange-400 border border-orange-500/20'}`}>
                            {trade.type === 'BUY' ? 'Inward' : 'Outward'}
                         </span>
                      </td>
                      <td className="px-6 py-8 text-right font-mono text-sm text-slate-400">
                        ₹{formatCurrency(trade.price)}
                      </td>
                      <td className="px-6 py-8 text-right text-white font-black text-lg font-mono">
                        {trade.quantity}
                      </td>
                      <td className="px-6 py-8 text-right font-mono font-bold text-slate-300">
                        ₹{formatCurrency(trade.totalAmount)}
                      </td>
                      <td className="px-6 py-8 text-center flex flex-col items-center gap-2">
                        {trade.disciplineScore != null ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <BrainCircuit className="w-4 h-4 text-indigo-400" />
                              <span className="text-[10px] font-black text-white tracking-widest">Score: {trade.disciplineScore}</span>
                            </div>
                            <div className="flex flex-wrap justify-center gap-1">
                              {(trade.identifiedBiases || []).map((bias, i) => {
                                const isBad = bias !== "None (Disciplined execution)";
                                return (
                                  <span key={i} className={`px-2 py-1 rounded-md text-[8px] font-black uppercase tracking-widest ${isBad ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'}`}>
                                    {bias.split(' ')[0]}
                                  </span>
                                )
                              })}
                            </div>
                          </>
                        ) : (
                          (() => {
                            const tag = trade.aiTag || 'NORMAL';
                            const config = {
                              FOMO_BUY:      { label: 'FOMO BUY',      cls: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
                              PREMATURE_EXIT:{ label: 'EARLY EXIT',     cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
                              NORMAL:        { label: 'NORMAL',         cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
                              UNVERIFIED:    { label: 'UNVERIFIED',     cls: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
                            };
                            const { label: tagLabel, cls } = config[tag] || config['NORMAL'];
                            return (
                              <span className={`px-3 py-1 rounded-lg font-black text-[9px] italic tracking-widest uppercase border ${cls}`}>
                                {tagLabel}
                              </span>
                            );
                          })()
                        )}
                      </td>
                      <td className="px-8 py-8 text-right">
                        {trade.type === 'SELL' && trade.realizedPnL !== null ? (
                          <div className="flex flex-col items-end">
                              <span className={`font-mono font-black text-xl tracking-tighter ${trade.isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {trade.isProfit ? '+' : '-'}₹{formatCurrency(Math.abs(trade.realizedPnL))}
                              </span>
                              <div className={`px-1.5 py-0.5 mt-1 rounded text-[8px] font-black uppercase ${trade.isProfit ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                                {trade.isProfit ? 'Profit Capture' : 'Strategy Loss'}
                              </div>
                          </div>
                        ) : (
                          <span className="text-slate-600 text-[10px] uppercase font-black tracking-widest italic opacity-40">Asset Acquisition</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Terminal */}
            {totalPages > 1 && (
              <div className="p-8 border-t border-slate-800/50 bg-slate-900/30 flex justify-between items-center">
                <button 
                  onClick={() => { setCurrentPage(p => Math.max(1, p - 1)); window.scrollTo(0, 500); }}
                  disabled={currentPage === 1}
                  className="group relative h-12 px-8 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-2xl border border-white/5 transition-all flex items-center gap-3 font-black uppercase text-[10px] tracking-[0.2em]"
                >
                  <ChevronLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" /> 
                  <span className="hidden sm:inline">Back</span>
                </button>
                
                <div className="flex items-center gap-6">
                   <div className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.3em]">
                      Page <span className="text-white font-black">{currentPage}</span> / {totalPages}
                   </div>
                </div>

                <button 
                  onClick={() => { setCurrentPage(p => Math.min(totalPages, p + 1)); window.scrollTo(0, 500); }}
                  disabled={currentPage === totalPages}
                  className="group relative h-12 px-8 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-2xl border border-white/5 transition-all flex items-center gap-3 font-black uppercase text-[10px] tracking-[0.2em]"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

export default TradeHistoryPage;
