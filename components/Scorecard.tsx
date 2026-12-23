import React from 'react';
import { formatNumber } from '../utils';

interface ScorecardProps {
  name: string;
  progressDisplay: string;
  progressIsPositive: boolean;
  weightChange: string;
  totalReps: number;
  isSelected: boolean;
  isBodyweight?: boolean;
  onClick: () => void;
  dateRange?: string;
  sessionCount?: number;
}

export const Scorecard: React.FC<ScorecardProps> = ({
  name,
  progressDisplay,
  progressIsPositive,
  weightChange,
  totalReps,
  isSelected,
  isBodyweight,
  onClick,
  dateRange,
  sessionCount,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`text-left w-full flex flex-col justify-between bg-slate-900/90 p-4 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
      isSelected
        ? 'border-indigo-400 ring-2 ring-indigo-500/40 bg-slate-800/90'
        : 'border-slate-800 hover:border-indigo-500/60'
    }`}
    aria-pressed={isSelected}
  >
    <div>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm sm:text-base font-bold text-white leading-snug">{name}</h3>
        {isBodyweight && (
          <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
            Peso corporal
          </span>
        )}
      </div>
      {dateRange && (
        <p className="text-xs text-slate-400 mt-0.5">{dateRange}</p>
      )}
    </div>

    <div className="mt-3">
      <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
        <p className={`text-2xl font-bold tabular-nums ${progressIsPositive ? 'text-emerald-400' : 'text-red-400'}`}>
          {progressDisplay}
        </p>
        <p className="text-xs sm:text-sm text-slate-400 tabular-nums">{weightChange}</p>
      </div>
      <p className="mt-2 pt-2 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
        <span>
          <span className="font-semibold text-slate-200 tabular-nums">{formatNumber(totalReps)}</span> reps
        </span>
        {sessionCount !== undefined && (
          <span>
            <span className="font-semibold text-slate-200 tabular-nums">{sessionCount}</span>{' '}
            {sessionCount === 1 ? 'sesión' : 'sesiones'}
          </span>
        )}
      </p>
    </div>
  </button>
);
