import { LayoutDashboard, Search, Star, Briefcase, Clock, BrainCircuit, LogOut, Wallet, User, Menu, X, Sun, Moon } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useState } from 'react';

function Navbar({ user, onLogout, theme, onToggleTheme }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isDark = theme === 'dark';

  const navLinks = [
    { name: 'Overview', path: '/dashboard', icon: LayoutDashboard, color: 'text-blue-400' },
    { name: 'Explorer', path: '/explore', icon: Search, color: 'text-indigo-400' },
    { name: 'Behavior', path: '/behavior', icon: BrainCircuit, color: 'text-cyan-400' },
    { name: 'Portfolio', path: '/portfolio', icon: Briefcase, color: 'text-purple-400' },
    { name: 'Watchlist', path: '/watchlist', icon: Star, color: 'text-yellow-400' },
    { name: 'History', path: '/history', icon: Clock, color: 'text-emerald-400' },
  ];

  return (
    <nav
      className="sticky top-0 z-[100] w-full backdrop-blur-xl border-b px-10 py-5 transition-colors duration-300"
      style={{
        backgroundColor: isDark ? 'rgba(15,23,42,0.85)' : 'rgba(248,250,252,0.90)',
        borderColor: isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)',
      }}
    >
      <div className="max-w-[1600px] mx-auto flex items-center justify-between">
        
        {/* --- LOGO --- */}
        <div 
          className="flex items-center gap-3 cursor-pointer group"
          onClick={() => navigate('/dashboard')}
        >
          <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-900/40 group-hover:scale-110 transition-transform">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <h1 className={`text-2xl font-black tracking-tighter ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Trade<span className="text-blue-500">Morph</span>
          </h1>
        </div>

        {/* --- DESKTOP LINKS --- */}
        <div className="hidden lg:flex items-center gap-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path || location.pathname.startsWith(link.path + '/');
            return (
              <button
                key={link.path}
                onClick={() => navigate(link.path)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  isActive
                  ? 'bg-blue-600/15 text-blue-500'
                  : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? link.color : isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                {link.name}
              </button>
            );
          })}
        </div>

        {/* --- USER ACTIONS --- */}
        <div className="hidden md:flex items-center gap-5">
          {/* Balance */}
          <div className="flex flex-col items-end">
            <span className={`text-[10px] font-black uppercase tracking-[0.2em] leading-none mb-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Virtual Balance</span>
            <div className="flex items-center gap-2 text-green-500 font-mono font-bold">
              <Wallet className="h-4 w-4" />
              <span className="text-lg tracking-tighter">₹{user?.balance !== undefined ? user.balance.toLocaleString('en-IN') : "0"}</span>
            </div>
          </div>

          <div className={`h-8 w-px ${isDark ? 'bg-slate-700/50' : 'bg-slate-200'}`}></div>

          {/* --- THEME TOGGLE --- */}
          <button
            onClick={onToggleTheme}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className={`relative flex items-center w-14 h-7 rounded-full transition-all duration-300 focus:outline-none ${
              isDark ? 'bg-slate-700 border border-slate-600' : 'bg-blue-100 border border-blue-200'
            }`}
          >
            <span
              className={`absolute flex items-center justify-center w-5 h-5 rounded-full shadow-md transition-all duration-300 ${
                isDark
                  ? 'left-1 bg-slate-900'
                  : 'left-8 bg-white'
              }`}
            >
              {isDark
                ? <Moon className="w-3 h-3 text-blue-400" />
                : <Sun className="w-3 h-3 text-amber-500" />
              }
            </span>
          </button>

          <div className={`h-8 w-px ${isDark ? 'bg-slate-700/50' : 'bg-slate-200'}`}></div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/portfolio')}
              className={`p-2 border rounded-xl transition-all group ${
                isDark ? 'bg-slate-800 hover:bg-slate-700 border-slate-700' : 'bg-white hover:bg-slate-50 border-slate-200'
              }`}
            >
              <User className={`w-5 h-5 group-hover:text-blue-400 transition-colors ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 px-4 py-2 rounded-xl transition-all text-sm font-bold"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* --- MOBILE TOGGLE --- */}
        <button 
          className={`lg:hidden p-2 ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          {isMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* --- MOBILE MENU --- */}
      {isMenuOpen && (
        <div
          className="lg:hidden absolute top-full left-0 w-full border-b p-6 space-y-4 animate-fade-in-down transition-colors"
          style={{
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
            borderColor: isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)',
          }}
        >
          {navLinks.map((link) => (
            <button
              key={link.path}
              onClick={() => { navigate(link.path); setIsMenuOpen(false); }}
              className={`w-full flex items-center gap-4 p-4 rounded-2xl text-lg font-bold transition-colors ${
                isDark ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-800'
              }`}
            >
              <link.icon className={`w-6 h-6 ${link.color}`} />
              {link.name}
            </button>
          ))}
          <div className={`pt-4 border-t flex justify-between items-center ${isDark ? 'border-slate-700' : 'border-slate-200'}`}>
            <div className="flex items-center gap-2 font-mono font-bold text-green-500">
              <Wallet className="h-5 w-5" />
              ₹{user?.balance?.toLocaleString()}
            </div>
            <div className="flex items-center gap-4">
              <button onClick={onToggleTheme} className="p-2">
                {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-blue-500" />}
              </button>
              <button onClick={onLogout} className="text-red-400 font-bold">Logout</button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

// Simple Logo Icon
function Zap({ className }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
        </svg>
    )
}

export default Navbar;
