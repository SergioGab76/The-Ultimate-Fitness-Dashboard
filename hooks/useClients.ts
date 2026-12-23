import { useState, useEffect, useCallback } from 'react';
import { ClientsApiResponse } from '../types';
import { GOOGLE_SHEET_API_URL } from '../config';

const CLIENTS_CACHE_KEY = 'scv_clients_cache_v2';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface CachedClients {
  timestamp: number;
  clients: string[];
}

function readCachedClients(): string[] | null {
  try {
    const raw = sessionStorage.getItem(CLIENTS_CACHE_KEY);
    if (!raw) return null;
    const parsed: CachedClients = JSON.parse(raw);
    if (Date.now() - parsed.timestamp < CACHE_TTL_MS && Array.isArray(parsed.clients) && parsed.clients.length > 0) {
      return parsed.clients;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeCachedClients(clients: string[]) {
  try {
    const payload: CachedClients = { timestamp: Date.now(), clients };
    sessionStorage.setItem(CLIENTS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export const useClients = (enabled: boolean = true) => {
  const [clients, setClients] = useState<string[]>(() => (enabled ? readCachedClients() || [] : []));
  const [isLoading, setIsLoading] = useState<boolean>(() => (enabled ? !readCachedClients() : false));
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const fetchClients = useCallback(
    (force = false) => {
      if (!enabled) {
        setClients([]);
        setIsLoading(false);
        return;
      }

      if (!force) {
        const cached = readCachedClients();
        if (cached) {
          setClients(cached);
          setIsLoading(false);
          return;
        }
      }

      setIsLoading(true);
      setError(null);
      fetch(`${GOOGLE_SHEET_API_URL}?action=getClients`)
        .then((res) => res.json() as Promise<ClientsApiResponse>)
        .then((data) => {
          if (data.clients && data.clients.length > 0) {
            writeCachedClients(data.clients);
            setClients(data.clients);
          } else {
            setError(data.error || 'No se encontraron deportistas.');
          }
        })
        .catch(() => setError('Error al cargar la lista de deportistas.'))
        .finally(() => setIsLoading(false));
    },
    [enabled]
  );

  useEffect(() => {
    fetchClients(retryCount > 0);
  }, [fetchClients, retryCount]);

  const retry = () => {
    setRetryCount((c) => c + 1);
  };

  return { clients, isLoading, error, retry };
};
