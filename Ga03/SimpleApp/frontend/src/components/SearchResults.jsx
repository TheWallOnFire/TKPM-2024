import React from 'react';
import MetadataCard from './MetadataCard';

/**
 * SearchResults Container
 * Renders a list of MetadataCard components or loading/empty states.
 */
function SearchResults({ results, isLoading, query }) {
  // Loading skeleton
  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 mt-6 animate-pulse" id="search-results">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-4 p-5 bg-white/5 border border-white/10 rounded-2xl">
            <div className="flex-shrink-0 w-[90px] h-[130px] rounded-lg bg-white/5 animate-shimmer" />
            <div className="flex-1 flex flex-col gap-3 pt-1">
              <div className="h-5 w-[70%] rounded-md bg-white/5 animate-shimmer" />
              <div className="h-4 w-[40%] rounded-md bg-white/5 animate-shimmer" />
              <div className="h-3 w-full rounded-md bg-white/5 animate-shimmer" />
              <div className="h-3 w-[60%] rounded-md bg-white/5 animate-shimmer" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Empty state
  if (query && results.length === 0) {
    return (
      <div className="text-center py-12 animate-fade-in" id="search-results-empty">
        <div className="text-5xl mb-3 opacity-50">🔍</div>
        <h3 className="text-gray-400 font-semibold text-lg">Không tìm thấy kết quả</h3>
        <p className="text-gray-500 text-sm mt-1">Thử tìm kiếm với từ khóa khác hoặc kiểm tra lại chính tả.</p>
      </div>
    );
  }

  // No query yet
  if (!query) return null;

  return (
    <div className="flex flex-col gap-4 mt-6 animate-fade-in" id="search-results">
      {results.map((book) => (
        <MetadataCard key={book.id} book={book} />
      ))}
    </div>
  );
}

export default SearchResults;
