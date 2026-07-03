import React from 'react';

function MetricBar({ label, value, max = 100, scale = 1, suffix = "" }) {
  const percentage = Math.min((parseFloat(value) * scale) || 0, 100);
  const isHigh = percentage > 70;
  const displayVal = typeof value === 'number' ? value.toFixed(1) : parseFloat(value).toFixed(1);
  
  return (
    <div className="space-y-3 w-full text-left">
      <div className="flex justify-between items-end">
        <span className="text-[10px] font-black tracking-[0.2em] text-slate-500 uppercase">{label}</span>
        <span className={`font-mono font-bold text-sm ${isHigh ? 'text-rose-400' : 'text-blue-400'}`}>
          {!isNaN(displayVal) ? displayVal : value}{suffix}
        </span>
      </div>
      <div className="h-2.5 bg-slate-900/80 rounded-full overflow-hidden border border-slate-800/50 shadow-inner">
        <div
          className={`h-full transition-all duration-1000 ease-out rounded-full ${isHigh ? 'bg-gradient-to-r from-rose-600 to-rose-400 shadow-[0_0_10px_rgba(225,29,72,0.3)]' : 'bg-gradient-to-r from-blue-600 to-blue-400 shadow-[0_0_10px_rgba(37,99,235,0.3)]'}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default MetricBar;
