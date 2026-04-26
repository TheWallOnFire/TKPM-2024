import React from 'react';

/**
 * MetadataCard Component
 * Displays a single book search result with rich metadata.
 * Features:
 *  - Highlighted matched text (rendered via dangerouslySetInnerHTML)
 *  - Book metadata (author, categories, ISBN, publish date)
 *  - Relevancy score badge
 *  - Cover image display
 */
function MetadataCard({ book }) {
  return (
    <article className="group flex gap-4 p-5 bg-white/5 border border-white/10 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/10 hover:border-indigo-500/40">
      {/* Cover Image */}
      <div className="flex-shrink-0 w-[90px] h-[130px] rounded-lg overflow-hidden bg-white/5">
        {book.cover_image ? (
          <img
            src={book.cover_image}
            alt={book.title}
            loading="lazy"
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
        ) : null}
        <div
          className="w-full h-full items-center justify-center text-3xl bg-gradient-to-br from-indigo-500/15 to-cyan-500/15"
          style={{ display: book.cover_image ? 'none' : 'flex' }}
        >
          📖
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className="text-lg font-bold text-gray-100 leading-tight [&_mark]:bg-yellow-400/25 [&_mark]:text-yellow-300 [&_mark]:rounded [&_mark]:px-0.5"
            dangerouslySetInnerHTML={{
              __html: book.highlight?.title?.[0] || book.title,
            }}
          />
          <span className="flex-shrink-0 px-2 py-0.5 text-xs font-bold text-indigo-400 bg-indigo-500/15 rounded-full">
            {book.score?.toFixed(1)}
          </span>
        </div>

        <p
          className="text-sm text-gray-400 [&_mark]:bg-yellow-400/25 [&_mark]:text-yellow-300 [&_mark]:rounded [&_mark]:px-0.5"
          dangerouslySetInnerHTML={{
            __html: book.highlight?.author?.[0]
              ? `✍️ ${book.highlight.author[0]}`
              : `✍️ ${book.author}`,
          }}
        />

        {/* Description with highlight */}
        {(book.highlight?.description?.[0] || book.description) && (
          <p
            className="text-sm text-gray-500 leading-relaxed mt-0.5 line-clamp-2 [&_mark]:bg-yellow-400/25 [&_mark]:text-yellow-300 [&_mark]:rounded [&_mark]:px-0.5"
            dangerouslySetInnerHTML={{
              __html:
                book.highlight?.description?.[0] ||
                (book.description?.length > 200
                  ? book.description.slice(0, 200) + '...'
                  : book.description),
            }}
          />
        )}

        {/* Metadata tags */}
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {book.categories?.map((cat) => (
            <span
              key={cat}
              className="px-2 py-0.5 text-[0.7rem] font-medium rounded-full bg-indigo-500/10 text-indigo-300"
            >
              {cat}
            </span>
          ))}
          {book.isbn && (
            <span className="px-2 py-0.5 text-[0.65rem] font-mono font-medium rounded-full bg-cyan-500/10 text-cyan-300">
              ISBN: {book.isbn}
            </span>
          )}
          {book.publish_date && (
            <span className="px-2 py-0.5 text-[0.7rem] font-medium rounded-full bg-emerald-500/10 text-emerald-300">
              📅 {new Date(book.publish_date).getFullYear() > 0
                ? new Date(book.publish_date).toLocaleDateString('vi-VN')
                : 'Cổ điển'}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export default MetadataCard;
