import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ProcessedExerciseStats,
  DetailedExerciseStats,
  ChartPopoverData,
  WorkoutSession,
  PerformanceChartRef,
  AuthState,
  DashboardTab,
  ChartMetricMode,
  HistoricalSummaryStats,
  SummaryTotals,
} from './types';
import {
  parseDate,
  formatNumber,
  formatDate,
  formatDateRange,
  calcE1rm,
  exportWorkoutsToCsv,
} from './utils';
import { useClients } from './hooks/useClients';
import { useWorkouts, prefetchWorkouts } from './hooks/useWorkouts';
import { usePopoverPosition } from './hooks/usePopoverPosition';

import { Header } from './components/Header';
import { DateFilter } from './components/DateFilter';
import { Scorecard } from './components/Scorecard';
import { ExerciseDetailView } from './components/ExerciseDetailView';
import { ChartPopover } from './components/ChartPopover';
import { HistoricalSummary } from './components/HistoricalSummary';
import { PerformanceChart } from './components/PerformanceChart';
import { SessionLogView } from './components/SessionLogView';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { DisambiguationPopover, DisambiguationChoice } from './components/DisambiguationPopover';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GOOGLE_SHEET_API_URL } from './config';
import { AdminTokenPrompt } from './components/AdminTokenPrompt';

const SESSION_TOKEN_KEY = 'scv_admin_token_v2';

const AuthScreen = ({ title, message, icon }: { title: string; message: string; icon: React.ReactNode }) => (
  <div className="flex flex-col items-center justify-center min-h-[100dvh] gap-4 p-4 text-center bg-slate-950" aria-live="polite">
    <div className="text-indigo-400">{icon}</div>
    <h1 className="text-2xl font-bold text-white">{title}</h1>
    <p className="text-slate-400 max-w-md">{message}</p>
  </div>
);

function computeSummaryTotals(list: WorkoutSession[]): SummaryTotals {
  return list.reduce(
    (acc, session) => {
      session.exercises.forEach((exercise) => {
        acc.totalSets += exercise.sets.length;
        exercise.sets.forEach((set) => {
          acc.totalReps += set.reps;
          acc.totalVolume += set.reps * set.weight;
        });
      });
      return acc;
    },
    { totalSessions: list.length, totalSets: 0, totalReps: 0, totalVolume: 0 }
  );
}

