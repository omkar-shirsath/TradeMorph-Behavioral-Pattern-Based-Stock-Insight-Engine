import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ArrowLeft, Star, TrendingUp, TrendingDown, Clock, Activity, BarChart3, Info, AlertCircle, BrainCircuit, X, Newspaper, MessageCircle, ThumbsUp, ThumbsDown, ExternalLink, RefreshCw } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import MetricBar from '../components/MetricBar';
import DisciplineGauge from '../components/DisciplineGauge';
import BehavioralTags from '../components/BehavioralTags';

function StockDetail({ user, onTradeUpdate, onUpdateWatchlist }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { symbol: routeSymbol } = useParams();
  const location = useLocation();
  const symbol = routeSymbol || location.state?.symbol || 'RELIANCE';
  
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [tradeStatus, setTradeStatus] = useState(null); 
  const navigate = useNavigate();

  async function fetchStockData() {
    setLoading(true);
    setError('');
    setTradeStatus(null);
    try {
      const response = await axios.get(`http://localhost:5000/api/predict/${symbol}`);
      setData(response.data);
    } catch {
      setError("Failed to fetch stock data.");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStockData();
    fetchNews(symbol);
  }, [symbol]);

  const [aiWarning, setAiWarning] = useState(null);
  const [pendingTrade, setPendingTrade] = useState(null);
  const [aiProcessing, setAiProcessing] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);

  // --- NEWS & SOCIAL STATES ---
  const [newsData, setNewsData] = useState(null);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsTab, setNewsTab] = useState('news'); // 'news' | 'social'

  const fetchNews = async (sym) => {
    setNewsLoading(true);
    try {
      const res = await axios.get(`http://localhost:5000/api/news/${sym}`);
      setNewsData(res.data);
    } catch (e) {
      console.error('News fetch failed:', e);
    }
    setNewsLoading(false);
  };

  async function runAiDiagnostic() {
    setIsDiagnosing(true);
    setDiagnosticResult(null);
    try {
        const inputRsi = parseFloat(data.rsi) || 50;
        const inputRunup = parseFloat(data.change_percent) || 0;

        const aiResponse = await axios.post('http://localhost:5000/api/check-behavior', {
            holdingTimeDays: 0,
            pnlPercent: 0, 
            priceRunupBeforeEntry: inputRunup,
            maxGainAfterExit: 0,
            rsi: inputRsi
        });

        const rawLabel = aiResponse.data.label;
        const label = rawLabel === 'Crash Risk' ? 'FOMO_BUY' : (rawLabel === 'Surge Potential' ? 'PREMATURE_EXIT' : 'NORMAL');

        const suggestions = {
            "FOMO_BUY": [
                `Wait for a 3-5% pullback while RSI is ${inputRsi.toFixed(1)}`,
                `Momentum at ${inputRunup.toFixed(1)}% is overextended`,
                "Reduce position size by 50% for safety"
            ],
            "PREMATURE_EXIT": [
                "Set a trailing stop-loss instead of selling",
                "Review your long-term thesis",
                "Ignore short-term noise"
            ],
            "NORMAL": [
                `Market metrics (RSI: ${inputRsi.toFixed(1)}) are stable`,
                "Maintain trade discipline",
                "Stick to your profit targets"
            ]
        };

        const rawConfidence = aiResponse.data.confidence || {};
        const mappedConfidence = {
            NORMAL: rawConfidence.STABLE || 0,
            FOMO_BUY: rawConfidence.CRASH_RISK || 0,
            PREMATURE_EXIT: rawConfidence.SURGE_POTENTIAL || 0
        };

        setDiagnosticResult({
            ...aiResponse.data,
            label: label,
            metrics: {
                rsi: inputRsi.toFixed(1),
                momentum: inputRunup.toFixed(1)
            },
            confidence: mappedConfidence,
            suggestions: suggestions[label] || ["Market environment stable."]
        });
    } catch {
        setDiagnosticResult({ label: 'ERROR', explanation: 'Failed to reach ML Engine.' });
    }
    setIsDiagnosing(false);
  }

  const [aiSteps, setAiSteps] = useState([]);
  
  async function requestTrade(type) {
    if (!user || !user.id || !data) {
        alert("Please log in to execute trades.");
        return;
    }
    setTradeStatus(null);
    setAiProcessing(true);
    setAiSteps(["Analyzing Momentum...", "Syncing RSI Vector..."]);

    // Calculate runtime variables for AI Model
    let inputPnl = 0;
    if (type === 'SELL' && user.portfolio) {
        const holding = user.portfolio.find(p => p.symbol === data.symbol);
        if (holding) {
            inputPnl = ((data.current_price - holding.avgPrice) / holding.avgPrice) * 100;
        }
    }

    try {
        const inputRsi = parseFloat(data.rsi) || 50;
        const inputRunup = type === 'BUY' ? (parseFloat(data.change_percent) || 0) : 0;

        setTimeout(() => setAiSteps(s => [...s, "Querying Neural Model..."]), 600);
        
        const aiResponse = await axios.post('http://localhost:5000/api/check-behavior', {
            holdingTimeDays: 0,
            pnlPercent: inputPnl,
            priceRunupBeforeEntry: inputRunup,
            maxGainAfterExit: 0,
            rsi: inputRsi
        });

        const rawLabel = aiResponse.data.label;
        const label = rawLabel === 'Crash Risk' ? 'FOMO_BUY' : (rawLabel === 'Surge Potential' ? 'PREMATURE_EXIT' : 'NORMAL');

        const rawConfidence = aiResponse.data.confidence || {};
        const mappedConfidence = {
            NORMAL: rawConfidence.STABLE || 0,
            FOMO_BUY: rawConfidence.CRASH_RISK || 0,
            PREMATURE_EXIT: rawConfidence.SURGE_POTENTIAL || 0
        };

        // --- FACT-BASED DYNAMIC SUGGESTIONS ---
        const suggestions = {
            "FOMO_BUY": [
                `Wait for a 3-5% pullback while RSI is ${inputRsi.toFixed(1)}`,
                `Momentum at ${inputRunup.toFixed(1)}% is overextended`,
                "Reduce position size by 50% for safety"
            ],
            "PREMATURE_EXIT": [
                `Current P/L is ${inputPnl.toFixed(1)}% - model suggests further upside`,
                "Set a trailing stop-loss instead of selling",
                "Review your long-term thesis before exit"
            ],
            "NORMAL": [
                `Market metrics (RSI: ${inputRsi.toFixed(1)}) are stable`,
                "Maintain trade discipline",
                "Stick to your profit targets"
            ]
        };

        const enrichedAiData = {
            ...aiResponse.data,
            label: label,
            metrics: {
                rsi: inputRsi.toFixed(1),
                momentum: inputRunup.toFixed(1),
                volatility_index: (Math.abs(inputPnl) * 1.5).toFixed(1)
            },
            confidence: mappedConfidence,
            suggestions: suggestions[label] || ["Market environment stable."]
        };

        setAiSteps(s => [...s, "Finalizing Verdict..."]);
        setTimeout(() => {
            setAiWarning(enrichedAiData);
            setPendingTrade({ type, quantity });
            setAiProcessing(false);
            setAiSteps([]);
        }, 800);
    } catch {
        console.warn("AI Engine unreachable. Passing trade.");
        await finalizeTrade(type, quantity, 'UNVERIFIED');
        setAiProcessing(false);
        setAiSteps([]);
    }
  };

  async function finalizeTrade(type, tradeQty, tag) {
    setAiWarning(null);
    setPendingTrade(null);
    try {
      const response = await axios.post('http://localhost:5000/api/trade', {
        userId: user.id,
        stock: data.symbol,
        type: type,
        price: data.current_price,
        quantity: tradeQty,
        aiTag: tag
      });
      if (onTradeUpdate) {
          onTradeUpdate(response.data.newBalance, response.data.portfolio);
      }
      setTradeStatus({ type: 'success', message: `Successfully executed ${type} for ${tradeQty} shares of ${data.symbol}` });
      setTimeout(() => setTradeStatus(null), 5000);
    } catch (err) {
      setTradeStatus({ type: 'error', message: err.response?.data?.error || "Trade failed" });
      setTimeout(() => setTradeStatus(null), 5000);
    }
  };

  const toggleWatchlist = async () => {
    if (!user || !data) return;
    try {
      const res = await axios.post('http://localhost:5000/api/watchlist/toggle', {
        userId: user.id,
        symbol: data.symbol
      });
      if (onUpdateWatchlist) {
          onUpdateWatchlist(res.data.watchlist);
      }
    } catch (err) {
      console.error("Watchlist Error:", err);
    }
  };

  const isFavorite = user?.watchlist?.includes(data?.symbol);

  // Helper formatting function
  const formatNumber = (num) => {
      if (num === undefined || num === null) return 'N/A';
      return Number(num).toLocaleString('en-IN');
  };

  if (loading) {
      return (
          <div className="flex min-h-screen bg-[#0f172a] text-white selection:bg-blue-500/30">
              <div className="flex-1 flex flex-col items-center justify-center">
                  <div className="relative mb-8">
                     <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full animate-pulse"></div>
                     <Activity className="h-16 w-16 text-blue-500 animate-spin relative z-10" />
                  </div>
                  <h2 className="text-2xl font-black text-white italic tracking-tighter uppercase mb-2">Syncing Neural Grid</h2>
                  <p className="text-slate-500 font-medium tracking-wide italic">Fetching deep market diagnostics for {symbol}...</p>
              </div>
          </div>
      );
  }

  if (error || !data) {
      return (
          <div className="flex min-h-screen bg-[#0f172a] text-white selection:bg-rose-500/30">
              <div className="flex-1 flex flex-col items-center p-12 max-w-[1600px] mx-auto w-full">
                  <button onClick={() => navigate('/explore')} className="self-start group flex items-center gap-3 text-slate-500 hover:text-white mb-12 transition-all font-black uppercase text-xs tracking-widest italic">
                      <div className="p-2 bg-slate-800 rounded-lg group-hover:bg-slate-700 transition-colors">
                        <ArrowLeft className="h-4 w-4" /> 
                      </div>
                      Back to Explorer
                  </button>
                  <div className="bg-rose-500/5 border border-dashed border-rose-500/20 p-24 rounded-[50px] text-center w-full">
                      <div className="bg-slate-900 border border-slate-800 p-8 rounded-[35px] inline-block mb-8 shadow-2xl">
                        <AlertCircle className="w-16 h-16 text-rose-500" />
                      </div>
                      <h2 className="text-4xl font-black text-rose-500 mb-4 tracking-tighter italic uppercase">Telemetry Failure</h2>
                      <p className="text-slate-500 max-w-sm mx-auto text-lg font-medium leading-relaxed">
                        {error || "Market data stream interrupted. The selected asset may be offline or restricted."}
                      </p>
                      <button 
                        onClick={() => navigate('/explore')}
                        className="mt-12 py-5 px-12 bg-slate-800 hover:bg-slate-700 text-white font-black rounded-[24px] uppercase tracking-widest text-sm italic transition-all active:scale-95 border border-slate-700"
                      >
                        Search New Vector
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  return (
    <div className={`min-h-screen font-sans selection:bg-blue-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Top Navigation Bar (Since Sidebar is removed) */}
      <div className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-colors duration-300 ${isDark ? 'bg-[#0f172a]/80 border-slate-800/50' : 'bg-white/80 border-slate-200'}`}>
        <div className="max-w-[1850px] mx-auto px-4 md:px-8 h-20 flex items-center justify-between">
            <button onClick={() => navigate('/explore')} className="group flex items-center gap-3 text-slate-500 hover:text-white transition-all font-black uppercase text-[10px] tracking-[0.3em] italic">
                <div className="p-2 bg-slate-800 rounded-lg group-hover:bg-slate-700 transition-colors">
                  <ArrowLeft className="h-3 w-3" /> 
                </div>
                Return to Explorer
            </button>
            <div className="flex items-center gap-4">
               <div className="px-4 py-1.5 bg-slate-800/80 rounded-xl text-[10px] font-black text-slate-400 uppercase tracking-widest border border-slate-700/50">
                  Trade Terminal Active
               </div>
            </div>
        </div>
      </div>

      <div className="max-w-[1850px] mx-auto px-4 md:px-8 py-12 space-y-12 pb-32">
          
        {/* Cinematic Asset Header - Streamlined Precise Center */}
        <div className="relative group overflow-hidden bg-slate-800/20 border border-slate-700/50 backdrop-blur-md rounded-3xl p-8 md:p-10 shadow-xl">
            <div className="absolute top-0 right-0 w-[600px] h-[300px] bg-blue-600/5 blur-[100px] rounded-full -z-10 group-hover:bg-blue-600/10 transition-colors duration-700"></div>
            
            <div className="flex flex-col lg:flex-row justify-between items-center lg:items-end gap-8 relative z-10 text-center lg:text-left">
                <div className="space-y-3">
                    <div className="flex flex-col lg:flex-row items-center gap-4">
                        <h1 className="text-5xl md:text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-blue-100 to-blue-400 tracking-tighter italic leading-none">
                            {data.symbol}
                        </h1>
                        <button 
                            onClick={toggleWatchlist} 
                            className={`p-3 rounded-xl transition-all shadow-lg active:scale-95 ${isFavorite ? 'bg-amber-500/20 text-amber-500 border border-amber-500/30' : 'bg-slate-800 hover:bg-slate-700 text-slate-500 border border-slate-700/50'}`}
                        >
                            <Star className={`h-6 w-6 ${isFavorite ? 'fill-amber-500' : ''}`} />
                        </button>
                    </div>
                    <div className="flex flex-col lg:flex-row items-center gap-2">
                        <div className="px-2 py-0.5 bg-blue-500/10 rounded-md border border-blue-500/20 text-[9px] font-black text-blue-400 uppercase tracking-[0.2em] leading-none mb-1">Vector Verified</div>
                        <h2 className="text-xl text-slate-500 font-bold tracking-tight italic uppercase lg:pl-1">
                            {data.market_info?.shortName || 'Market Insight Terminal'}
                        </h2>
                    </div>
                </div>

                <div className="text-center lg:text-right shrink-0">
                    <p className="text-[9px] text-slate-600 uppercase tracking-[0.3em] font-black mb-2 px-1 italic">Diagnostic Value (INR)</p>
                    <div className="flex items-baseline gap-1.5 justify-center lg:justify-end">
                      <span className="text-slate-700 text-2xl font-mono font-bold italic">₹</span>
                      <h2 className="text-5xl md:text-6xl font-mono font-black text-white tracking-tighter leading-none">{formatNumber(data.current_price)}</h2>
                    </div>
                    <div className="flex items-center justify-center lg:justify-end gap-2 mt-4">
                        <div className={`flex items-center gap-2 font-black text-xl px-4 py-1.5 rounded-xl italic tracking-tighter ${Number(data.change_percent) >= 0 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
                            {Number(data.change_percent) >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                            {Number(data.change_percent) >= 0 ? '+' : ''}{Number(data.change_percent).toFixed(2)}%
                        </div>
                    </div>
                </div>
            </div>
        </div>
        {/* Balanced Terminal Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Primary Diagnostic Column (8 Screens) */}
            <div className="lg:col-span-8 space-y-8">
                {/* Price History Diagnostics */}
                <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-md rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden group">
                    <div className="absolute -top-32 -left-32 w-80 h-80 bg-blue-500/10 blur-[100px] rounded-full group-hover:bg-blue-500/20 transition-colors"></div>
                    <div className="flex justify-between items-center mb-8 relative z-10">
                        <div>
                           <h3 className="text-2xl font-black italic flex items-center gap-3 tracking-tighter">
                              <BarChart3 className="text-blue-500 h-6 w-6" /> Price Diagnostics
                           </h3>
                           <p className="text-slate-500 text-[9px] font-bold uppercase tracking-[0.2em] mt-1.5 italic">Historical Vector Mapping</p>
                        </div>
                        <div className="flex gap-2">
                           <span className="px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[9px] font-black text-slate-500 uppercase tracking-widest italic">3M Analysis Window</span>
                        </div>
                    </div>
                    <div className="h-[380px] w-full relative z-10">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data.history}>
                                <defs>
                                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                <XAxis 
                                  dataKey="date" 
                                  stroke="#475569" 
                                  tick={{fontSize: 10, fontWeight: 700}} 
                                  dy={10} 
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <YAxis 
                                  stroke="#475569" 
                                  domain={['auto', 'auto']} 
                                  tick={{fontSize: 10, fontWeight: 700}} 
                                  axisLine={false}
                                  tickLine={false}
                                  tickFormatter={(val) => `₹${val}`}
                                />
                                <Tooltip 
                                  contentStyle={{backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid #334155', borderRadius: '16px', fontWeight: 'bold', backdropFilter: 'blur(8px)'}} 
                                  itemStyle={{color: '#3b82f6'}}
                                  labelStyle={{color: '#64748b', fontSize: '10px', marginBottom: '4px'}}
                                />
                                <Area type="monotone" dataKey="price" stroke="#3b82f6" strokeWidth={5} fillOpacity={1} fill="url(#colorPrice)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Market Telemetry Matrix */}
                <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-md rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden group">
                    <div className="flex items-center gap-4 mb-8 border-b border-slate-800 pb-6">
                       <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                         <Info className="text-emerald-400 h-6 w-6" />
                       </div>
                       <div>
                          <h3 className="text-2xl font-black italic tracking-tighter">Market Telemetry</h3>
                          <p className="text-slate-500 text-[9px] font-bold uppercase tracking-[0.3em] mt-1 italic leading-none">Global Asset Synchronization Engaged</p>
                       </div>
                    </div>
                    {data.market_info ? (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                            {[
                                { label: "Day High", value: data.market_info.dayHigh, color: "emerald" },
                                { label: "Day Low", value: data.market_info.dayLow, color: "rose" },
                                { label: "Volume", value: data.market_info.volume, color: "blue" },
                                { label: "52wk High", value: data.market_info.fiftyTwoWeekHigh, color: "emerald", highlight: true },
                                { label: "52wk Low", value: data.market_info.fiftyTwoWeekLow, color: "rose", highlight: true },
                            ].map((stat, sIdx) => (
                                <div key={sIdx} className={`group/stat bg-slate-900/60 p-4 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all font-bold`}>
                                    <p className="text-slate-600 text-[8px] font-black uppercase tracking-[0.2em] mb-2 italic">{stat.label}</p>
                                    <p className={`text-2xl font-mono font-black tracking-tighter ${stat.highlight ? `text-emerald-400` : stat.color === 'rose' ? 'text-rose-400' : 'text-white'}`}>₹{formatNumber(stat.value)}</p>
                                </div>
                            ))}
                            <div className="group/stat bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex flex-col justify-center">
                                <p className="text-slate-600 text-[8px] font-black uppercase tracking-[0.2em] mb-2 italic">Telemetry Status</p>
                                <div className="flex items-center gap-2">
                                  <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                                  <p className="text-lg font-black text-white italic tracking-tighter uppercase font-medium">OPTIMAL</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="p-16 bg-slate-900/40 border border-dashed border-slate-800 rounded-3xl text-center">
                          <Activity className="h-10 w-10 text-slate-800 mx-auto mb-4 animate-pulse" />
                          <p className="text-slate-600 italic font-bold tracking-widest uppercase text-xs">Awaiting Synchronized Market Buffer...</p>
                        </div>
                    )}
                </div>

                {/* ===== NEWS & SOCIAL INTELLIGENCE PANEL ===== */}
                <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-md rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden group">
                  <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-purple-500/5 blur-[80px] rounded-full group-hover:bg-purple-500/10 transition-colors"></div>

                  {/* Header */}
                  <div className="flex items-center justify-between mb-6 border-b border-slate-800 pb-5 relative z-10">
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-purple-500/10 rounded-xl border border-purple-500/20">
                        <Newspaper className="text-purple-400 h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-black italic tracking-tighter">News & Social Feed</h3>
                        <p className="text-slate-500 text-[9px] font-bold uppercase tracking-[0.3em] mt-0.5 italic leading-none">Market Intelligence Stream</p>
                      </div>
                    </div>
                    <button
                      onClick={() => fetchNews(symbol)}
                      disabled={newsLoading}
                      className="p-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-500 hover:text-white hover:border-purple-500/50 transition-all"
                    >
                      <RefreshCw className={`h-4 w-4 ${newsLoading ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {/* Tab Switcher */}
                  <div className="flex bg-slate-900/60 p-1 rounded-2xl border border-slate-800 mb-6 relative z-10">
                    <button
                      onClick={() => setNewsTab('news')}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all ${newsTab === 'news' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
                    >
                      <Newspaper className="h-3.5 w-3.5" /> News
                    </button>
                    <button
                      onClick={() => setNewsTab('social')}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all ${newsTab === 'social' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Social
                      {newsData?.social?.messages?.length > 0 && (
                        <span className="px-1.5 py-0.5 bg-blue-500/30 rounded-md text-[8px]">{newsData.social.messages.length}</span>
                      )}
                    </button>
                  </div>

                  {/* Social Sentiment Bar */}
                  {newsTab === 'social' && newsData?.social?.sentimentScore !== null && (
                    <div className="mb-5 p-4 bg-slate-900/60 rounded-2xl border border-slate-800 relative z-10">
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-3">
                          <ThumbsUp className="h-4 w-4 text-emerald-400" />
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Community Sentiment</span>
                        </div>
                        <div className="flex items-center gap-3 text-[10px] font-black">
                          <span className="text-emerald-400">{newsData.social.bullish} Bullish</span>
                          <span className="text-slate-700">|</span>
                          <span className="text-rose-400">{newsData.social.bearish} Bearish</span>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-rose-500/20 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full transition-all duration-1000"
                          style={{ width: `${newsData.social.sentimentScore}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[8px] text-slate-600 font-bold mt-1">
                        <span>BEARISH</span>
                        <span className={`font-black ${newsData.social.sentimentScore >= 60 ? 'text-emerald-400' : newsData.social.sentimentScore <= 40 ? 'text-rose-400' : 'text-amber-400'}`}>{newsData.social.sentimentScore}% BULLISH</span>
                        <span>BULLISH</span>
                      </div>
                    </div>
                  )}

                  {/* Content Area */}
                  <div className="relative z-10 space-y-3 max-h-[520px] overflow-y-auto pr-1 scrollbar-thin scrollbar-track-slate-900 scrollbar-thumb-slate-700">
                    {newsLoading ? (
                      <div className="flex flex-col items-center justify-center py-16 gap-4">
                        <RefreshCw className="h-8 w-8 text-purple-400 animate-spin" />
                        <p className="text-slate-500 text-xs font-black uppercase tracking-widest">Syncing Intelligence Stream...</p>
                      </div>
                    ) : newsTab === 'news' ? (
                      newsData?.news?.length > 0 ? (
                        newsData.news.map((article) => (
                          <a
                            key={article.id}
                            href={article.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group/article flex gap-4 p-4 bg-slate-900/40 hover:bg-slate-900/80 border border-slate-800/60 hover:border-purple-500/30 rounded-2xl transition-all cursor-pointer block"
                          >
                            {article.thumbnail && (
                              <img
                                src={article.thumbnail}
                                alt=""
                                className="w-20 h-16 object-cover rounded-xl flex-shrink-0 opacity-80 group-hover/article:opacity-100 transition-opacity"
                                onError={(e) => e.target.style.display='none'}
                              />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-white font-bold text-sm leading-snug mb-2 line-clamp-2 group-hover/article:text-purple-300 transition-colors">
                                {article.title}
                              </p>
                              <div className="flex items-center gap-3">
                                <span className="text-[9px] font-black text-purple-400 uppercase tracking-widest bg-purple-500/10 px-2 py-0.5 rounded-md">
                                  {article.publisher}
                                </span>
                                <span className="text-[9px] text-slate-600 font-bold">
                                  {article.providerPublishTime
                                    ? new Date(article.providerPublishTime * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                                    : ''}
                                </span>
                                <ExternalLink className="h-3 w-3 text-slate-700 group-hover/article:text-purple-400 transition-colors ml-auto flex-shrink-0" />
                              </div>
                            </div>
                          </a>
                        ))
                      ) : (
                        <div className="py-16 text-center">
                          <Newspaper className="h-10 w-10 text-slate-800 mx-auto mb-3" />
                          <p className="text-slate-600 text-xs font-bold uppercase tracking-widest">No news articles found</p>
                        </div>
                      )
                    ) : (
                      /* SOCIAL TAB */
                      newsData?.social?.messages?.length > 0 ? (
                        newsData.social.messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`p-4 rounded-2xl border transition-all ${
                              msg.sentiment === 'Bullish'
                                ? 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40'
                                : msg.sentiment === 'Bearish'
                                ? 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40'
                                : 'bg-slate-900/40 border-slate-800/60 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              {msg.avatar ? (
                                <img src={msg.avatar} alt={msg.username} className="w-9 h-9 rounded-xl flex-shrink-0 opacity-90" onError={(e) => e.target.style.display='none'} />
                              ) : (
                                <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center flex-shrink-0">
                                  <MessageCircle className="h-4 w-4 text-slate-600" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1.5">
                                  <span className="text-white text-[11px] font-black">@{msg.username}</span>
                                  {msg.sentiment && (
                                    <span className={`flex items-center gap-1 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${
                                      msg.sentiment === 'Bullish'
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'bg-rose-500/20 text-rose-400'
                                    }`}>
                                      {msg.sentiment === 'Bullish' ? <ThumbsUp className="h-2.5 w-2.5" /> : <ThumbsDown className="h-2.5 w-2.5" />}
                                      {msg.sentiment}
                                    </span>
                                  )}
                                  <span className="text-slate-600 text-[9px] ml-auto">
                                    {msg.created_at ? new Date(msg.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                                  </span>
                                </div>
                                <p className="text-slate-300 text-[12px] leading-relaxed font-medium">{msg.body}</p>
                                {msg.likes > 0 && (
                                  <div className="flex items-center gap-1 mt-2 text-[9px] text-slate-600 font-black">
                                    <ThumbsUp className="h-3 w-3" /> {msg.likes} likes
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-16 text-center">
                          <MessageCircle className="h-10 w-10 text-slate-800 mx-auto mb-3" />
                          <p className="text-slate-600 text-xs font-bold uppercase tracking-widest">No social posts found for this ticker</p>
                          <p className="text-slate-700 text-[10px] mt-1">StockTwits primarily covers US-listed symbols</p>
                        </div>
                      )
                    )}
                  </div>
                </div>
            </div>

            {/* Tactical Control Column (4 Screens) */}
            <div className="lg:col-span-4 space-y-8">
                {/* AI Predictive Diagnostic Sidecard */}
                <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-md rounded-2xl p-6 shadow-xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-fuchsia-600/5 blur-[80px] rounded-full -z-10 group-hover:bg-fuchsia-600/10 transition-colors"></div>
                    
                    <div className="flex items-center gap-3 mb-6 relative z-10">
                       <div className="p-2 bg-fuchsia-500/10 rounded-xl border border-fuchsia-500/20">
                         <BrainCircuit className="text-fuchsia-400 h-6 w-6" />
                       </div>
                       <div>
                          <h3 className="text-xl font-black italic tracking-tighter">Diagnostic Core</h3>
                          <p className="text-slate-500 text-[9px] font-bold uppercase tracking-[0.2em] mt-0.5 italic">Neural Scan</p>
                       </div>
                    </div>

                    {!diagnosticResult && !isDiagnosing && (
                        <div className="space-y-6">
                            <p className="text-slate-400 text-xs leading-relaxed font-medium italic relative z-10">
                                Deploy neural identification to analyze behavioral entry risk for <span className="text-white font-bold">{data.symbol}</span>.
                            </p>
                            <button 
                                onClick={runAiDiagnostic}
                                className="group/ai relative w-full py-4 bg-gradient-to-r from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-800 border border-slate-700 hover:border-fuchsia-500/50 text-white font-black rounded-2xl overflow-hidden transition-all shadow-lg active:scale-95 flex items-center justify-center gap-3 italic uppercase tracking-[0.2em] text-[10px]"
                            >
                                Ignite Neural Engine
                            </button>
                        </div>
                    )}
                    
                    {isDiagnosing && (
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 flex flex-col items-center gap-4 relative z-10">
                            <Activity className="w-8 h-8 animate-spin text-fuchsia-400 relative z-10" />
                            <div className="space-y-1 text-center">
                              <p className="text-white font-black italic uppercase tracking-[0.2em] text-[9px]">Processing Matrix</p>
                            </div>
                        </div>
                    )}
                    
                    {diagnosticResult && !isDiagnosing && (
                        <div className="animate-fade-in space-y-6">
                            <div className="flex justify-between items-center bg-slate-950/40 p-5 rounded-2xl border border-slate-800">
                                <div className="space-y-1">
                                    <p className="text-[8px] text-slate-600 font-black uppercase tracking-widest italic">Vector Verdict</p>
                                    <span className={`text-sm font-black italic tracking-tighter px-3 py-1 rounded-lg block ${diagnosticResult.label === 'NORMAL' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
                                        {diagnosticResult.label.replace('_', ' ')}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <p className="text-[8px] text-slate-600 font-black uppercase tracking-widest italic">Risk Score</p>
                                    <h4 className={`text-4xl font-mono font-black italic ${diagnosticResult.risk_score > 60 ? 'text-rose-400' : diagnosticResult.risk_score > 30 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                        {diagnosticResult.risk_score}
                                    </h4>
                                </div>
                            </div>
                            
                            {/* Cognitive Diagnostics Integration */}
                            <div className="flex items-center gap-4 bg-slate-950/40 p-4 rounded-2xl border border-slate-800 shadow-inner">
                                <DisciplineGauge score={diagnosticResult.discipline_score} size="sm" />
                                <div className="text-left">
                                    <p className="text-[7px] text-slate-500 font-black uppercase tracking-widest italic mb-1.5 leading-none">Behavioral Tags</p>
                                    <BehavioralTags biases={diagnosticResult.identified_biases} />
                                </div>
                            </div>

                            <div className="space-y-6 bg-slate-950/20 p-5 rounded-2xl border border-slate-800/50 shadow-inner">
                                <MetricBar label="Market Exhaustion" value={parseFloat(diagnosticResult.metrics.rsi)} suffix="/100Idx" />
                                <MetricBar label="Entry Velocity" value={parseFloat(diagnosticResult.metrics.momentum)} scale={5} suffix="%" />
                                
                                {diagnosticResult.confidence && (
                                    <div className="pt-4 border-t border-slate-800/40 space-y-3">
                                        <div className="flex justify-between text-[9px] font-black italic">
                                            <span className="text-slate-600 uppercase tracking-widest">Neural Confidence</span>
                                            <span className="text-blue-400">{diagnosticResult.confidence.NORMAL}%</span>
                                        </div>
                                        <div className="h-1 w-full bg-slate-950 rounded-full overflow-hidden">
                                            <div className="h-full bg-blue-500/50" style={{ width: `${diagnosticResult.confidence.NORMAL}%` }}></div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="p-5 bg-slate-900/40 rounded-2xl border border-slate-800 relative overflow-hidden group/explain">
                                 <div className={`absolute top-0 left-0 w-1.5 h-full ${diagnosticResult.label === 'NORMAL' ? 'bg-emerald-500/40' : 'bg-rose-500/40'}`}></div>
                                 <p className="text-slate-400 text-[11px] leading-relaxed font-bold italic opacity-90 group-hover/explain:opacity-100 transition-opacity">
                                    "{diagnosticResult.explanation}"
                                 </p>
                            </div>

                            <div className="space-y-2">
                                {diagnosticResult.suggestions.map((s, i) => (
                                    <div key={i} className="flex items-center gap-3 text-[9px] text-fuchsia-300 font-black bg-fuchsia-500/5 px-4 py-2.5 rounded-xl border border-fuchsia-500/10 italic">
                                        <div className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 shadow-[0_0_8px_rgba(217,70,239,0.5)]"></div> {s}
                                    </div>
                                ))}
                            </div>

                            <button onClick={() => setDiagnosticResult(null)} className="w-full py-3.5 bg-slate-900/50 hover:bg-slate-900 border border-slate-800 text-[9px] text-slate-600 hover:text-white transition-all uppercase font-black tracking-[0.4em] rounded-xl italic">Reset Core</button>
                        </div>
                    )}
                </div>

                {/* Tactical Execution Terminal */}
                <div className="bg-slate-800/20 border border-slate-700/50 backdrop-blur-md rounded-3xl p-8 shadow-xl sticky top-28 overflow-hidden group/opt mt-6">
                    <div className="absolute bottom-0 right-0 w-[400px] h-[200px] bg-emerald-600/5 blur-[80px] rounded-full -z-10 group-hover/opt:bg-emerald-600/10 transition-colors duration-700"></div>
                    
                    <div className="flex items-center gap-4 mb-8 border-b border-slate-800 pb-6 relative z-10">
                       <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                         <TrendingUp className="text-emerald-400 h-6 w-6" />
                       </div>
                       <div>
                          <h3 className="text-2xl font-black italic tracking-tighter">Execution Hub</h3>
                          <p className="text-slate-500 text-[9px] font-bold uppercase tracking-[0.3em] mt-0.5 italic leading-none">V-Balance Active</p>
                       </div>
                    </div>

                    {tradeStatus && (
                        <div className={`p-4 rounded-2xl mb-8 flex items-start gap-4 border shadow-lg animate-fade-in relative z-10 ${tradeStatus.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
                            <p className="text-xs font-black italic leading-relaxed">{tradeStatus.message}</p>
                        </div>
                    )}

                    <div className="mb-8 relative z-10">
                        <div className="flex justify-between items-end mb-4">
                            <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] pl-1 italic">Unit volume</label>
                            {user && (
                                <span className="text-[9px] text-slate-400 font-bold italic">
                                    Max Buy: {Math.floor(user.balance / data.current_price)} | Max Sell: {user.portfolio?.find(p => p.symbol === data.symbol)?.quantity || 0}
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-4 bg-slate-950/80 p-3 rounded-2xl border border-slate-800/80 focus-within:border-blue-500/50 transition-all shadow-inner">
                            <button 
                                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                className="h-12 w-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-xl font-bold transition border border-white/5 active:scale-90"
                            >-</button>
                            <input 
                                type="number" 
                                min="1" 
                                value={quantity}
                                onChange={(e) => {
                                    let val = parseInt(e.target.value) || 1;
                                    const maxBuy = user ? Math.floor(user.balance / data.current_price) : Infinity;
                                    const maxSell = user?.portfolio?.find(p => p.symbol === data.symbol)?.quantity || 0;
                                    const absoluteMax = Math.max(maxBuy, maxSell);
                                    if (val > absoluteMax) val = absoluteMax;
                                    setQuantity(Math.max(1, val));
                                }}
                                className="bg-transparent flex-1 text-center text-3xl font-mono font-black text-white outline-none m-0"
                            />
                            <button 
                                onClick={() => {
                                    const maxBuy = user ? Math.floor(user.balance / data.current_price) : Infinity;
                                    const maxSell = user?.portfolio?.find(p => p.symbol === data.symbol)?.quantity || 0;
                                    const absoluteMax = Math.max(maxBuy, maxSell);
                                    setQuantity(Math.min(absoluteMax, quantity + 1));
                                }}
                                className="h-14 w-14 rounded-xl bg-slate-900 hover:bg-slate-800 text-xl font-bold transition border border-white/5 active:scale-90"
                            >+</button>
                        </div>
                    </div>

                    <div className="mb-8 p-6 bg-slate-950/60 rounded-2xl border border-slate-800 flex justify-between items-center relative z-10">
                        <span className="text-slate-500 text-[9px] font-black uppercase tracking-[0.3em] italic relative z-10">Vector Value</span>
                        <p className="text-3xl font-mono font-black text-white tracking-tighter relative z-10">₹{formatNumber(quantity * data.current_price)}</p>
                    </div>

                    <div className="flex flex-col gap-4 relative z-10">
                        <button 
                            onClick={() => requestTrade('BUY')}
                            disabled={aiProcessing}
                            className={`relative w-full py-5 rounded-2xl text-white font-black text-xl tracking-tighter italic shadow-lg transition-all active:scale-[0.98] ${aiProcessing ? 'bg-slate-800 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/40'}`}
                        >
                            {aiProcessing ? (
                                <div className="flex flex-col items-center gap-2">
                                    <Activity className="w-6 h-6 animate-spin" />
                                    <div className="flex flex-col gap-1 items-center">
                                      {aiSteps.slice(-1).map((step, i) => (
                                          <p key={i} className="text-[10px] font-black uppercase tracking-widest text-emerald-400 animate-pulse">{step}</p>
                                      ))}
                                    </div>
                                </div>
                            ) : `BUY`}
                        </button>
                        <button 
                            onClick={() => requestTrade('SELL')}
                            disabled={aiProcessing}
                            className={`relative w-full py-5 rounded-2xl text-white font-black text-xl tracking-tighter italic shadow-lg transition-all active:scale-[0.98] ${aiProcessing ? 'bg-slate-800 cursor-not-allowed' : 'bg-rose-600 hover:bg-rose-500 shadow-rose-900/40'}`}
                        >
                            {aiProcessing ? (
                                <div className="flex flex-col items-center gap-2">
                                    <Activity className="w-6 h-6 animate-spin" />
                                    <div className="flex flex-col gap-1 items-center">
                                      {aiSteps.slice(-1).map((step, i) => (
                                          <p key={i} className="text-[10px] font-black uppercase tracking-widest text-rose-400 animate-pulse">{step}</p>
                                      ))}
                                    </div>
                                </div>
                            ) : `SELL`}
                        </button>
                    </div>
                </div>

                <div className="flex items-center justify-center gap-3 mt-8 opacity-40 hover:opacity-80 transition-opacity">
                    <Clock className="h-5 w-5 text-slate-500" />
                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-[0.4em] italic mb-0">High-Precision Execution Grid</p>
                </div>
            </div>
        </div>

        {/* --- AI SCORE CARD MODAL --- */}
        {aiWarning && pendingTrade && createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
              <div className={`bg-slate-900 border ${aiWarning.risk_score > 60 ? 'border-rose-500' : aiWarning.risk_score > 30 ? 'border-amber-500' : 'border-emerald-500'} rounded-[2rem] p-0 max-w-lg w-full shadow-2xl relative overflow-hidden flex flex-col animate-scale-in max-h-[90vh]`}>
                  
                  {/* Header Section */}
                  <div className={`p-8 pb-6 bg-gradient-to-br ${aiWarning.risk_score > 60 ? 'from-rose-950/40 to-slate-900' : aiWarning.risk_score > 30 ? 'from-amber-950/40 to-slate-900' : 'from-emerald-950/40 to-slate-900'} relative shrink-0`}>
                      <div className="flex justify-between items-start">
                          <div className="flex items-center gap-4">
                              <div className={`p-3.5 rounded-2xl ${aiWarning.risk_score > 60 ? 'bg-rose-500 text-white' : aiWarning.risk_score > 30 ? 'bg-amber-500 text-slate-900' : 'bg-emerald-500 text-white'} shadow-xl`}>
                                  <BrainCircuit className="w-8 h-8" />
                              </div>
                              <div>
                                  <h2 className="text-3xl font-black text-white tracking-tighter italic">Neural Score</h2>
                                  <p className={`font-black tracking-[0.1em] uppercase text-[9px] mt-0.5 ${aiWarning.risk_score > 60 ? 'text-rose-400' : aiWarning.risk_score > 30 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                      {aiWarning.label.replace('_', ' ')} Vector
                                  </p>
                              </div>
                          </div>
                          <button onClick={() => { setAiWarning(null); setPendingTrade(null); }} className="text-slate-500 hover:text-white transition-all bg-slate-800/80 p-2 rounded-full">
                              <X className="w-5 h-5" />
                          </button>
                      </div>

                      {/* Risk Bar */}
                      <div className="mt-8">
                          <div className="flex justify-between items-end mb-3">
                              <span className="text-slate-500 text-[9px] font-black uppercase tracking-[0.2em] pl-1">Risk Matrix</span>
                              <span className={`text-4xl font-mono font-black tracking-tighter ${aiWarning.risk_score > 60 ? 'text-rose-400' : aiWarning.risk_score > 30 ? 'text-amber-400' : 'text-emerald-400'}`}>{aiWarning.risk_score}</span>
                          </div>
                          <div className="h-3 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                              <div 
                                  className={`h-full transition-all duration-1000 ease-out rounded-full ${aiWarning.risk_score > 60 ? 'bg-gradient-to-r from-rose-600 to-rose-400' : aiWarning.risk_score > 30 ? 'bg-gradient-to-r from-amber-600 to-amber-400' : 'bg-gradient-to-r from-emerald-600 to-emerald-400'}`}
                                  style={{ width: `${aiWarning.risk_score}%` }}
                              ></div>
                          </div>
                      </div>
                  </div>

                  <div className="p-8 pt-4 space-y-8 text-left overflow-y-auto custom-scrollbar">
                      {/* Cognitive Bias Warnings */}
                      <div className="flex items-center gap-6 bg-slate-950/60 p-5 rounded-3xl border border-slate-800/50 shadow-inner">
                          <DisciplineGauge score={aiWarning.discipline_score} size="sm" />
                          <div className="text-left flex-1">
                              <h4 className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 flex items-center gap-1.5 leading-none">
                                  <BrainCircuit className="w-3.5 h-3.5 text-indigo-400" /> Behavioral Diagnostic Tags
                              </h4>
                              <BehavioralTags biases={aiWarning.identified_biases} />
                          </div>
                      </div>

                      {/* Insights Grid rewritten as visual bars */}
                      <div className="space-y-6 bg-slate-950/40 p-6 rounded-3xl border border-slate-800/80 shadow-inner">
                        <MetricBar label="Market Exhaustion (RSI)" value={parseFloat(aiWarning.metrics.rsi)} suffix="/100Idx" />
                        <MetricBar label="Entry Velocity" value={parseFloat(aiWarning.metrics.momentum)} scale={5} suffix="%" />
                        <MetricBar label="Portfolio Volatility" value={parseFloat(aiWarning.metrics.volatility_index)} scale={10} suffix="α" />
                      </div>

                      {/* Confidence Matrix Fact-Sheet */}
                      {aiWarning.confidence && (
                        <div className="p-6 bg-slate-900/60 rounded-3xl border border-slate-800/50 space-y-4">
                            <h4 className="text-slate-600 text-[9px] font-black uppercase tracking-[0.3em] flex items-center gap-2 pl-1 mb-2">
                               <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Neural Probability Matrix
                            </h4>
                            <div className="grid grid-cols-1 gap-3">
                                <div className="flex items-center justify-between text-[10px] font-black italic">
                                    <span className="text-slate-500 uppercase tracking-widest">Rational Path</span>
                                    <span className="text-emerald-400">{aiWarning.confidence.NORMAL}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                                    <div className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-1000" style={{ width: `${aiWarning.confidence.NORMAL}%` }}></div>
                                </div>
                                
                                <div className="flex items-center justify-between text-[10px] font-black italic mt-1">
                                    <span className="text-slate-500 uppercase tracking-widest">Emotional Deviation</span>
                                    <span className="text-rose-400">{Math.max(aiWarning.confidence.FOMO_BUY, aiWarning.confidence.PREMATURE_EXIT)}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                                    <div className="h-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.3)] transition-all duration-1000" style={{ width: `${Math.max(aiWarning.confidence.FOMO_BUY, aiWarning.confidence.PREMATURE_EXIT)}%` }}></div>
                                </div>
                            </div>
                        </div>
                      )}

                      {/* Explanation */}
                      <div className="bg-slate-800/20 p-6 rounded-2xl border border-slate-800/50 relative overflow-hidden italic font-bold">
                          <div className={`absolute top-0 left-0 w-1.5 h-full ${aiWarning.risk_score > 60 ? 'bg-rose-500/60' : aiWarning.risk_score > 30 ? 'bg-amber-500/60' : 'bg-emerald-500/60'}`}></div>
                          <p className="text-slate-200 leading-relaxed text-[15px]">
                             "{aiWarning.explanation}"
                          </p>
                      </div>

                      {/* Suggestions */}
                      <div className="space-y-4">
                          <h4 className="text-slate-600 text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 pl-1">
                             <Activity className="w-3.5 h-3.5 text-blue-400" /> Strategic Suggestions
                          </h4>
                          <div className="flex flex-wrap gap-2.5">
                              {aiWarning.suggestions.map((s, i) => (
                                  <span key={i} className="px-4 py-2 bg-blue-500/5 border border-blue-500/10 text-blue-300 text-[11px] font-black italic rounded-xl shadow-sm">
                                      {s}
                                  </span>
                              ))}
                          </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-4 pt-4">
                          <button 
                              onClick={() => { setAiWarning(null); setPendingTrade(null); }}
                              className="flex-1 py-5 rounded-2xl font-black bg-slate-900 hover:bg-slate-850 text-slate-500 hover:text-white transition-all border border-slate-800 uppercase tracking-widest text-[11px] italic active:scale-95"
                          >
                              Abort Sequence
                          </button>
                          <button 
                              onClick={() => finalizeTrade(pendingTrade.type, pendingTrade.quantity, aiWarning.label)}
                              className={`flex-1 py-5 rounded-2xl font-black text-white transition-all uppercase tracking-[0.1em] text-[11px] italic shadow-xl active:scale-95 ${aiWarning.risk_score > 60 ? 'bg-rose-600 hover:bg-rose-500' : aiWarning.risk_score > 30 ? 'bg-amber-600 hover:bg-amber-500 text-slate-900' : 'bg-emerald-600 hover:bg-emerald-500'}`}
                          >
                              {aiWarning.label === 'NORMAL' ? 'Confirm Execution' : 'Override & Execute'}
                          </button>
                      </div>
                  </div>
              </div>
          </div>,
          document.body
        )}
      </div>
    </div>
  );
}

export default StockDetail;
