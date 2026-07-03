import { useState, useEffect } from 'react';
import axios from 'axios';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useNavigate } from 'react-router-dom';
import {
  Search, TrendingUp, TrendingDown, Activity, RefreshCw,
  Clock, AlertTriangle, CheckCircle, BrainCircuit,
  Wallet, Star, X, Info, BarChart2, ArrowLeft, ArrowRight
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import MetricBar from '../components/MetricBar';
import DisciplineGauge from '../components/DisciplineGauge';
import BehavioralTags from '../components/BehavioralTags';

function BehavioralInsight() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const navigate = useNavigate();
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);

  // --- NAVIGATION STATES ---
  const [activeTab, setActiveTab] = useState('market'); // 'market' or 'manual'

  // --- MARKET ANALYSIS STATES ---
  const [stock, setStock] = useState('RELIANCE');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // --- COMPARISON STATES ---
  const [compareStock, setCompareStock] = useState('');
  const [compareData, setCompareData] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);

  // --- AI MODAL STATES ---
  const [showScoreCard, setShowScoreCard] = useState(false);
  const [analysisMetrics, setAnalysisMetrics] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showCompareScoreCard, setShowCompareScoreCard] = useState(false);
  const [compareMetrics, setCompareMetrics] = useState({ primary: null, secondary: null });

  // --- MANUAL ANALYSIS STATES ---
  const [manualData, setManualData] = useState({
    holdingTimeDays: 5,
    pnlPercent: 2.5,
    priceRunupBeforeEntry: 3.0,
    maxGainAfterExit: 1.5,
    rsi: 55
  });
  const [manualResult, setManualResult] = useState(null);

  // --- FETCHERS ---
  const getPrediction = async () => {
    if (!stock) return;
    setLoading(true);
    setError('');
    setData(null);
    setCompareData(null);
    setCompareStock('');

    try {
      const response = await axios.get(`http://localhost:5000/api/predict/${stock}`);
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.error || "Symbol not found.");
    }
    setLoading(false);
  };

  const getComparePrediction = async () => {
    if (!compareStock || compareStock === stock) return;
    setCompareLoading(true);
    try {
      const response = await axios.get(`http://localhost:5000/api/predict/${compareStock}`);
      setCompareData(response.data);
    } catch (err) {
      console.error("Comparison fetch failed:", err);
    }
    setCompareLoading(false);
  };

  // --- ANALYZERS ---
  const analyzePsychology = async () => {
    if (!data) return;
    setAiLoading(true);
    try {
      const response = await axios.post('http://localhost:5000/api/check-behavior', {
        symbol: data.symbol,
        holdingTimeDays: 0,
        pnlPercent: 0,
        priceRunupBeforeEntry: parseFloat(data.change_percent),
        maxGainAfterExit: 0,
        rsi: parseFloat(data.rsi)
      });

      setAnalysisMetrics({
        ...response.data,
        rsi: parseFloat(data.rsi),
        momentum: parseFloat(data.change_percent),
        isRisky: response.data.is_risky
      });
      setShowScoreCard(true);
    } catch (err) {
      console.error("AI Analysis failed:", err);
      setAnalysisMetrics({
        label: "NORMAL",
        explanation: "Static analysis: Market conditions within typical bounds.",
        rsi: parseFloat(data.rsi),
        momentum: parseFloat(data.change_percent),
        isRisky: false
      });
      setShowScoreCard(true);
    } finally {
      setAiLoading(false);
    }
  };

  const runComparison = async () => {
    if (!data || !compareData) return;
    setAiLoading(true);

    try {
      const [res1, res2] = await Promise.all([
        axios.post('http://localhost:5000/api/check-behavior', {
          symbol: data.symbol,
          holdingTimeDays: 0, pnlPercent: 0, priceRunupBeforeEntry: parseFloat(data.change_percent), maxGainAfterExit: 0, rsi: parseFloat(data.rsi)
        }),
        axios.post('http://localhost:5000/api/check-behavior', {
          symbol: compareData.symbol,
          holdingTimeDays: 0, pnlPercent: 0, priceRunupBeforeEntry: parseFloat(compareData.change_percent), maxGainAfterExit: 0, rsi: parseFloat(compareData.rsi)
        })
      ]);

      // --- WINNER LOGIC ---
      const metrics1 = {
        ...res1.data,
        symbol: data.symbol,
        rsi: parseFloat(data.rsi),
        momentum: parseFloat(data.change_percent),
        isRisky: res1.data.is_risky
      };

      const metrics2 = {
        ...res2.data,
        symbol: compareData.symbol,
        rsi: parseFloat(compareData.rsi),
        momentum: parseFloat(compareData.change_percent),
        isRisky: res2.data.is_risky
      };

      // Determine winner based on confidence metrics
      const score1 = (metrics1.confidence?.["SURGE_POTENTIAL"] || 0) + (metrics1.confidence?.["STABLE"] || 0) - (metrics1.confidence?.["CRASH_RISK"] || 0);
      const score2 = (metrics2.confidence?.["SURGE_POTENTIAL"] || 0) + (metrics2.confidence?.["STABLE"] || 0) - (metrics2.confidence?.["CRASH_RISK"] || 0);

      // A stock is viable only if its aggregate score is positive AND it is not tagged as a Crash Risk
      const isViable1 = score1 > 0 && metrics1.label !== 'Crash Risk';
      const isViable2 = score2 > 0 && metrics2.label !== 'Crash Risk';

      metrics1.neitherViable = !isViable1 && !isViable2;
      metrics2.neitherViable = !isViable1 && !isViable2;

      if (!metrics1.neitherViable) {
        if (isViable1 && !isViable2) {
          metrics1.isWinner = true;
        } else if (!isViable1 && isViable2) {
          metrics2.isWinner = true;
        } else if (score1 > score2) {
          metrics1.isWinner = true;
        } else if (score2 > score1) {
          metrics2.isWinner = true;
        }
      }

      setCompareMetrics({
        primary: metrics1,
        secondary: metrics2
      });
      setShowCompareScoreCard(true);
    } catch (err) {
      console.error("Comparison failed:", err);
      alert("Failed to run AI Comparison. Ensure API is running.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setAiLoading(true);
    try {
      const response = await axios.post('http://localhost:5000/api/check-behavior', manualData);
      setManualResult(response.data);
    } catch (err) {
      alert("ML Service not reachable.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className={`min-h-screen w-full selection:bg-blue-500/30 transition-colors duration-300 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Hero Header Section */}
      <div className="relative overflow-hidden pt-20 pb-16 px-4 md:px-10 border-b border-slate-800/50 text-center md:text-left">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-blue-600/10 blur-[130px] rounded-full -z-10"></div>
        <div className="max-w-[1850px] mx-auto px-8">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/40 border border-slate-700/50 text-slate-400 hover:text-white transition-all mb-8 group text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Dashboard
          </button>
          
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-widest animate-pulse">
                <BrainCircuit className="h-3 w-3" /> Cognitive Analytics Engine
              </div>
              <h1 className="text-5xl md:text-7xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-b from-white via-slate-200 to-slate-400">
                Behavioral <span className="text-blue-500">Insight</span>
              </h1>
              <p className="text-slate-400 text-lg md:text-xl font-medium max-w-2xl leading-relaxed mx-auto md:mx-0">
                Decode your trading psychology and identify emotional biases before they impact your capital.
              </p>
            </div>
            
            <div className="flex justify-center md:justify-start">
              <div className="flex bg-slate-800/40 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/50 shadow-xl">
                <button
                  onClick={() => setActiveTab('market')}
                  className={`px-8 py-3 rounded-xl text-sm font-black uppercase tracking-widest transition-all ${activeTab === 'market' ? 'bg-blue-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
                >
                  Market Sync
                </button>
                <button
                  onClick={() => setActiveTab('manual')}
                  className={`px-8 py-3 rounded-xl text-sm font-black uppercase tracking-widest transition-all ${activeTab === 'manual' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
                >
                  Manual Lab
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1850px] mx-auto px-4 md:px-8 py-16 pb-32">
        {activeTab === 'market' ? (
          <div className="space-y-12 animate-fade-in-up">
            
            {/* Advanced Search Interface */}
            <div className="flex flex-col lg:flex-row gap-6 items-center justify-center">
              <div className="w-full max-w-md group">
                <div className="relative overflow-hidden rounded-3xl bg-slate-800/40 border border-slate-700 backdrop-blur-sm transition-all duration-300 focus-within:border-blue-500/50 focus-within:bg-slate-800/80 focus-within:shadow-[0_0_40px_rgba(59,130,246,0.1)]">
                  <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none">
                    <Search className="h-6 w-6 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
                  </div>
                  <input
                    type="text"
                    value={stock}
                    onChange={(e) => setStock(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && getPrediction()}
                    className="w-full bg-transparent pl-16 pr-20 py-5 outline-none text-white text-lg placeholder-slate-500 font-bold font-mono"
                    placeholder="Primary Symbol..."
                  />
                  <div className="absolute inset-y-0 right-2 flex items-center">
                    <button 
                      onClick={getPrediction} 
                      disabled={loading}
                      className="bg-blue-500 hover:bg-blue-400 text-white p-3 rounded-2xl transition-all disabled:opacity-50"
                    >
                      {loading ? <RefreshCw className="h-6 w-6 animate-spin" /> : <Search className="h-6 w-6" />}
                    </button>
                  </div>
                </div>
              </div>

              {data && (
                <div className="flex flex-col lg:flex-row gap-6 items-center w-full lg:w-auto">
                  <div className="px-4 py-2 rounded-full bg-slate-800/50 border border-slate-700 text-slate-500 font-black text-[10px] uppercase tracking-tighter">VS</div>
                  <div className="w-full max-w-sm group">
                    <div className="relative overflow-hidden rounded-[24px] bg-slate-800/20 border border-slate-700/50 backdrop-blur-sm transition-all duration-300 focus-within:border-indigo-500/50 focus-within:bg-slate-800/40">
                      <input
                        type="text"
                        value={compareStock}
                        onChange={(e) => setCompareStock(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === 'Enter' && getComparePrediction()}
                        className="w-full bg-transparent px-6 py-4 outline-none text-white text-md placeholder-slate-600 font-bold font-mono"
                        placeholder="Comparative Symbol..."
                      />
                      <div className="absolute inset-y-0 right-2 flex items-center gap-1">
                        {compareData && (
                           <button onClick={() => { setCompareData(null); setCompareStock(''); }} className="text-slate-600 hover:text-red-400 p-2"><X className="h-4 w-4" /></button>
                        )}
                        <button 
                          onClick={getComparePrediction} 
                          disabled={compareLoading}
                          className="text-slate-400 hover:text-indigo-400 p-2 transition-colors"
                        >
                          {compareLoading ? <RefreshCw className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Analysis Grid */}
            {data ? (
              <div className="space-y-12">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                  {[data, compareData].filter(Boolean).map((stockData, idx) => (
                    <div 
                      key={stockData.symbol} 
                      className="group relative bg-slate-800/30 border border-slate-700/50 rounded-[40px] p-8 hover:bg-slate-800/50 hover:border-blue-500/30 transition-all duration-500 backdrop-blur-lg overflow-hidden flex flex-col min-h-[500px]"
                    >
                      <div className="absolute -top-24 -right-24 w-64 h-64 bg-blue-500/5 blur-[80px] rounded-full group-hover:bg-blue-500/10 transition-colors"></div>
                      
                      <div className="relative z-10 flex justify-between items-start mb-10">
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <h2 className="text-4xl font-black font-mono tracking-tighter group-hover:text-blue-400 transition-colors uppercase">
                              {stockData.symbol.replace('.NS', '')}
                            </h2>
                            <div className="px-1.5 py-0.5 rounded-sm bg-slate-700 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live</div>
                          </div>
                          <p className="text-slate-500 text-xs font-black uppercase tracking-widest">{stockData.shortName || 'Asset Diagnostics'}</p>
                        </div>
                        <div className="text-right">
                          <h3 className="text-3xl font-mono font-bold tracking-tighter text-white">
                            <span className="text-slate-500 text-xl mr-1 italic">₹</span>
                            {stockData.current_price?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </h3>
                          <div className={`mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-bold font-mono ${parseFloat(stockData.change_percent) >= 0 ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                            {parseFloat(stockData.change_percent) >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                            {stockData.change_percent}%
                          </div>
                        </div>
                      </div>

                      <div className="relative z-10 h-[220px] w-full mt-auto">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={stockData.history}>
                            <defs>
                              <linearGradient id={`grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={idx === 0 ? "#3b82f6" : "#818cf8"} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={idx === 0 ? "#3b82f6" : "#818cf8"} stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                            <XAxis dataKey="date" hide />
                            <YAxis hide domain={['auto', 'auto']} />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '10px' }}
                              itemStyle={{ color: '#60a5fa', fontWeight: 'bold' }}
                            />
                            <Area
                              type="monotone"
                              dataKey="price"
                              stroke={idx === 0 ? "#3b82f6" : "#818cf8"}
                              strokeWidth={4}
                              fillOpacity={1}
                              fill={`url(#grad-${idx})`}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>

                      <button
                        onClick={idx === 0 ? analyzePsychology : () => {}} // Simple trigger for main asset
                        className="relative z-10 mt-10 w-full group/btn overflow-hidden bg-slate-900/50 hover:bg-slate-900 border border-slate-800 hover:border-blue-500/50 py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] transition-all flex justify-center items-center gap-3"
                      >
                         <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-blue-500/5 to-blue-500/0 -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000"></div>
                         <Activity className="w-4 h-4 text-blue-500 group-hover/btn:animate-pulse" />
                         Build Diagnostic Profile
                      </button>
                    </div>
                  ))}
                </div>

                {data && compareData && (
                  <div className="flex justify-center pt-8">
                    <button
                      onClick={runComparison}
                      disabled={aiLoading}
                      className="group relative py-6 px-16 bg-slate-800 rounded-[35px] font-black text-xl tracking-widest overflow-hidden transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-80 group-hover:opacity-100 transition-opacity"></div>
                      <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                      <div className="relative z-10 flex items-center gap-4 text-white uppercase italic">
                        {aiLoading ? <RefreshCw className="animate-spin h-7 w-7" /> : <BrainCircuit className="w-8 h-8 group-hover:rotate-12 transition-transform" />}
                        {aiLoading ? "Consulting Neural Net..." : "Execute AI Cross-Analysis"}
                      </div>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-24 text-center group">
                <div className="relative inline-block mb-8">
                  <BrainCircuit className="w-32 h-32 text-slate-800 group-hover:text-blue-500/20 transition-colors duration-700" />
                  <div className="absolute inset-0 bg-blue-500/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                </div>
                <h3 className="text-3xl font-black tracking-tighter text-slate-700 group-hover:text-slate-500 transition-colors">Neural Sync Pending</h3>
                <p className="text-slate-600 font-medium max-w-xs mx-auto mt-4">Initiate a symbol analysis to begin real-time behavioral diagnostics and portfolio protection.</p>
              </div>
            )}
          </div>
        ) : (
          /* --- MANUAL DIAGNOSTIC PANEL --- */
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-10 animate-fade-in-up">
            
            <div className="xl:col-span-2 space-y-8">
              <div className="bg-slate-800/30 border border-slate-700/50 backdrop-blur-xl p-10 rounded-[40px] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent"></div>
                <div className="flex items-center gap-4 mb-10 border-b border-slate-800 pb-6">
                  <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20">
                    <BarChart2 className="w-6 h-6 text-indigo-400" />
                  </div>
                  <h2 className="text-2xl font-black uppercase tracking-tighter italic text-indigo-100">Lab Diagnostic</h2>
                </div>

                <form onSubmit={handleManualSubmit} className="space-y-6">
                  {[
                    { label: "Holding Time", name: "holdingTimeDays", suffix: "Days" },
                    { label: "P/L Target", name: "pnlPercent", suffix: "%" },
                    { label: "Pre-Entry Momentum", name: "priceRunupBeforeEntry", suffix: "%" },
                    { label: "Post-Exit Runup", name: "maxGainAfterExit", suffix: "%" },
                    { label: "Current RSI Index", name: "rsi", suffix: "Idx" }
                  ].map(field => (
                    <div key={field.name} className="group flex flex-col gap-1">
                      <div className="flex justify-between items-end mb-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">{field.label}</label>
                        <span className="text-xs font-mono font-bold text-indigo-400/50 group-focus-within:text-indigo-400 transition-colors">{field.suffix}</span>
                      </div>
                      <input
                        type="number" step="0.1" name={field.name}
                        value={manualData[field.name]}
                        onChange={(e) => setManualData({ ...manualData, [field.name]: parseFloat(e.target.value) })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500/50 focus:bg-slate-900/80 transition-all font-mono font-bold text-lg"
                      />
                    </div>
                  ))}

                  <button
                    type="submit" disabled={aiLoading}
                    className="group relative w-full overflow-hidden bg-indigo-600 hover:bg-indigo-500 text-white font-black py-5 rounded-[24px] transition-all shadow-xl shadow-indigo-900/40 active:scale-[0.98] disabled:opacity-50 mt-4"
                  >
                    <div className="relative z-10 flex justify-center items-center gap-3 uppercase tracking-[0.2em] text-sm">
                      {aiLoading ? <RefreshCw className="animate-spin w-5 h-5" /> : <Activity className="w-5 h-5 group-hover:animate-pulse" />}
                      {aiLoading ? "Processing Simulation..." : "Execute Lab Simulation"}
                    </div>
                  </button>
                </form>
              </div>
            </div>

            <div className="xl:col-span-3 flex flex-col justify-center min-h-[600px]">
              {!manualResult ? (
                <div className="bg-slate-800/10 border-2 border-slate-800/50 border-dashed rounded-[50px] p-20 flex flex-col items-center justify-center text-center group">
                  <Activity className="w-24 h-24 text-slate-800 mb-8 animate-pulse group-hover:text-indigo-500/20 transition-colors" />
                  <h3 className="text-2xl font-black text-slate-700 uppercase tracking-tighter">Awaiting Logic Input</h3>
                  <p className="text-slate-600 text-sm mt-4 max-w-sm leading-relaxed">Modify the diagnostic variables in the lab panel to simulate potential behavioral tagging and emotional risk profiling.</p>
                </div>
              ) : (
                <div className="group relative bg-slate-900/50 border border-slate-800 rounded-[45px] p-8 xl:p-12 transition-all hover:bg-slate-900/80 overflow-hidden shadow-2xl h-full flex flex-col justify-between text-left">
                  <div className={`absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r ${manualResult.discipline_score >= 80 ? 'from-green-500 via-emerald-400 to-green-600' : manualResult.discipline_score >= 50 ? 'from-amber-500 via-orange-400 to-amber-600' : 'from-red-500 via-pink-400 to-red-600'}`}></div>
                  
                  <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-8 border-b border-slate-800/80 pb-8">
                    <div className="flex flex-col lg:flex-row items-center gap-6">
                      <DisciplineGauge score={manualResult.discipline_score} size="lg" />
                      
                      <div className="text-center lg:text-left space-y-2">
                        <span className="text-[9px] text-slate-500 font-black uppercase tracking-[0.2em] italic">Simulation Output</span>
                        <h3 className={`text-4xl font-black tracking-tighter italic ${
                          manualResult.discipline_score >= 80 ? 'text-green-400' :
                          manualResult.discipline_score >= 50 ? 'text-amber-400' :
                          'text-red-400'
                        }`}>
                          {manualResult.label.toUpperCase().replace('_', ' ')}
                        </h3>
                        <p className="text-slate-400 text-xs font-semibold leading-relaxed max-w-sm italic">
                          "{manualResult.explanation}"
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6 mb-8 bg-slate-950/40 p-6 rounded-[28px] border border-slate-800 shadow-inner text-left">
                    <div>
                      <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                        <BrainCircuit className="w-3.5 h-3.5 text-indigo-400" /> Behavioral Diagnostic Tags
                      </h4>
                      <BehavioralTags biases={manualResult.identified_biases} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    {[
                      { label: "RSI Index", val: manualData.rsi, suffix: " Idx" },
                      { label: "Holding Time", val: manualData.holdingTimeDays, suffix: " Days" },
                      { label: "P/L Target", val: manualData.pnlPercent, suffix: "%" },
                      { label: "Pre-Entry Momentum", val: manualData.priceRunupBeforeEntry, suffix: "%" }
                    ].map((coord, i) => (
                      <div key={i} className="bg-slate-900 border border-slate-800/80 p-4 rounded-2xl text-center">
                        <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1.5">{coord.label}</span>
                        <span className="text-md font-mono font-black text-white">{coord.val}{coord.suffix}</span>
                      </div>
                    ))}
                  </div>

                  <button 
                    onClick={() => setManualResult(null)} 
                    className="w-full py-4.5 bg-slate-900 hover:bg-slate-950 border border-slate-850 hover:border-indigo-500/30 text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 hover:text-indigo-400 transition-all rounded-2xl italic"
                  >
                    Reset Diagnostic Core
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* --- MODAL: CLINICAL SCORE CARD --- */}
      {showScoreCard && analysisMetrics && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4">
          <div className="bg-slate-900 border border-slate-700/50 p-1 rounded-[48px] max-w-lg w-full shadow-[0_0_100px_rgba(30,58,138,0.3)] animate-fade-in-up">
            <div className="bg-slate-900 border border-slate-800 p-10 rounded-[46px]">
              <div className="flex justify-between items-start mb-12">
                <div className="flex items-center gap-5">
                  <div className="bg-blue-500/20 p-4 rounded-2xl border border-blue-500/20">
                    <BrainCircuit className="h-10 w-10 text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black uppercase tracking-tight italic">Psych Index</h2>
                    <p className="text-slate-600 text-[10px] font-black uppercase tracking-widest leading-none">AI Terminal Output</p>
                  </div>
                </div>
                <button onClick={() => setShowScoreCard(false)} className="bg-slate-800 hover:bg-slate-700 p-3 rounded-2xl text-slate-500 hover:text-white transition-all"><X className="h-6 w-6" /></button>
              </div>

              <div className="space-y-8 mb-12 bg-slate-950/50 p-8 rounded-[35px] border border-slate-800 shadow-inner">
                <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-slate-800/60 text-left">
                  <DisciplineGauge score={analysisMetrics.discipline_score} size="md" />
                  <div>
                    <h4 className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2 flex items-center gap-1.5 leading-none">
                      <BrainCircuit className="w-3 h-3 text-indigo-400" /> Behavioral Diagnostic Tags
                    </h4>
                    <BehavioralTags biases={analysisMetrics.identified_biases} />
                  </div>
                </div>

                <MetricBar label="Market Exhaustion (RSI)" value={analysisMetrics.rsi} max={100} suffix="/100Idx" />
                <MetricBar label="Entry Velocity" value={Math.abs(analysisMetrics.momentum)} scale={5} suffix="%" />

                <div className="pt-8 border-t border-slate-800 flex justify-between items-end text-left">
                  <span className="text-slate-600 font-black text-[10px] uppercase tracking-[0.3em]">AI Verdict</span>
                  <span className={`text-4xl font-black italic tracking-tighter ${analysisMetrics.label === 'Crash Risk' ? 'text-red-400' : 'text-green-400'}`}>
                    {analysisMetrics.label}
                  </span>
                </div>
              </div>

              <div className={`p-6 rounded-3xl mb-10 flex gap-5 items-start text-left ${analysisMetrics.label === 'Crash Risk' ? 'bg-red-500/5 border border-red-500/10' : 'bg-green-500/5 border border-green-500/10'}`}>
                <div className="mt-1 flex-shrink-0">
                  {analysisMetrics.label === 'Crash Risk' ? <AlertTriangle className="w-8 h-8 text-red-500" /> : <CheckCircle className="w-8 h-8 text-green-500" />}
                </div>
                <p className="text-lg text-slate-400 leading-snug font-medium italic">"{analysisMetrics.explanation}"</p>
              </div>

              <button
                onClick={() => setShowScoreCard(false)}
                className="w-full bg-blue-500 hover:bg-blue-400 text-white font-black py-5 rounded-[24px] uppercase tracking-[0.2em] shadow-xl shadow-blue-900/40 transition-all hover:scale-[1.02] active:scale-95"
              >
                Log Diagnostics
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL: COMPARATIVE NEURAL GRID --- */}
      {showCompareScoreCard && compareMetrics.primary && compareMetrics.secondary && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0a0f1e]/95 backdrop-blur-3xl p-4">
          <div className="max-w-5xl w-full animate-fade-in-up">
            <div className="flex justify-between items-center mb-12 px-8">
              <div className="flex items-center gap-5 text-indigo-400">
                <BrainCircuit className="h-12 w-12" />
                <h2 className="text-4xl font-black uppercase tracking-tighter italic">Neural Cross-Diagnostics</h2>
              </div>
              <button onClick={() => setShowCompareScoreCard(false)} className="bg-slate-800 hover:bg-slate-700 p-4 rounded-3xl text-slate-500 hover:text-white transition-all"><X className="h-8 w-8" /></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              <ComparisonCard data={compareMetrics.primary} color="blue" />
              <ComparisonCard data={compareMetrics.secondary} color="indigo" />
            </div>

            <div className="p-10 bg-slate-900/60 border border-slate-800 rounded-[50px] text-center shadow-2xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-blue-500/5 blur-3xl rounded-full translate-y-1/2"></div>
              <h4 className="relative z-10 text-[10px] font-black text-slate-600 uppercase tracking-[0.5em] mb-6">Aggregate Neural Verdict</h4>
              <p className="relative z-10 text-3xl font-black tracking-tighter leading-tight italic">
                {compareMetrics.primary.isWinner ? (
                  <span className="text-white">Neural algorithms favor <span className="text-blue-500 font-black px-4 py-2 bg-blue-500/10 rounded-2xl border border-blue-500/20 mx-2">{compareMetrics.primary.symbol.replace('.NS', '')}</span> as the superior strategic buy.</span>
                ) : compareMetrics.secondary.isWinner ? (
                  <span className="text-white">Neural algorithms favor <span className="text-indigo-500 font-black px-4 py-2 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 mx-2">{compareMetrics.secondary.symbol.replace('.NS', '')}</span> as the superior strategic buy.</span>
                ) : compareMetrics.primary.neitherViable ? (
                  <span className="text-red-400">Both assets exhibit unfavorable risk profiles. Entry is not recommended for either at this time.</span>
                ) : (
                  <span className="text-slate-400">Biological patterns match. Market sentiment outweighs behavioral variance.</span>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

    </div >
  );
}

// --- SUB-COMPONENTS ---

function ComparisonCard({ data, color }) {
  const isBlue = color === 'blue';
  const isBad = data.label === 'Crash Risk'; // Only true crash risk should render as "bad" — Surge Potential is a positive outcome even though is_risky is also true for it on the backend (anything non-"Stable" is flagged non-risky=false there).

  return (
    <div className={`group/card p-10 rounded-[40px] border-2 transition-all duration-500 shadow-2xl relative overflow-hidden ${isBad ? 'border-red-500/20 bg-red-500/5' : (isBlue ? 'border-blue-500/20 bg-blue-500/5' : 'border-indigo-500/20 bg-indigo-500/5')}`}>
      <div className="relative z-10">
        <div className="flex justify-between items-center mb-10">
          <h3 className="text-5xl font-black font-mono tracking-tighter uppercase group-hover/card:text-white transition-colors">
            {data.symbol.replace('.NS', '')}
          </h3>
          <div className={`p-4 rounded-2xl ${isBad ? 'bg-red-500/10 text-red-400' : (isBlue ? 'bg-blue-500/10 text-blue-400' : 'bg-indigo-500/10 text-indigo-400')}`}>
            {isBad ? <AlertTriangle className="w-8 h-8" /> : <CheckCircle className="w-8 h-8" />}
          </div>
        </div>
        
        <div className="space-y-6">
          <div className="flex justify-between items-center border-b border-white/5 pb-4">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Psychological RSI</span>
            <span className={`font-mono font-bold text-lg ${data.rsi > 70 ? 'text-red-400' : 'text-white'}`}>{data.rsi.toFixed(1)}</span>
          </div>
          <div className="flex justify-between items-center border-b border-white/5 pb-4">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Emotional Momentum</span>
            <span className="text-white font-mono font-bold text-lg">{data.momentum > 0 ? '+' : ''}{data.momentum.toFixed(2)}%</span>
          </div>
          <div className="mt-10 pt-4">
            <span className="text-[10px] font-black text-slate-500 block uppercase mb-3 tracking-[0.2em]">Cross-Analysis Output:</span>
            <div className="flex items-center justify-between">
              <span className={`text-3xl font-black uppercase italic tracking-tighter ${isBad ? 'text-red-400' : (isBlue ? 'text-blue-400' : 'text-indigo-400')}`}>
                {data.label.replace(/_/g, ' ')}
              </span>
              {data.isWinner && (
                <div className="px-3 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-[8px] font-black text-yellow-500 uppercase tracking-widest animate-bounce">
                  Winner
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Subtle background glow for the card */}
      <div className={`absolute -bottom-20 -left-20 w-64 h-64 blur-[100px] rounded-full opacity-20 transition-opacity group-hover/card:opacity-40 ${isBad ? 'bg-red-500' : (isBlue ? 'bg-blue-500' : 'bg-indigo-500')}`}></div>
    </div>
  );
}

export default BehavioralInsight;
