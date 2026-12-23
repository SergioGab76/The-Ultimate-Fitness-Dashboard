import React, { useMemo, useState } from 'react';
import { WorkoutSession } from '../types';
import { calcE1rm, formatDate, formatNumber } from '../utils';

interface SessionLogViewProps {
  workouts: WorkoutSession[];
  clientName: string;
}

export const SessionLogView: React.FC<SessionLogViewProps> = ({ workouts, clientName }) => {
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: {
      date: string;
      exerciseName: string;
      isBodyweight: boolean;
      setsCount: number;
      setsText: string;
      maxWeight: number;
      maxReps: number;
      avgWeight: number;
      totalVolume: number;
      totalReps: number;
      bestE1rm: number;
    }[] = [];

    // Newest sessions first
    const reversed = [...workouts].reverse();
    reversed.forEach((session) => {
      session.exercises.forEach((ex) => {
        if (q && !ex.name.toLowerCase().includes(q) && !session.date.includes(q)) return;
        const maxWeight = Math.max(...ex.sets.map((s) => s.weight));
        const maxReps = Math.max(...ex.sets.map((s) => s.reps));
        const isBodyweight = maxWeight === 0;
        const totalReps = ex.sets.reduce((acc, s) => acc + s.reps, 0);
        const totalVolume = ex.sets.reduce((acc, s) => acc + s.weight * s.reps, 0);
        const avgWeight = ex.sets.reduce((acc, s) => acc + s.weight, 0) / (ex.sets.length || 1);
        const bestE1rm = Math.max(...ex.sets.map((s) => calcE1rm(s.weight, s.reps)));
        const setsText = ex.sets
          .map((s) => (isBodyweight ? `${s.reps}r` : `${formatNumber(s.weight)}×${s.reps}`))
          .join(' · ');

        list.push({
          date: session.date,
          exerciseName: ex.name,
          isBodyweight,
          setsCount: ex.sets.length,
          setsText,
          maxWeight,
          maxReps,
          avgWeight,
          totalVolume,
          totalReps,
          bestE1rm,
        });
      });
    });

    return list;
  }, [workouts, search]);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Registro de Sesiones — {clientName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            {formatNumber(rows.length)} registros en el rango seleccionado (más recientes primero)
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar ejercicio o fecha..."
          className="w-full sm:w-64 bg-slate-800 border border-slate-700 text-white placeholder:text-slate-400 text-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2.5 px-3 font-medium">Fecha</th>
              <th className="py-2.5 px-3 font-medium">Ejercicio</th>
              <th className="py-2.5 px-3 font-medium">Series</th>
              <th className="py-2.5 px-3 font-medium">Máx</th>
              <th className="py-2.5 px-3 font-medium">Prom/Serie</th>
              <th className="py-2.5 px-3 font-medium">Volumen</th>
              <th className="py-2.5 px-3 font-medium">1RM Est.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {rows.slice(0, 200).map((r, idx) => (
              <tr key={`${r.date}-${r.exerciseName}-${idx}`} className="hover:bg-slate-800/50 transition-colors">
                <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                  {formatDate(r.date, { year: 'numeric', month: 'short', day: 'numeric' })}
                </td>
                <td className="py-2.5 px-3 font-medium text-white">
                  {r.exerciseName}
                  {r.isBodyweight && (
                    <span className="ml-1.5 text-[11px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                      PC
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-slate-300 tabular-nums">{r.setsText}</td>
                <td className="py-2.5 px-3 font-semibold text-white tabular-nums whitespace-nowrap">
                  {r.isBodyweight ? `${r.maxReps} reps` : `${formatNumber(r.maxWeight)} kg`}
                </td>
                <td className="py-2.5 px-3 text-slate-300 tabular-nums whitespace-nowrap">
                  {r.isBodyweight ? '—' : `${formatNumber(r.avgWeight, { maximumFractionDigits: 1 })} kg`}
                </td>
                <td className="py-2.5 px-3 text-slate-300 tabular-nums whitespace-nowrap">
                  {r.isBodyweight ? `${formatNumber(r.totalReps)} reps` : `${formatNumber(r.totalVolume, { maximumFractionDigits: 0 })} kg`}
                </td>
                <td className="py-2.5 px-3 font-medium text-indigo-300 tabular-nums whitespace-nowrap">
                  {r.isBodyweight ? '—' : `${formatNumber(r.bestE1rm, { maximumFractionDigits: 1 })} kg`}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  No se encontraron registros para tu búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > 200 && (
        <p className="text-xs text-slate-400 text-center">
          Mostrando los 200 registros más recientes. Usa el buscador o exporta a CSV para ver todos ({formatNumber(rows.length)}).
        </p>
      )}
    </div>
  );
};
