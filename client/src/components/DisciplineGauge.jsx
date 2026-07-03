import React from 'react';

function DisciplineGauge({ score, size = "md" }) {
  const finalScore = score !== undefined ? score : 100;
  
  // Sizing matrix
  const config = {
    sm: { svgSize: "w-16 h-16", r: 26, stroke: 5, center: 32, textSize: "text-sm" },
    md: { svgSize: "w-20 h-20", r: 32, stroke: 6, center: 40, textSize: "text-xl" },
    lg: { svgSize: "w-28 h-28", r: 46, stroke: 8, center: 56, textSize: "text-3xl" }
  };

  const current = config[size] || config.md;
  const circumference = 2 * Math.PI * current.r;
  const strokeDashoffset = circumference - (finalScore / 100) * circumference;

  const colorClass = finalScore >= 80 ? 'text-green-400 drop-shadow-[0_0_8px_rgba(74,222,128,0.4)]' :
                     finalScore >= 50 ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]' :
                     'text-red-400 drop-shadow-[0_0_8px_rgba(248,113,113,0.4)]';

  return (
    <div className="relative flex items-center justify-center flex-shrink-0 select-none">
      <svg className={`${current.svgSize} transform -rotate-90`}>
        <circle
          cx={current.center} cy={current.center} r={current.r}
          className="text-slate-800"
          strokeWidth={current.stroke}
          stroke="currentColor"
          fill="transparent"
        />
        <circle
          cx={current.center} cy={current.center} r={current.r}
          className={`transition-all duration-1000 ease-out ${colorClass}`}
          strokeWidth={current.stroke}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className={`${current.textSize} font-black font-mono tracking-tighter text-white`}>{finalScore}%</span>
        <span className="text-[6px] text-slate-500 font-black uppercase tracking-wider leading-none">Discipline</span>
      </div>
    </div>
  );
}

export default DisciplineGauge;
