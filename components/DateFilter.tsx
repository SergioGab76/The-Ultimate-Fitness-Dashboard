import React, { useMemo } from 'react';
import { DashboardTab } from '../types';

interface DateFilterProps {
  filter: string;
  setFilter: (filter: string) => void;
  customRange: { start: string; end: string };
  setCustomRange: (range: { start: string; end: string }) => void;
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  sessionCount: number;
}

export const DateFilter: React.FC<DateFilterProps> = ({
  filter,
  setFilter,
  customRange,
  setCustomRange,
  activeTab,
  onTabChange,
  sessionCount,
}) => {
  const filters = [
    { id: 'last-10', label: 'Últimas 10 Sesiones' },
    { id: 'all-time', label: 'Historial completo' },
    { id: 'custom', label: 'Fechas específicas' },
  ];

  const isRangeInvalid = useMemo(() => {
    if (customRange.start && customRange.end) {
      return new Date(customRange.start) > new Date(customRange.end);
    }
    return false;
  }, [customRange]);

  return (
    <div className="bg-slate-900/90 border border-slate-800 p-3 sm:p-4 rounded-xl space-y-3">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* View Tabs */}
        <div className="inline-flex items-center bg-slate-950/80 border border-slate-800 rounded-lg p-1 self-start">
          <button
            onClick={() => onTabChange('overview')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Resumen y Gráficos
          </button>
          <button
            onClick={() => onTabChange('sessions')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'sessions'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Registro de Sesiones</span>
            {sessionCount > 0 && (
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeTab === 'sessions' ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                {sessionCount}
              </span>
            )}
          </button>
        </div>

        {/* Timeframe Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {filters.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                filter === id
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
              aria-pressed={filter === id}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filter === 'custom' && (
        <div className="pt-3 border-t border-slate-800 animate-fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              <span>Desde</span>
              <input
                type="date"
                aria-label="Fecha de inicio"
                value={customRange.start}
                onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
                className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              <span>Hasta</span>
              <input
                type="date"
                aria-label="Fecha de término"
                value={customRange.end}
                onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
                className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </label>
          </div>
          {isRangeInvalid && (
            <p className="mt-2 text-xs text-red-400" role="alert">
              La fecha de inicio no puede ser posterior a la fecha de término.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
