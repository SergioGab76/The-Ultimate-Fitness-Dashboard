import React from 'react';

interface StatCardProps {
  value: string | React.ReactNode;
  label: string;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ value, label, className }) => (
  <div className={`bg-slate-800/80 border border-slate-700/70 p-3.5 sm:p-4 rounded-lg ${className || ''}`}>
    <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{value}</div>
    <p className="text-xs sm:text-sm text-slate-400 mt-1">{label}</p>
  </div>
);
