import React from 'react';
import { ChartPopoverData } from '../types';
import { calcE1rm, formatDate, formatNumber } from '../utils';

interface ChartPopoverProps {
  data: ChartPopoverData;
  style: React.CSSProperties;
  onClose: () => void;
}

export const ChartPopover = React.forwardRef<HTMLDivElement, ChartPopoverProps>(({ data, style, onClose }, ref) => {
  const isBodyweight = data.isBodyweight ?? data.sets.every((s) => s.weight === 0);
  const totalVolume = data.sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
  const totalReps = data.sets.reduce((sum, s) => sum + s.reps, 0);
  const bestE1rm = Math.max(...data.sets.map((s) => calcE1rm(s.weight, s.reps)));

  return (
    <div
      ref={ref}
      style={style}
      className="fixed z-50 bg-slate-900 border border-indigo-500/50 ring-1 ring-indigo-500/30 rounded-xl shadow-2xl p-4 w-64 sm:w-72 animate-fade-in-popover"
      role="dialog"
      aria-modal="true"
      aria-labelledby="popover-title"
    >
      <button
        onClick={onClose}
        className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        aria-label="Cerrar detalles"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <div className="pr-6">
        <h3 id="popover-title" className="font-bold text-indigo-300 text-sm leading-snug">
          {data.exerciseName}
        </h3>
        <p className="text-xs text-slate-400 mt-0.5 mb-3">
          {formatDate(data.date, { year: 'numeric', month: 'short', day: 'numeric' })}
        </p>
      </div>

      <ul className="space-y-1.5 text-xs">
        {data.sets.map((set, i) => (
          <li
            key={`${data.date}-${data.exerciseName}-set-${i}`}
            className="flex justify-between items-center bg-slate-800/80 px-2.5 py-1.5 rounded-md gap-2"
          >
            <span className="text-slate-400 whitespace-nowrap">Serie {i + 1}</span>
            <span className="font-semibold text-white whitespace-nowrap tabular-nums">
              {isBodyweight
                ? `${set.reps} reps (peso corporal)`
                : `${formatNumber(set.weight)} kg × ${set.reps} reps`}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 pt-2.5 border-t border-slate-800 grid grid-cols-2 gap-2 text-xs">
        <div className="bg-slate-800/60 rounded-md px-2 py-1.5">
          <div className="text-slate-400">{isBodyweight ? 'Reps Totales' : 'Volumen'}</div>
          <div className="font-semibold text-white tabular-nums mt-0.5">
            {isBodyweight ? `${formatNumber(totalReps)} reps` : `${formatNumber(totalVolume, { maximumFractionDigits: 0 })} kg`}
          </div>
        </div>
        <div className="bg-slate-800/60 rounded-md px-2 py-1.5">
          <div className="text-slate-400">{isBodyweight ? 'Series' : '1RM Est.'}</div>
          <div className="font-semibold text-indigo-300 tabular-nums mt-0.5">
            {isBodyweight ? `${data.sets.length}` : `${formatNumber(bestE1rm, { maximumFractionDigits: 1 })} kg`}
          </div>
        </div>
      </div>
    </div>
  );
});

ChartPopover.displayName = 'ChartPopover';
