import { WorkoutSession } from './types';

const LOCALE = 'es-CL';

// Simple debounce function to limit the rate at which a function gets called.
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null;
  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const parseDate = (dateStr: string): Date | null => {
  if (!dateStr || !DATE_REGEX.test(dateStr)) {
    return null;
  }
  return new Date(`${dateStr}T00:00:00Z`);
};

export const formatDate = (dateStr: string, options?: Intl.DateTimeFormatOptions): string => {
  const date = parseDate(dateStr);
  if (!date) return 'Fecha inválida';
  const defaultOptions: Intl.DateTimeFormatOptions = { timeZone: 'UTC', month: 'short', day: 'numeric' };
  return date.toLocaleDateString(LOCALE, { ...defaultOptions, ...options });
};

export const formatDateRange = (startDateStr: string, endDateStr: string): string => {
  const startDate = parseDate(startDateStr);
  const endDate = parseDate(endDateStr);

  if (!startDate || !endDate) return '';

  if (startDateStr === endDateStr) {
    return formatDate(startDateStr, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  const startYear = startDate.getUTCFullYear();
  const endYear = endDate.getUTCFullYear();

  if (startYear === endYear) {
    const formattedStart = formatDate(startDateStr, { month: 'short', day: 'numeric' });
    const formattedEnd = formatDate(endDateStr, { year: 'numeric', month: 'short', day: 'numeric' });
    return `${formattedStart} – ${formattedEnd}`;
  } else {
    const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };
    const formattedStart = formatDate(startDateStr, options);
    const formattedEnd = formatDate(endDateStr, options);
    return `${formattedStart} – ${formattedEnd}`;
  }
};

export const formatNumber = (num: number, options?: Intl.NumberFormatOptions): string => {
  return new Intl.NumberFormat(LOCALE, options).format(num);
};

// Estimated 1RM using Epley formula (returns 0 for bodyweight 0kg sets)
export const calcE1rm = (weight: number, reps: number): number => {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
};

// Curated high-contrast dark-theme palette
const CURATED_PALETTE = [
  '#818cf8', // indigo-400
  '#34d399', // emerald-400
  '#fbbf24', // amber-400
  '#f472b6', // pink-400
  '#38bdf8', // sky-400
  '#a78bfa', // violet-400
];

export const generateChartColors = (numColors: number): string[] => {
  const colors: string[] = [];
  for (let i = 0; i < numColors; i++) {
    if (i < CURATED_PALETTE.length) {
      colors.push(CURATED_PALETTE[i]);
    } else {
      const hue = ((360 / numColors) * i + 240) % 360;
      colors.push(`hsl(${hue}, 75%, 65%)`);
    }
  }
  return colors;
};

export const exportWorkoutsToCsv = (clientName: string, workouts: WorkoutSession[]) => {
  const rows: string[] = ['Fecha,Deportista,Ejercicio,Serie,Peso_kg,Reps,Volumen_kg,1RM_Est_kg'];
  workouts.forEach((session) => {
    session.exercises.forEach((ex) => {
      ex.sets.forEach((set, idx) => {
        const vol = set.weight * set.reps;
        const e1rm = calcE1rm(set.weight, set.reps);
        const safeName = ex.name.replace(/"/g, '""');
        rows.push(
          `${session.date},"${clientName}","${safeName}",${idx + 1},${set.weight},${set.reps},${vol.toFixed(1)},${e1rm.toFixed(1)}`
        );
      });
    });
  });

  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = clientName.toLowerCase().replace(/\s+/g, '_');
  link.download = `scv_${slug}_entrenamientos.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
