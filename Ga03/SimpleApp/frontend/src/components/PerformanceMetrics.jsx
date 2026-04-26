import React from 'react';

/**
 * PerformanceMetrics Component
 * Displays search performance metrics:
 * - Elasticsearch engine time (took)
 * - Total round-trip latency
 * - Number of results found
 */
function PerformanceMetrics({ took, roundTripMs, total }) {
  if (took === null && roundTripMs === null) return null;

  return (
    <div
      className="flex items-center justify-center gap-5 px-6 py-3 mx-auto mt-4 max-w-md bg-white/5 border border-white/10 rounded-xl shadow-sm animate-fade-slide-up"
      id="performance-metrics"
    >
      {/* ES Engine Time */}
      <div className="flex items-center gap-2">
        <span className="text-xl">⚡</span>
        <div className="flex flex-col">
          <span className="text-base font-bold text-indigo-400 leading-tight">
            {took ?? '—'}ms
          </span>
          <span className="text-[0.65rem] text-gray-500 uppercase tracking-wide">
            ES Engine
          </span>
        </div>
      </div>

      <div className="w-px h-8 bg-white/10" />

      {/* Round Trip */}
      <div className="flex items-center gap-2">
        <span className="text-xl">🔄</span>
        <div className="flex flex-col">
          <span className="text-base font-bold text-indigo-400 leading-tight">
            {roundTripMs ?? '—'}ms
          </span>
          <span className="text-[0.65rem] text-gray-500 uppercase tracking-wide">
            Round Trip
          </span>
        </div>
      </div>

      <div className="w-px h-8 bg-white/10" />

      {/* Total Results */}
      <div className="flex items-center gap-2">
        <span className="text-xl">📊</span>
        <div className="flex flex-col">
          <span className="text-base font-bold text-indigo-400 leading-tight">
            {total?.toLocaleString() ?? '—'}
          </span>
          <span className="text-[0.65rem] text-gray-500 uppercase tracking-wide">
            Kết quả
          </span>
        </div>
      </div>
    </div>
  );
}

export default PerformanceMetrics;
