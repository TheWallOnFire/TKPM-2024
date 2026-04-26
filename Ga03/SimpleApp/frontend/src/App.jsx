import React from 'react';
import SearchBar from './components/SearchBar';
import SearchResults from './components/SearchResults';
import PerformanceMetrics from './components/PerformanceMetrics';
import { useSearch } from './hooks/useSearch';

function App() {
  const { results, metrics, isLoading, currentQuery, error, search } = useSearch();

  return (
    <div className="min-h-screen flex flex-col items-center">
      {/* ─── Header ──────────────────────────────────────────────────────── */}
      <header className="relative w-full text-center pt-12 pb-8 px-6 overflow-hidden" id="app-header">
        {/* Glow effect */}
        <div className="absolute -top-[60%] left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[radial-gradient(ellipse,rgba(108,99,255,0.35)_0%,transparent_70%)] pointer-events-none z-0" />

        <h1 className="relative z-10 text-4xl font-extrabold mb-1.5 bg-gradient-to-br from-indigo-500 to-cyan-400 bg-clip-text text-transparent tracking-tight">
          <span className="bg-clip-border bg-none text-inherit">📚</span>{' '}
          Book Search Engine
        </h1>
        <p className="relative z-10 text-gray-500 text-base">
          Tìm kiếm toàn văn với Elasticsearch — Không cache, hiệu năng thực
        </p>
      </header>

      {/* ─── Main Content ────────────────────────────────────────────────── */}
      <main className="flex-1 w-full max-w-3xl px-6 pb-12">
        <SearchBar onSearch={search} />

        {/* Performance Metrics */}
        {!isLoading && metrics.took !== null && (
          <PerformanceMetrics
            took={metrics.took}
            roundTripMs={metrics.roundTripMs}
            total={metrics.total}
          />
        )}

        {/* Error State */}
        {error && (
          <div className="flex items-center gap-2.5 p-4 mt-4 bg-red-500/10 border border-red-500/50 rounded-xl animate-fade-slide-up" id="error-banner">
            <span className="text-xl flex-shrink-0">⚠️</span>
            <p className="m-0 text-red-400 text-sm font-medium">{error}</p>
          </div>
        )}

        {/* Search Results */}
        <SearchResults
          results={results}
          isLoading={isLoading}
          query={currentQuery}
        />
      </main>

      {/* ─── Footer ──────────────────────────────────────────────────────── */}
      <footer className="w-full text-center py-6 border-t border-white/10">
        <p className="m-0 text-gray-500 text-xs">
          Powered by <strong className="text-indigo-400">Elasticsearch 8.10</strong> • No-Cache Mode • Built with React + Vite + Tailwind
        </p>
      </footer>
    </div>
  );
}

export default App;