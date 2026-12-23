import { useState, useEffect, useCallback } from 'react';
import { WorkoutsApiResponse, WorkoutSession } from '../types';
import { parseDate } from '../utils';
import { GOOGLE_SHEET_API_URL } from '../config';

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const STORAGE_PREFIX = 'scv_workouts_v2_';

interface CacheEntry {
  timestamp: number;
  workouts: WorkoutSession[];
}

// In-memory L1 cache for instant 0ms switches
const memoryCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<WorkoutSession[]>>();

function normalizeWorkouts(raw: WorkoutSession[]): WorkoutSession[] {
  return raw
    .map((w) => ({ ...w, parsedDate: parseDate(w.date) }))
    .filter((w) => w.parsedDate)
    .sort((a, b) => a.parsedDate!.getTime() - b.parsedDate!.getTime())
    .map(({ parsedDate, ...rest }) => rest);
}

function getCachedWorkouts(clientName: string): WorkoutSession[] | null {
  const mem = memoryCache.get(clientName);
  if (mem && Date.now() - mem.timestamp < CACHE_TTL_MS) {
    return mem.workouts;
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + clientName);
    if (raw) {
      const parsed: CacheEntry = JSON.parse(raw);
      if (Date.now() - parsed.timestamp < CACHE_TTL_MS && Array.isArray(parsed.workouts)) {
        memoryCache.set(clientName, parsed);
        return parsed.workouts;
      }
    }
  } catch {
    // Ignore storage quota or parse errors
  }
  return null;
}

function setCachedWorkouts(clientName: string, workouts: WorkoutSession[]) {
  const entry: CacheEntry = { timestamp: Date.now(), workouts };
  memoryCache.set(clientName, entry);
  try {
    sessionStorage.setItem(STORAGE_PREFIX + clientName, JSON.stringify(entry));
  } catch {
    // Ignore sessionStorage quota errors
  }
}

async function fetchClientWorkouts(clientName: string, signal?: AbortSignal): Promise<WorkoutSession[]> {
  const existing = inflightRequests.get(clientName);
  if (existing) return existing;

  const promise = fetch(
    `${GOOGLE_SHEET_API_URL}?action=getWorkouts&sheetName=${encodeURIComponent(clientName)}`,
    { signal }
  )
    .then((res) => res.json() as Promise<WorkoutsApiResponse>)
    .then((data) => {
      if (data.workouts) {
        const sorted = normalizeWorkouts(data.workouts);
        setCachedWorkouts(clientName, sorted);
        return sorted;
      }
      throw new Error(data.error || `No se encontraron entrenamientos para ${clientName}.`);
    })
    .finally(() => {
      inflightRequests.delete(clientName);
    });

  inflightRequests.set(clientName, promise);
  return promise;
}

// Background prefetch helper for neighboring athletes
export function prefetchWorkouts(clientName: string) {
  if (!clientName || getCachedWorkouts(clientName) || inflightRequests.has(clientName)) {
    return;
  }
  fetchClientWorkouts(clientName).catch(() => {
    // Silent background prefetch failure
  });
}

export const useWorkouts = (clientName: string) => {
  const [workouts, setWorkouts] = useState<WorkoutSession[]>(() =>
    clientName ? getCachedWorkouts(clientName) || [] : []
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    clientName ? !getCachedWorkouts(clientName) : false
  );
  const [isFromCache, setIsFromCache] = useState<boolean>(() =>
    Boolean(clientName && getCachedWorkouts(clientName))
  );
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const load = useCallback(
    (signal: AbortSignal, forceRefresh: boolean) => {
      if (!clientName) {
        setWorkouts([]);
        setIsLoading(false);
        setIsFromCache(false);
        return;
      }

      if (!forceRefresh) {
        const cached = getCachedWorkouts(clientName);
        if (cached) {
          setWorkouts(cached);
          setIsLoading(false);
          setIsFromCache(true);
          setError(null);
          return;
        }
      }

      setIsLoading(true);
      setIsFromCache(false);
      setError(null);

      fetchClientWorkouts(clientName, signal)
        .then((sorted) => {
          if (!signal.aborted) {
            setWorkouts(sorted);
            setIsLoading(false);
          }
        })
        .catch((err) => {
          if (!signal.aborted && err.name !== 'AbortError') {
            setError(err.message || `Error al cargar los entrenamientos para ${clientName}.`);
            setIsLoading(false);
          }
        });
    },
    [clientName]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal, refreshTick > 0);
    return () => controller.abort();
  }, [load, refreshTick]);

  const retry = useCallback(() => {
    if (clientName) {
      memoryCache.delete(clientName);
      try {
        sessionStorage.removeItem(STORAGE_PREFIX + clientName);
      } catch {
        // ignore
      }
    }
    setRefreshTick((c) => c + 1);
  }, [clientName]);

  return { workouts, isLoading, isFromCache, error, retry };
};
