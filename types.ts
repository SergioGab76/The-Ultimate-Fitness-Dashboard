import { Chart as ChartJS } from 'chart.js';

// --- AUTHENTICATION ---
export type AuthState = 'verifying' | 'authenticated' | 'admin' | 'denied' | 'prompting_for_token';

// --- NAVIGATION & CHART MODES ---
export type DashboardTab = 'overview' | 'sessions';
export type ChartMetricMode = 'maxWeight' | 'e1rm' | 'volume' | 'normalized';

// --- API RESPONSE TYPES ---
export interface ClientsApiResponse {
  clients?: string[];
  error?: string;
}

export interface WorkoutsApiResponse {
  clientName?: string;
  workouts?: WorkoutSession[];
  error?: string;
}

// --- DATA STRUCTURES ---
export interface WorkoutSet {
  reps: number;
  weight: number;
}

export interface Exercise {
  name: string;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  date: string; // YYYY-MM-DD
  exercises: Exercise[];
}

// --- PROCESSED DATA ---
export interface DataPoint {
  date: string;
  maxWeight: number;
  maxReps: number;
  totalReps: number;
  totalVolume: number;
  e1rm: number;
}

export interface ProcessedExerciseStats {
  name: string;
  isBodyweight: boolean;
  unit: 'kg' | 'reps';
  maxWeight: number;
  firstWeight: number;
  lastWeight: number;
  startValue: number;
  endValue: number;
  progressDisplay: string;
  progressIsPositive: boolean;
  progressPercentage: number;
  totalReps: number;
  totalVolume: number;
  bestE1rm: number;
  sessionCount: number;
  dataPoints: DataPoint[];
  dateRange: string;
}

export interface DetailedExerciseStats {
  isBodyweight: boolean;
  totalWeightLifted: number;
  avgWeightPerSet: number;
  avgVolumePerSet: number;
  totalReps: number;
  avgRepsPerSet: number;
  bestSet: WorkoutSet;
  bestE1rm: number;
}

// --- UI-RELATED TYPES ---
export interface ChartPopoverData {
  exerciseName: string;
  date: string;
  sets: WorkoutSet[];
  isBodyweight?: boolean;
}

export interface HoveredPoint {
  datasetIndex: number;
  index: number;
}

export interface SummaryTotals {
  totalSessions: number;
  totalSets: number;
  totalReps: number;
  totalVolume: number;
}

export interface HistoricalSummaryStats {
  range: SummaryTotals;
  allTime: SummaryTotals;
  isFiltered: boolean;
  rangeLabel: string;
}

export interface PerformanceChartRef {
  outerDiv: HTMLDivElement | null;
  getChartInstance: () => ChartJS<'line'> | null;
  focus: () => void;
}
