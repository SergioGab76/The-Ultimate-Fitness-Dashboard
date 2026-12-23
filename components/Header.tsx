import React, { useState, useEffect } from 'react';
import { GOOGLE_SHEET_API_URL } from '../config';
import { AuthState } from '../types';

interface HeaderProps {
  clientName: string;
  clientList: string[];
  selectedClient: string;
  onClientChange: (client: string) => void;
  authState: AuthState;
  authToken?: string | null;
  isFromCache?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onExportCsv?: () => void;
  canExport?: boolean;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  clientName,
  clientList,
  selectedClient,
  onClientChange,
  authState,
  authToken,
  isFromCache,
  isRefreshing,
  onRefresh,
  onExportCsv,
  canExport,
  onLogout,
}) => {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (copyStatus === 'copied' || copyStatus === 'error') {
      const timer = setTimeout(() => setCopyStatus('idle'), 2500);
      return () => clearTimeout(timer);
    }
  }, [copyStatus]);

  const handleCopyLink = async () => {
    if (!selectedClient || !authToken) return;

    setCopyStatus('copying');

    try {
      const res = await fetch(
        `${GOOGLE_SHEET_API_URL}?action=getTokenForClient&clientName=${encodeURIComponent(selectedClient)}&adminToken=${encodeURIComponent(authToken)}`
      );
      if (!res.ok) throw new Error(`Server responded with status: ${res.status}`);
      const data = await res.json();

      if (data.token) {
        const productionBaseUrl = 'https://dashboard.scvpersonaltraining.com/';
        const url = new URL(productionBaseUrl);
        url.searchParams.set('client', selectedClient);
        url.searchParams.set('token', data.token);
        await navigator.clipboard.writeText(url.toString());
        setCopyStatus('copied');
      } else {
        setCopyStatus('error');
      }
    } catch {
      setCopyStatus('error');
    }
  };

  const copyLabel =
    copyStatus === 'copying'
      ? 'Copiando...'
      : copyStatus === 'copied'
      ? '¡Copiado!'
      : copyStatus === 'error'
      ? 'Error'
      : 'Enlace';

  return (
    <header className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 p-4 bg-slate-900/90 border border-slate-800 rounded-xl shadow-lg">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="bg-white rounded-lg p-1.5 shrink-0 shadow-sm">
          <img src="/logo.png" alt="SCV Logo" className="h-8 w-auto object-contain" />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-white truncate">
            <span className="text-slate-400 font-medium">Deportista:</span>{' '}
            <span className="text-indigo-400">{clientName || 'Cargando...'}</span>
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
            <span>SCV Personal Training</span>
            {isFromCache && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Caché instantáneo
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
        {authState === 'admin' && clientList.length > 0 && (
          <>
            <select
              value={selectedClient}
              onChange={(e) => onClientChange(e.target.value)}
              className="flex-1 sm:flex-none bg-slate-800 border border-slate-700 text-white text-sm font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none cursor-pointer"
              aria-label="Seleccionar deportista"
            >
              {clientList.map((client) => (
                <option key={client} value={client}>
                  {client}
                </option>
              ))}
            </select>

            <button
              onClick={handleCopyLink}
              disabled={copyStatus === 'copying' || !selectedClient}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                copyStatus === 'copied'
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                  : copyStatus === 'error'
                  ? 'bg-red-600/20 text-red-300 border-red-500/40'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              title="Copiar enlace privado del deportista"
            >
              <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              <span>{copyLabel}</span>
            </button>
          </>
        )}

        {onExportCsv && (
          <button
            onClick={onExportCsv}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-40"
            title="Exportar entrenamientos del rango a CSV"
          >
            <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span className="hidden sm:inline">CSV</span>
          </button>
        )}

        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 p-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            title="Actualizar datos desde Google Sheets"
            aria-label="Actualizar datos"
          >
            <svg className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        )}

        {authState === 'admin' && onLogout && (
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-red-950/60 hover:text-red-300 hover:border-red-800/60 text-slate-400 border border-slate-700 transition-colors cursor-pointer"
            title="Cerrar sesión de administrador"
            aria-label="Cerrar sesión"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        )}
      </div>
    </header>
  );
};
