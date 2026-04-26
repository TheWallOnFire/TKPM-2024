import React, { useState, useEffect, useRef } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import { fetchAutocomplete } from '../services/api';

/**
 * SearchBar Component
 * Features:
 *  - Debounced autocomplete suggestions (300ms via custom hook)
 *  - Submit search via Enter key or Search button
 *  - Click-to-select suggestions
 *  - Keyboard navigation (Arrow keys, Escape)
 *  - Click-outside to close dropdown
 */
function SearchBar({ onSearch }) {
  const [keyword, setKeyword] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  // Custom debounce hook (300ms)
  const debouncedKeyword = useDebounce(keyword, 300);

  // ─── Handle input change ──────────────────────────────────────────────────
  const handleInputChange = (event) => {
    setKeyword(event.target.value);
    setShowDropdown(true);
    setActiveIndex(-1);
    setIsTyping(true);
  };

  // ─── Submit search ────────────────────────────────────────────────────────
  const handleSubmit = (e) => {
    e?.preventDefault();
    const trimmed = keyword.trim();
    if (trimmed && onSearch) {
      setShowDropdown(false);
      onSearch(trimmed);
    }
  };

  // ─── Select a suggestion ──────────────────────────────────────────────────
  const handleSelectSuggestion = (suggestion) => {
    setKeyword(suggestion.title);
    setShowDropdown(false);
    setSuggestions([]);
    if (onSearch) {
      onSearch(suggestion.title);
    }
  };

  // ─── Keyboard navigation ─────────────────────────────────────────────────
  const handleKeyDown = (e) => {
    if (!showDropdown || suggestions.length === 0) {
      if (e.key === 'Enter') handleSubmit(e);
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((prev) =>
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((prev) =>
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (activeIndex >= 0) {
          handleSelectSuggestion(suggestions[activeIndex]);
        } else {
          handleSubmit(e);
        }
        break;
      case 'Escape':
        setShowDropdown(false);
        break;
    }
  };

  // ─── Fetch suggestions when debounced keyword changes ─────────────────────
  useEffect(() => {
    if (debouncedKeyword.trim() === '') {
      setSuggestions([]);
      setIsTyping(false);
      return;
    }

    (async () => {
      const response = await fetchAutocomplete(debouncedKeyword);
      if (response.status === 'success') {
        setSuggestions(response.data);
      }
      setIsTyping(false);
    })();
  }, [debouncedKeyword]);

  // ─── Click outside to close dropdown ──────────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative w-full max-w-[680px] mx-auto" ref={wrapperRef} id="search-bar">
      <form className="flex gap-2.5" onSubmit={handleSubmit}>
        {/* Input Group */}
        <div className="flex-1 flex items-center gap-2 px-4 bg-white/5 border-2 border-white/10 rounded-2xl transition-all duration-200 focus-within:border-indigo-500 focus-within:shadow-[0_0_0_4px_rgba(108,99,255,0.15)]">
          <span className="text-lg opacity-50 flex-shrink-0">🔍</span>
          <input
            ref={inputRef}
            type="text"
            className="flex-1 border-none outline-none bg-transparent text-base font-[inherit] text-gray-100 py-3.5 placeholder:text-gray-500"
            placeholder="Tìm kiếm sách theo tên, tác giả, mô tả..."
            value={keyword}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => keyword.trim() && setShowDropdown(true)}
            autoComplete="off"
            id="search-input"
          />
          {keyword && (
            <button
              type="button"
              className="flex items-center justify-center w-6 h-6 border-none bg-white/10 rounded-full text-gray-400 text-xs cursor-pointer transition-all duration-150 hover:bg-red-500/15 hover:text-red-400 flex-shrink-0 p-0"
              onClick={() => {
                setKeyword('');
                setSuggestions([]);
                setShowDropdown(false);
                inputRef.current?.focus();
              }}
              aria-label="Xóa"
            >
              ✕
            </button>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="px-6 border-none rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white text-[0.95rem] font-semibold cursor-pointer transition-all duration-150 whitespace-nowrap hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0"
          id="search-submit"
        >
          Tìm kiếm
        </button>
      </form>

      {/* Suggestions Dropdown */}
      {showDropdown && (suggestions.length > 0 || isTyping) && (
        <ul
          className="absolute top-[calc(100%+6px)] left-0 right-0 m-0 p-1.5 list-none bg-[#1c1f2e] border border-white/10 rounded-2xl shadow-2xl max-h-[280px] overflow-y-auto z-50 animate-dropdown-open"
          id="suggestion-list"
        >
          {isTyping ? (
            <li className="flex items-center gap-2.5 px-4 py-3 text-gray-500 text-sm">
              <span className="w-4 h-4 border-2 border-white/10 border-t-indigo-500 rounded-full animate-spin flex-shrink-0" />
              Đang tìm gợi ý...
            </li>
          ) : (
            suggestions.map((item, index) => (
              <li
                key={item.id || index}
                className={`flex justify-between items-center px-4 py-2.5 rounded-xl cursor-pointer transition-colors duration-100 gap-4 ${
                  index === activeIndex ? 'bg-indigo-500/15' : 'hover:bg-indigo-500/10'
                }`}
                onMouseDown={() => handleSelectSuggestion(item)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <span className="font-semibold text-gray-100 text-sm truncate">
                  {item.title}
                </span>
                <span className="text-xs text-gray-500 whitespace-nowrap flex-shrink-0">
                  {item.author}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export default SearchBar;