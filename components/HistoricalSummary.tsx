import React from 'react';
import { HistoricalSummaryStats } from '../types';
import { formatNumber } from '../utils';
import { StatCard } from './StatCard';

interface HistoricalSummaryProps {
  stats: HistoricalSummaryStats;
}

export const HistoricalSummary: React.FC<HistoricalSummaryProps> = ({ stats }) => {
  const { range, allTime, isFiltered, rangeLabel } = stats;

  return (
    <div className="bg-slate-900/90 border border-slate-800 p-4 sm:p-5 rounded-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
        <h2 className="text-base sm:text-lg font-bold text-white">
          {isFiltered ? `Resumen del Rango (${rangeLabel})` : 'Resumen Global Histórico'}
        </h2>
        {isFiltered && (
          <span className="text-xs text-slate-400">
            Histórico total: {formatNumber(allTime.totalSessions)} sesiones • {formatNumber(allTime.totalSets)} series
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-center">
        <StatCard
          value={formatNumber(range.totalSessions)}
          label={isFiltered ? `Sesiones (de ${formatNumber(allTime.totalSessions)})` : 'Sesiones Totales'}
        />
        <StatCard
          value={formatNumber(range.totalSets)}
          label={isFiltered ? `Series (de ${formatNumber(allTime.totalSets)})` : 'Series Totales'}
        />
        <StatCard
          value={formatNumber(range.totalReps)}
          label={isFiltered ? `Reps (de ${formatNumber(allTime.totalReps)})` : 'Repeticiones Totales'}
        />
        <StatCard
          value={`${formatNumber(range.totalVolume, { maximumFractionDigits: 0 })} kg`}
          label="Volumen Total Movido"
        />
      </div>
    </div>
  );
};
