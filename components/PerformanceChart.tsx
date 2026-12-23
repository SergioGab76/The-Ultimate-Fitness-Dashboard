import React, { useMemo, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ChartData,
  ChartOptions,
  ChartEvent,
  ActiveElement,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
  ProcessedExerciseStats,
  WorkoutSession,
  ChartPopoverData,
  DataPoint,
  HoveredPoint,
  PerformanceChartRef,
  ChartMetricMode,
} from '../types';
import { formatDate, formatNumber, generateChartColors } from '../utils';
import { DisambiguationChoice } from './DisambiguationPopover';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

interface PerformanceChartProps {
  statsToDisplay: ProcessedExerciseStats[];
  selectedExercise: string;
  setSelectedExercise: (exercise: string) => void;
  uniqueExercises: string[];
  workoutsByDate: Map<string, WorkoutSession>;
  onPointClick: (data: ChartPopoverData | null) => void;
  onMultiplePointsClick: (choices: DisambiguationChoice[], position: { x: number; y: number }) => void;
  isRecalculating: boolean;
  dateRange: string;
  sessionCount: number;
  metricMode: ChartMetricMode;
  onMetricModeChange: (mode: ChartMetricMode) => void;
}

const METRIC_MODES: { id: ChartMetricMode; label: string; title: string }[] = [
  { id: 'maxWeight', label: 'Peso Máximo', title: 'Evolución del Peso Máximo por Sesión' },
  { id: 'e1rm', label: '1RM Estimado', title: 'Evolución del 1RM Estimado (Epley)' },
  { id: 'volume', label: 'Volumen', title: 'Evolución del Volumen por Sesión' },
  { id: 'normalized', label: '% Normalizado', title: 'Progreso Relativo Normalizado (%)' },
];

function getPointMetric(dp: DataPoint, stat: ProcessedExerciseStats, mode: ChartMetricMode, firstPoint: DataPoint): number {
  if (mode === 'normalized') {
    const base = stat.isBodyweight ? firstPoint.maxReps : firstPoint.maxWeight;
    const cur = stat.isBodyweight ? dp.maxReps : dp.maxWeight;
    return base > 0 ? ((cur - base) / base) * 100 : 0;
  }
  if (stat.isBodyweight) {
    return mode === 'volume' ? dp.totalReps : dp.maxReps;
  }
  if (mode === 'e1rm') return dp.e1rm;
  if (mode === 'volume') return dp.totalVolume;
  return dp.maxWeight;
}