const App = () => {
  const [authState, setAuthState] = useState<AuthState>('verifying');
  const [authError, setAuthError] = useState<string | null>(null);
  const [selectedClient, setSelectedClient] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);

  const validateToken = useCallback((tokenToValidate: string, fromUrl = false) => {
    if (!tokenToValidate) {
      setAuthState(fromUrl ? 'denied' : 'prompting_for_token');
      return;
    }
    setAuthState('verifying');
    setAuthError(null);
    setAuthToken(tokenToValidate);

    fetch(`${GOOGLE_SHEET_API_URL}?action=validateToken&token=${encodeURIComponent(tokenToValidate)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`El servidor respondió con un error: ${res.status}`);
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new TypeError('La respuesta del servidor no es un JSON válido. Revisa el script.');
        }
        return res.json();
      })
      .then((data) => {
        if (data.clientName === 'ADMIN') {
          try {
            sessionStorage.setItem(SESSION_TOKEN_KEY, tokenToValidate);
          } catch {
            // ignore
          }
          setAuthState('admin');
        } else if (data.clientName) {
          setSelectedClient(data.clientName);
          setAuthState('authenticated');
        } else {
          try {
            sessionStorage.removeItem(SESSION_TOKEN_KEY);
          } catch {
            // ignore
          }
          if (fromUrl) {
            setAuthState('denied');
          } else {
            setAuthError('Token inválido. Verifica tus credenciales e inténtalo nuevamente.');
            setAuthState('prompting_for_token');
          }
        }
      })
      .catch(() => {
        if (fromUrl) {
          setAuthState('denied');
        } else {
          setAuthError('Error de conexión al verificar el token.');
          setAuthState('prompting_for_token');
        }
      });
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get('token');
    if (urlToken) {
      validateToken(urlToken, true);
      return;
    }

    let savedToken: string | null = null;
    try {
      savedToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }

    if (savedToken) {
      validateToken(savedToken, false);
    } else {
      setAuthState('prompting_for_token');
    }
  }, [validateToken]);

  const handleLogout = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
    setAuthToken(null);
    setSelectedClient('');
    setAuthState('prompting_for_token');
  }, []);

  const { clients, isLoading: clientsLoading, error: clientsError, retry: retryClients } = useClients(
    authState === 'admin'
  );

  useEffect(() => {
    if (authState === 'admin' && clients.length > 0 && !selectedClient) {
      setSelectedClient(clients[0]);
    }
  }, [clients, selectedClient, authState]);

  const {
    workouts,
    isLoading: workoutsLoading,
    isFromCache,
    error: workoutsError,
    retry: retryWorkouts,
  } = useWorkouts(selectedClient);

  // Background prefetch the next athlete in the list once current athlete is ready
  useEffect(() => {
    if (authState !== 'admin' || workoutsLoading || !selectedClient || clients.length < 2) return;
    const idx = clients.indexOf(selectedClient);
    if (idx >= 0) {
      const nextClient = clients[(idx + 1) % clients.length];
      prefetchWorkouts(nextClient);
    }
  }, [authState, workoutsLoading, selectedClient, clients]);

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [metricMode, setMetricMode] = useState<ChartMetricMode>('maxWeight');
  const [filter, setFilter] = useState('all-time');
  const [customRange, setCustomRange] = useState({ start: '', end: '' });
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [chartPopoverData, setChartPopoverData] = useState<ChartPopoverData | null>(null);
  const [disambiguationChoices, setDisambiguationChoices] = useState<{
    choices: DisambiguationChoice[];
    position: { x: number; y: number };
  } | null>(null);

  const popoverRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<PerformanceChartRef>(null);
  const popoverStyle = usePopoverPosition(chartPopoverData, popoverRef, chartRef);

  useEffect(() => {
    setSelectedExercise(null);
    setChartPopoverData(null);
    setDisambiguationChoices(null);
  }, [selectedClient]);

  const handleFilterChange = useCallback((newFilter: string) => {
    setIsRecalculating(true);
    setFilter(newFilter);
  }, []);

  const handleCustomRangeChange = useCallback((newRange: { start: string; end: string }) => {
    setIsRecalculating(true);
    setCustomRange(newRange);
  }, []);

  const workoutsByDate = useMemo(() => {
    const map = new Map<string, WorkoutSession>();
    workouts.forEach((workout) => {
      map.set(workout.date, workout);
    });
    return map;
  }, [workouts]);

  const filteredWorkouts = useMemo(() => {
    if (filter === 'all-time') return workouts;
    if (filter.startsWith('last-')) {
      const count = parseInt(filter.split('-')[1], 10);
      return workouts.slice(-count);
    }
    if (filter === 'custom' && customRange.start && customRange.end) {
      const start = parseDate(customRange.start);
      const end = parseDate(customRange.end);
      if (start && end && start <= end) {
        return workouts.filter((w) => {
          const d = parseDate(w.date);
          return d && d >= start && d <= end;
        });
      }
    }
    return workouts;
  }, [workouts, filter, customRange]);

  const chartDateRange = useMemo(() => {
    if (filteredWorkouts.length < 2) return '';
    return formatDateRange(filteredWorkouts[0].date, filteredWorkouts[filteredWorkouts.length - 1].date);
  }, [filteredWorkouts]);

  const processedStats = useMemo<ProcessedExerciseStats[]>(() => {
    const exerciseMap = new Map<
      string,
      {
        dataPoints: ProcessedExerciseStats['dataPoints'];
        totalReps: number;
        totalVolume: number;
        bestE1rm: number;
      }
    >();

    filteredWorkouts.forEach((session) => {
      session.exercises.forEach((exercise) => {
        if (!exerciseMap.has(exercise.name)) {
          exerciseMap.set(exercise.name, { dataPoints: [], totalReps: 0, totalVolume: 0, bestE1rm: 0 });
        }
        const current = exerciseMap.get(exercise.name)!;
        const maxWeight = Math.max(...exercise.sets.map((s) => s.weight));
        const maxReps = Math.max(...exercise.sets.map((s) => s.reps));
        const sessionReps = exercise.sets.reduce((sum, set) => sum + set.reps, 0);
        const sessionVolume = exercise.sets.reduce((sum, set) => sum + set.reps * set.weight, 0);
        const sessionE1rm = Math.max(...exercise.sets.map((s) => calcE1rm(s.weight, s.reps)));

        current.dataPoints.push({
          date: session.date,
          maxWeight,
          maxReps,
          totalReps: sessionReps,
          totalVolume: sessionVolume,
          e1rm: sessionE1rm,
        });
        current.totalReps += sessionReps;
        current.totalVolume += sessionVolume;
        if (sessionE1rm > current.bestE1rm) current.bestE1rm = sessionE1rm;
      });
    });

    return Array.from(exerciseMap.entries())
      .map(([name, data]) => {
        const weights = data.dataPoints.map((dp) => dp.maxWeight);
        const repsList = data.dataPoints.map((dp) => dp.maxReps);
        const maxWeightOverall = Math.max(...weights);
        const isBodyweight = maxWeightOverall === 0;
        const unit: 'kg' | 'reps' = isBodyweight ? 'reps' : 'kg';

        const firstWeight = weights[0] || 0;
        const lastWeight = weights[weights.length - 1] || 0;
        const startValue = isBodyweight ? repsList[0] || 0 : firstWeight;
        const endValue = isBodyweight ? repsList[repsList.length - 1] || 0 : lastWeight;

        const gain = endValue - startValue;
        let progressDisplay: string;
        let progressIsPositive: boolean;
        let progressPercentage: number;

        if (!isBodyweight && startValue < 2) {
          progressDisplay = `${gain >= 0 ? '+' : ''}${formatNumber(gain, { maximumFractionDigits: 1 })} kg`;
          progressIsPositive = gain >= 0;
          progressPercentage = startValue > 0 ? (gain / startValue) * 100 : gain > 0 ? gain * 100 : 0;
        } else if (startValue > 0) {
          const percentage = (gain / startValue) * 100;
          progressDisplay = `${percentage >= 0 ? '+' : ''}${formatNumber(percentage, { maximumFractionDigits: 1 })}%`;
          progressIsPositive = percentage >= 0;
          progressPercentage = percentage;
        } else {
          progressDisplay = `${gain >= 0 ? '+' : ''}${formatNumber(gain)} ${unit}`;
          progressIsPositive = gain >= 0;
          progressPercentage = 0;
        }

        const dateRange =
          data.dataPoints.length > 1
            ? formatDateRange(data.dataPoints[0].date, data.dataPoints[data.dataPoints.length - 1].date)
            : data.dataPoints.length === 1
            ? formatDate(data.dataPoints[0].date, { year: 'numeric', month: 'short', day: 'numeric' })
            : '';

        return {
          name,
          isBodyweight,
          unit,
          maxWeight: maxWeightOverall,
          firstWeight,
          lastWeight,
          startValue,
          endValue,
          progressDisplay,
          progressIsPositive,
          progressPercentage,
          totalReps: data.totalReps,
          totalVolume: data.totalVolume,
          bestE1rm: data.bestE1rm,
          sessionCount: data.dataPoints.length,
          dataPoints: data.dataPoints,
          dateRange,
        };
      })
      .sort((a, b) => {
        if (b.progressPercentage !== a.progressPercentage) {
          return b.progressPercentage - a.progressPercentage;
        }
        return b.sessionCount - a.sessionCount;
      });
  }, [filteredWorkouts]);

  useEffect(() => {
    if (isRecalculating) {
      setIsRecalculating(false);
      setStatusMessage(`Dashboard actualizado. Mostrando ${filteredWorkouts.length} sesiones.`);
    }
  }, [processedStats, isRecalculating, filteredWorkouts.length]);

  const chartStats = useMemo(() => {
    if (selectedExercise) {
      const specificStat = processedStats.find((s) => s.name === selectedExercise);
      return specificStat ? [specificStat] : [];
    }
    return processedStats.slice(0, 4);
  }, [processedStats, selectedExercise]);

  const top4Scorecards = useMemo(() => processedStats.slice(0, 4), [processedStats]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        chartPopoverData &&
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        chartRef.current?.outerDiv &&
        !chartRef.current.outerDiv.contains(event.target as Node)
      ) {
        setChartPopoverData(null);
        chartRef.current?.focus();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setChartPopoverData(null);
        setDisambiguationChoices(null);
        chartRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [chartPopoverData]);

  // Fixed math: separates true Avg Weight per Set from Avg Volume per Set
  const detailedStatsForSelected = useMemo<DetailedExerciseStats | null>(() => {
    if (!selectedExercise) return null;
    let totalWeightLifted = 0;
    let sumWeights = 0;
    let totalReps = 0;
    let totalSets = 0;
    let bestSet = { reps: 0, weight: 0 };
    let bestE1rm = 0;

    filteredWorkouts.forEach((session) => {
      session.exercises.forEach((exercise) => {
        if (exercise.name === selectedExercise) {
          exercise.sets.forEach((set) => {
            totalWeightLifted += set.reps * set.weight;
            sumWeights += set.weight;
            totalReps += set.reps;
            totalSets++;
            const e1rm = calcE1rm(set.weight, set.reps);
            if (e1rm > bestE1rm) bestE1rm = e1rm;
            if (
              set.weight > bestSet.weight ||
              (set.weight === bestSet.weight && set.reps > bestSet.reps)
            ) {
              bestSet = set;
            }
          });
        }
      });
    });

    const isBodyweight = bestSet.weight === 0;
    return {
      isBodyweight,
      totalWeightLifted,
      avgWeightPerSet: totalSets > 0 ? sumWeights / totalSets : 0,
      avgVolumePerSet: totalSets > 0 ? totalWeightLifted / totalSets : 0,
      totalReps,
      avgRepsPerSet: totalSets > 0 ? totalReps / totalSets : 0,
      bestSet,
      bestE1rm,
    };
  }, [selectedExercise, filteredWorkouts]);

  const historicalSummaryStats = useMemo<HistoricalSummaryStats>(() => {
    const allTime = computeSummaryTotals(workouts);
    const range = filter === 'all-time' ? allTime : computeSummaryTotals(filteredWorkouts);
    const rangeLabel =
      filter === 'last-10'
        ? 'Últimas 10 Sesiones'
        : filter === 'custom'
        ? chartDateRange || 'Fechas específicas'
        : 'Historial completo';

    return {
      range,
      allTime,
      isFiltered: filter !== 'all-time' && filteredWorkouts.length !== workouts.length,
      rangeLabel,
    };
  }, [workouts, filteredWorkouts, filter, chartDateRange]);

  const handleChartClick = useCallback(
    (data: ChartPopoverData | null) => {
      setDisambiguationChoices(null);
      if (
        data &&
        chartPopoverData &&
        data.date === chartPopoverData.date &&
        data.exerciseName === chartPopoverData.exerciseName
      ) {
        setChartPopoverData(null);
        chartRef.current?.focus();
      } else {
        setChartPopoverData(data);
      }
    },
    [chartPopoverData]
  );

  const handleMultiplePointsClick = useCallback(
    (choices: DisambiguationChoice[], position: { x: number; y: number }) => {
      setChartPopoverData(null);
      setDisambiguationChoices({ choices, position });
    },
    []
  );

  const handleExportCsv = useCallback(() => {
    if (!selectedClient || filteredWorkouts.length === 0) return;
    exportWorkoutsToCsv(selectedClient, filteredWorkouts);
  }, [selectedClient, filteredWorkouts]);

  if (authState === 'verifying') {
    return (
      <AuthScreen
        title="Verificando Acceso..."
        message="Por favor, espera mientras verificamos tus credenciales."
        icon={
          <svg className="h-12 w-12 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        }
      />
    );
  }

  if (authState === 'prompting_for_token') {
    return <AdminTokenPrompt onTokenSubmit={(t) => validateToken(t, false)} errorMessage={authError} />;
  }

  if (authState === 'denied') {
    return (
      <AuthScreen
        title="Acceso Denegado"
        message="El enlace proporcionado no es válido o ha expirado. Por favor, contacta a soporte."
        icon={
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      />
    );
  }

  if (clientsLoading && authState === 'admin') {
    return <LoadingSkeleton />;
  }

  const error = clientsError || workoutsError;
  const retry = clientsError ? retryClients : retryWorkouts;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[100dvh] gap-4 p-4 text-center" aria-live="polite">
        <div className="text-lg text-red-400">{error}</div>
        <button
          onClick={retry}
          className="px-4 py-2 font-medium rounded-lg transition-colors bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-5">
      <Header
        clientName={selectedClient}
        clientList={clients}
        selectedClient={selectedClient}
        onClientChange={setSelectedClient}
        authState={authState}
        authToken={authToken}
        isFromCache={isFromCache}
        isRefreshing={workoutsLoading}
        onRefresh={retryWorkouts}
        onExportCsv={handleExportCsv}
        canExport={filteredWorkouts.length > 0 && !workoutsLoading}
        onLogout={handleLogout}
      />

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </div>

      <DateFilter
        filter={filter}
        setFilter={handleFilterChange}
        customRange={customRange}
        setCustomRange={handleCustomRangeChange}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        sessionCount={filteredWorkouts.length}
      />

      {workoutsLoading && (
        <div className="flex items-center justify-center gap-2.5 py-6 text-slate-300 bg-slate-900/70 border border-slate-800 rounded-xl" aria-live="polite">
          <svg className="h-5 w-5 animate-spin text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-sm">Cargando entrenamientos de {selectedClient}...</span>
        </div>
      )}

      {workouts.length > 0 && !workoutsLoading && activeTab === 'overview' && (
        <>
          <HistoricalSummary stats={historicalSummaryStats} />

          {/* Uniform 4-column KPI grid (fixes broken col-span-2 grid gap) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {top4Scorecards.map((stat) => (
              <Scorecard
                key={stat.name}
                name={stat.name}
                progressDisplay={stat.progressDisplay}
                progressIsPositive={stat.progressIsPositive}
                weightChange={`${formatNumber(stat.startValue)} ${stat.unit} → ${formatNumber(stat.endValue)} ${stat.unit}`}
                totalReps={stat.totalReps}
                isSelected={selectedExercise === stat.name}
                isBodyweight={stat.isBodyweight}
                onClick={() => setSelectedExercise((prev) => (prev === stat.name ? null : stat.name))}
                dateRange={stat.dateRange}
                sessionCount={stat.sessionCount}
              />
            ))}
          </div>

          <PerformanceChart
            ref={chartRef}
            statsToDisplay={chartStats}
            selectedExercise={selectedExercise || 'all'}
            setSelectedExercise={(name) => setSelectedExercise(name === 'all' ? null : name)}
            uniqueExercises={processedStats.map((s) => s.name)}
            workoutsByDate={workoutsByDate}
            onPointClick={handleChartClick}
            onMultiplePointsClick={handleMultiplePointsClick}
            isRecalculating={isRecalculating}
            dateRange={chartDateRange}
            sessionCount={filteredWorkouts.length}
            metricMode={metricMode}
            onMetricModeChange={setMetricMode}
          />

          {selectedExercise && detailedStatsForSelected && (
            <ExerciseDetailView
              exerciseName={selectedExercise}
              stats={detailedStatsForSelected}
              onClose={() => setSelectedExercise(null)}
            />
          )}

          {disambiguationChoices && (
            <DisambiguationPopover
              choices={disambiguationChoices.choices}
              position={disambiguationChoices.position}
              onSelect={(choice) => {
                handleChartClick(choice.popoverData);
              }}
              onClose={() => {
                setDisambiguationChoices(null);
                chartRef.current?.focus();
              }}
            />
          )}

          {chartPopoverData && !disambiguationChoices && (
            <ChartPopover
              ref={popoverRef}
              data={chartPopoverData}
              style={popoverStyle}
              onClose={() => {
                setChartPopoverData(null);
                chartRef.current?.focus();
              }}
            />
          )}
        </>
      )}

      {workouts.length > 0 && !workoutsLoading && activeTab === 'sessions' && (
        <SessionLogView workouts={filteredWorkouts} clientName={selectedClient} />
      )}
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
