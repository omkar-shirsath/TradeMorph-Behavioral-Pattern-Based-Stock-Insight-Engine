import React from 'react';

function BehavioralTags({ biases, size = "md" }) {
  const finalBiases = biases && biases.length > 0 ? biases : ["None (Disciplined execution)"];
  
  const config = {
    sm: { container: "px-2 py-1 rounded-lg text-[8px]", dot: "w-1 h-1" },
    md: { container: "px-3 py-1.5 rounded-xl text-[9px]", dot: "w-1 h-1" }
  };

  const current = config[size] || config.md;

  return (
    <div className="flex flex-wrap gap-1.5 select-none text-left">
      {finalBiases.map((bias, idx) => {
        const isNone = bias.startsWith("None");
        return (
          <span
            key={idx}
            className={`font-black italic border flex items-center gap-1.5 transition-all duration-300 hover:scale-[1.03] ${current.container} ${
              isNone
                ? 'bg-green-500/5 border-green-500/20 text-green-400 shadow-[0_0_10px_rgba(74,222,128,0.05)]'
                : 'bg-red-500/5 border-red-500/20 text-red-400 shadow-[0_0_10px_rgba(239,68,68,0.05)]'
            }`}
          >
            <div className={`rounded-full ${current.dot} ${isNone ? 'bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.5)]' : 'bg-red-400 animate-pulse shadow-[0_0_6px_rgba(239,68,68,0.5)]'}`}></div>
            {bias}
          </span>
        );
      })}
    </div>
  );
}

export default BehavioralTags;
