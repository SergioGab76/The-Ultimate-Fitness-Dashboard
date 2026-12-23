import React from 'react';
import { DetailedExerciseStats } from '../types';
import { formatNumber } from '../utils';
import { StatCard } from './StatCard';

interface ExerciseDetailViewProps {
  exerciseName: string;
  stats: DetailedExerciseStats;
  onClose: () => void;
}

export const ExerciseDetailView: React.FC<ExerciseDetailViewProps> = ({ exerciseName, stats, onClose }) => (
  <div className="bg-slate-900/95 p-4 sm:p-5 rounded-xl border border-indigo-500/40 ring-1 ring-indigo-500/20 animate-fade-in">
    <div className="flex justify-between items-center mb-4 gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <h2 className="text-base sm:text-lg font-bold text-indigo-300">
          {exerciseName} — Rendimiento en el Rango
        </h2>
        {stats.isBodyweight && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
            Peso corporal
          </span>
        )}
      </div>
      <button
        onClick={onClose}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        aria-label="Cerrar detalles"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    {stats.isBodyweight ? (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
        <StatCard
          value={`${formatNumber(stats.totalReps)} reps`}
          label="Repeticiones Totales"
        />
        <StatCard
          value={`${formatNumber(stats.avgRepsPerSet, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} reps`}
          label="Promedio de Reps / Serie"
        />
        <StatCard
          value={`${formatNumber(stats.bestSet.reps)} reps`}
          label="Mejor Serie"
        />
      </div>
    ) : (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-center">
        <StatCard
          value={`${formatNumber(stats.avgWeightPerSet, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`}
          label="Peso Promedio / Serie"
        />
        <StatCard
          value={`${formatNumber(stats.avgVolumePerSet, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`}
          label="Volumen Promedio / Serie"
        />
        <StatCard
          value={`${formatNumber(stats.totalWeightLifted, { maximumFractionDigits: 0 })} kg`}
          label="Volumen Total Levantado"
        />
        <StatCard
          value={
            <div>
              <span>
                {formatNumber(stats.bestSet.weight)} kg × {formatNumber(stats.bestSet.reps)}
              </span>
              {stats.bestE1rm > 0 && (
                <div className="text-xs font-medium text-indigo-300 mt-0.5">
                  1RM est: {formatNumber(stats.bestE1rm, { maximumFractionDigits: 1 })} kg
                </div>
              )}
            </div>
          }
          label="Serie Más Pesada"
        />
      </div>
    )}
  </div>
);