export const PerformanceChart = forwardRef<PerformanceChartRef, PerformanceChartProps>(
  (
    {
      statsToDisplay,
      selectedExercise,
      setSelectedExercise,
      uniqueExercises,
      workoutsByDate,
      onPointClick,
      onMultiplePointsClick,
      isRecalculating,
      dateRange,
      sessionCount,
      metricMode,
      onMetricModeChange,
    },
    ref
  ) => {
    const chartInstanceRef = useRef<ChartJS<'line'>>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    useImperativeHandle(
      ref,
      () => ({
        outerDiv: containerRef.current,
        getChartInstance: () => chartInstanceRef.current,
        focus: () => containerRef.current?.focus(),
      }),
      []
    );

    const chartColors = useMemo(
      () => generateChartColors(Math.max(statsToDisplay.length, 4)),
      [statsToDisplay.length]
    );
    const [hoveredLegendIndex, setHoveredLegendIndex] = useState<number | null>(null);
    const [activePoint, setActivePoint] = useState<HoveredPoint | null>(null);

    const singleBodyweight = statsToDisplay.length === 1 && statsToDisplay[0].isBodyweight;

    const { chartData, finalLabels } = useMemo<{ chartData: ChartData<'line'>; finalLabels: string[] }>(() => {
      if (!statsToDisplay.length) return { chartData: { labels: [], datasets: [] }, finalLabels: [] };

      const MAX_LABELS = 14;
      const allDates = [...new Set<string>(statsToDisplay.flatMap((s) => s.dataPoints.map((dp) => dp.date)))].sort();

      let finalLabels = allDates;
      let finalStats = statsToDisplay;

      if (allDates.length > MAX_LABELS) {
        const bucketSize = Math.ceil(allDates.length / MAX_LABELS);
        const dateBuckets: string[][] = [];
        for (let i = 0; i < allDates.length; i += bucketSize) {
          dateBuckets.push(allDates.slice(i, i + bucketSize));
        }

        finalStats = statsToDisplay.map((stat) => {
          const firstPoint = stat.dataPoints[0];
          const newDatapoints: DataPoint[] = [];
          for (const bucket of dateBuckets) {
            const pointsInBucket = stat.dataPoints.filter((dp) => bucket.includes(dp.date));
            if (pointsInBucket.length > 0) {
              const bestPoint = pointsInBucket.reduce((best, current) =>
                getPointMetric(current, stat, metricMode, firstPoint) >
                getPointMetric(best, stat, metricMode, firstPoint)
                  ? current
                  : best
              );
              newDatapoints.push(bestPoint);
            }
          }
          return { ...stat, dataPoints: newDatapoints };
        });

        finalLabels = [...new Set<string>(finalStats.flatMap((s) => s.dataPoints.map((dp) => dp.date)))].sort();
      }

      const data: ChartData<'line'> = {
        labels: finalLabels.map((date) => formatDate(date)),
        datasets: finalStats.map((stat, datasetIndex) => {
          const firstPoint = stat.dataPoints[0];
          const dataMap = new Map(
            stat.dataPoints.map((dp) => [dp.date, getPointMetric(dp, stat, metricMode, firstPoint)])
          );
          const isHovered = hoveredLegendIndex === datasetIndex;
          const isDimmed = hoveredLegendIndex !== null && !isHovered;
          const baseColor = chartColors[datasetIndex % chartColors.length];

          return {
            label: stat.name,
            data: finalLabels.map((date) => dataMap.get(date) ?? null),
            borderColor: isDimmed ? `${baseColor}40` : baseColor,
            backgroundColor: `${baseColor}33`,
            tension: 0.2,
            fill: false,
            spanGaps: true,
            borderWidth: isHovered ? 3.5 : 2.5,
            pointRadius: 4,
            pointHoverRadius: 7,
            pointBackgroundColor: baseColor,
            pointBorderColor: '#0f172a',
            pointBorderWidth: 1.5,
            pointHoverBorderWidth: 2,
            pointHitRadius: 18,
          };
        }),
      };

      return { chartData: data, finalLabels };
    }, [statsToDisplay, chartColors, hoveredLegendIndex, metricMode]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const chart = chartInstanceRef.current;
      if (!chart) return;

      const currentPoint = activePoint ?? { datasetIndex: 0, index: 0 };
      const nextPoint = { ...currentPoint };

      switch (e.key) {
        case 'ArrowRight':
          nextPoint.index++;
          break;
        case 'ArrowLeft':
          nextPoint.index--;
          break;
        case 'ArrowUp':
          nextPoint.datasetIndex--;
          break;
        case 'ArrowDown':
          nextPoint.datasetIndex++;
          break;
        case 'Enter':
        case ' ':
          if (activePoint) {
            const { datasetIndex, index } = activePoint;
            const datasetLabel = chart.data.datasets[datasetIndex]?.label as string;
            const originalDate = finalLabels[index];
            const exercise = workoutsByDate.get(originalDate)?.exercises.find((ex) => ex.name === datasetLabel);
            if (exercise) {
              onPointClick({
                exerciseName: datasetLabel,
                date: originalDate,
                sets: exercise.sets,
              });
            }
          }
          e.preventDefault();
          return;
        default:
          return;
      }

      e.preventDefault();
      const numDatasets = chart.data.datasets.length;
      const numDataPoints = (chart.data.labels ?? []).length;
      if (!numDatasets || !numDataPoints) return;

      nextPoint.datasetIndex = (nextPoint.datasetIndex + numDatasets) % numDatasets;
      nextPoint.index = (nextPoint.index + numDataPoints) % numDataPoints;
      setActivePoint(nextPoint);
    };

    const yUnit = metricMode === 'normalized' ? '%' : singleBodyweight ? ' reps' : ' kg';

    const chartOptions: ChartOptions<'line'> = useMemo(
      () => ({
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 12, right: 12, bottom: 4, left: 4 } },
        onHover: (_event: ChartEvent, elements: ActiveElement[]) => {
          if (elements.length > 0) {
            const { datasetIndex, index } = elements[0];
            if (activePoint?.datasetIndex !== datasetIndex || activePoint?.index !== index) {
              setActivePoint({ datasetIndex, index });
            }
          } else if (activePoint !== null) {
            setActivePoint(null);
          }
        },
        onClick: (event: ChartEvent) => {
          const chart = chartInstanceRef.current;
          if (!chart || !event.native) return;

          const elements = chart.getElementsAtEventForMode(event.native, 'point', { intersect: true }, true);
          if (elements.length === 0) {
            onPointClick(null);
            return;
          }

          const canvasRect = chart.canvas.getBoundingClientRect();
          const clickPosition = {
            x: canvasRect.left + (event.x ?? 0),
            y: canvasRect.top + (event.y ?? 0),
          };

          if (elements.length === 1) {
            const firstPoint = elements[0];
            const datasetLabel = chart.data.datasets[firstPoint.datasetIndex].label as string;
            const originalDate = finalLabels[firstPoint.index];
            const exercise = workoutsByDate.get(originalDate)?.exercises.find((ex) => ex.name === datasetLabel);
            if (exercise) {
              onPointClick({
                exerciseName: datasetLabel,
                date: originalDate,
                sets: exercise.sets,
              });
            }
          } else {
            const choices: DisambiguationChoice[] = elements
              .map((element) => {
                const datasetLabel = chart.data.datasets[element.datasetIndex].label as string;
                const originalDate = finalLabels[element.index];
                const exercise = workoutsByDate.get(originalDate)?.exercises.find((ex) => ex.name === datasetLabel);
                if (!exercise) return null;
                return {
                  name: `${datasetLabel} (${formatDate(originalDate)})`,
                  point: { datasetIndex: element.datasetIndex, index: element.index },
                  popoverData: {
                    exerciseName: datasetLabel,
                    date: originalDate,
                    sets: exercise.sets,
                  },
                };
              })
              .filter((choice): choice is DisambiguationChoice => choice !== null);

            if (choices.length > 0) {
              onMultiplePointsClick(choices, clickPosition);
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: true,
            backgroundColor: '#0f172a',
            borderColor: '#4f46e5',
            borderWidth: 1,
            titleColor: '#e2e8f0',
            bodyColor: '#cbd5e1',
            padding: 10,
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed.y;
                if (v === null || v === undefined) return '';
                const formatted =
                  metricMode === 'normalized'
                    ? `${v >= 0 ? '+' : ''}${formatNumber(v, { maximumFractionDigits: 1 })}%`
                    : `${formatNumber(v, { maximumFractionDigits: 1 })}${yUnit}`;
                return ` ${ctx.dataset.label}: ${formatted}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { color: '#94a3b8', maxRotation: 0, autoSkipPadding: 14 },
            grid: { color: 'rgba(51, 65, 85, 0.45)' },
          },
          y: {
            beginAtZero: metricMode === 'normalized' || metricMode === 'volume',
            ticks: {
              color: '#94a3b8',
              callback: (value) => {
                const num = Number(value);
                if (metricMode === 'normalized') {
                  return `${num >= 0 ? '+' : ''}${formatNumber(num, { maximumFractionDigits: 0 })}%`;
                }
                return `${formatNumber(num, { maximumFractionDigits: 0 })}${yUnit}`;
              },
            },
            grid: { color: 'rgba(51, 65, 85, 0.45)' },
          },
        },
      }),
      [finalLabels, workoutsByDate, onPointClick, onMultiplePointsClick, activePoint, metricMode, yUnit]
    );

    const activeModeObj = METRIC_MODES.find((m) => m.id === metricMode) || METRIC_MODES[0];

    return (
      <div
        ref={containerRef}
        className="bg-slate-900/90 border border-slate-800 p-4 sm:p-5 rounded-xl relative focus:outline-none focus:ring-2 focus:ring-indigo-500"
        onKeyDown={handleKeyDown}
        tabIndex={0}
        aria-label="Gráfico de rendimiento, usa las flechas y Enter para inspeccionar puntos."
      >
        {isRecalculating && (
          <div className="absolute inset-0 bg-slate-900/60 z-10 flex items-center justify-center rounded-xl">
            <div className="text-sm text-white font-medium">Actualizando...</div>
          </div>
        )}

        <div className={`space-y-4 transition-opacity ${isRecalculating ? 'opacity-50' : 'opacity-100'}`}>
          {/* Top Row: Title + Exercise Picker */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">{activeModeObj.title}</h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                {dateRange ? `${dateRange} • ` : ''}
                {sessionCount} {sessionCount === 1 ? 'sesión' : 'sesiones'} — toca cualquier punto para ver las series
              </p>
            </div>

            <div className="w-full sm:w-72">
              <select
                value={selectedExercise}
                onChange={(e) => setSelectedExercise(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none cursor-pointer"
                aria-label="Seleccionar ejercicio para el gráfico"
              >
                <option value="all">Top 4 Ejercicios (Comparativa)</option>
                {uniqueExercises.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Metric Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-800">
            {METRIC_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onMetricModeChange(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  metricMode === m.id
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
                aria-pressed={metricMode === m.id}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Canvas */}
          <div className="h-[340px] sm:h-[390px] relative">
            <Line ref={chartInstanceRef} options={chartOptions} data={chartData} />
          </div>

          {/* Interactive Legend */}
          <div className="pt-2 flex flex-wrap justify-center gap-2 text-xs sm:text-sm">
            {statsToDisplay.map((stat, index) => {
              const isHovered = hoveredLegendIndex === index;
              const isDimmed = hoveredLegendIndex !== null && !isHovered;
              const isSelected = selectedExercise === stat.name;

              return (
                <button
                  key={stat.name}
                  type="button"
                  onClick={() => setSelectedExercise(isSelected ? 'all' : stat.name)}
                  onMouseEnter={() => setHoveredLegendIndex(index)}
                  onMouseLeave={() => setHoveredLegendIndex(null)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all cursor-pointer ${
                    isDimmed ? 'opacity-45' : 'opacity-100'
                  } ${
                    isSelected
                      ? 'bg-indigo-600/20 border-indigo-400 text-white'
                      : 'bg-slate-800/70 border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                  aria-label={`Enfocar ${stat.name}`}
                  aria-pressed={isSelected}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: chartColors[index % chartColors.length] }}
                  ></span>
                  <span>{stat.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);
PerformanceChart.displayName = 'PerformanceChart';
