import { Zap, Heart } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

function Footer() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <footer className={`w-full border-t py-16 px-10 mt-auto transition-colors duration-300 ${isDark ? 'bg-[#0f172a] border-slate-800/50' : 'bg-white border-slate-200'}`}>
      <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row justify-between items-center gap-12">
        
        <div className="flex flex-col items-center md:items-start">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-blue-600/20 p-2 rounded-lg">
                <Zap className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className={`text-xl font-black tracking-tighter ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Trade<span className="text-blue-500">Morph</span>
            </h2>
          </div>
          <p className={`text-sm max-w-xs text-center md:text-left ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            The next generation of behavioral stock trading. Analyze your biases, master the market.
          </p>
        </div>

        <div className="flex gap-12 text-sm">
          <div className="flex flex-col gap-3">
            <span className={`font-bold uppercase tracking-widest text-xs ${isDark ? 'text-white' : 'text-slate-800'}`}>Product</span>
            <a href="/explore" className={`hover:text-blue-400 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Market Explorer</a>
            <a href="/behavior" className={`hover:text-blue-400 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Behavioral Tool</a>
            <a href="/dashboard" className={`hover:text-blue-400 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Overview</a>
          </div>
          <div className="flex flex-col gap-3">
            <span className={`font-bold uppercase tracking-widest text-xs ${isDark ? 'text-white' : 'text-slate-800'}`}>Support</span>
            <a href="#" className={`hover:text-blue-400 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Help Center</a>
            <a href="#" className={`hover:text-blue-400 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>API Docs</a>
            <a href="#" className={`hover:text-blue-400 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Terms of Service</a>
          </div>
        </div>

        <div className="flex flex-col items-center md:items-end">
          <p className={`text-xs mb-2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>© 2026 TradeMorph Inc.</p>
          <p className={`text-[10px] flex items-center gap-1 ${isDark ? 'text-slate-600' : 'text-slate-400'}`}>
            Built with <Heart className="w-3 h-3 text-red-500 fill-red-500" /> for modern traders
          </p>
        </div>

      </div>
    </footer>
  );
}

export default Footer;
