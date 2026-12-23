import React, { useState } from 'react';

interface AdminTokenPromptProps {
  onTokenSubmit: (token: string) => void;
  errorMessage?: string | null;
}

export const AdminTokenPrompt: React.FC<AdminTokenPromptProps> = ({ onTokenSubmit, errorMessage }) => {
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (token.trim()) {
      setIsLoading(true);
      onTokenSubmit(token.trim());
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[100dvh] gap-5 p-4 text-center bg-slate-950">
      <div className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex flex-col items-center gap-3">
          <div className="bg-white rounded-xl p-2 shadow-md">
            <img src="/logo.png" alt="SCV Personal Training" className="h-12 w-auto object-contain" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Acceso de Administrador</h1>
            <p className="text-sm text-slate-400 mt-1">
              Ingresa tu token para gestionar el panel de deportistas.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 rounded-lg px-3 py-2" role="alert">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Ingresa tu token aquí"
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg py-3 pl-4 pr-11 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
              aria-label="Admin Token"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowToken((prev) => !prev)}
              className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-200 transition-colors"
              aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
              tabIndex={-1}
            >
              {showToken ? (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              ) : (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          </div>
          <button
            type="submit"
            className="w-full flex items-center justify-center px-4 py-3 text-sm font-semibold rounded-lg transition-colors bg-indigo-600 text-white hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed"
            disabled={!token.trim() || isLoading}
          >
            {isLoading ? (
              <>
                <svg className="h-4 w-4 animate-spin mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Verificando...
              </>
            ) : (
              'Continuar'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
