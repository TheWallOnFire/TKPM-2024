/**
 * API Service Layer
 * Handles all communication with the backend using Axios.
 * No caching is applied — every call hits the server directly.
 */

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  timeout: 10000,
});

/**
 * Fetch autocomplete suggestions (type-ahead).
 * @param {string} query - Partial search keyword
 * @returns {Promise<{status: string, data: Array, roundTripMs: number}>}
 */
export async function fetchAutocomplete(query) {
  try {
    const startTime = performance.now();
    const response = await api.get('/books/suggest', {
      params: { q: query },
    });
    const endTime = performance.now();

    return {
      status: 'success',
      data: response.data.suggestions || [],
      roundTripMs: Math.round(endTime - startTime),
    };
  } catch (error) {
    console.error('[API] Autocomplete error:', error.message);
    return { status: 'error', data: [], roundTripMs: 0 };
  }
}

/**
 * Fetch full search results with highlighting.
 * @param {string} query - Full search keyword
 * @returns {Promise<{status: string, data: object, roundTripMs: number}>}
 */
export async function fetchSearchResults(query) {
  try {
    const startTime = performance.now();
    const response = await api.get('/books/search', {
      params: { q: query },
    });
    const endTime = performance.now();

    return {
      status: 'success',
      data: {
        took: response.data.took,
        total: response.data.total,
        results: response.data.results || [],
      },
      roundTripMs: Math.round(endTime - startTime),
    };
  } catch (error) {
    console.error('[API] Search error:', error.message);
    return {
      status: 'error',
      data: { took: 0, total: 0, results: [] },
      roundTripMs: 0,
    };
  }
}

/**
 * Fetch full book details by ID.
 * @param {string} id - Book document ID
 * @returns {Promise<{status: string, data: object|null}>}
 */
export async function fetchBookById(id) {
  try {
    const response = await api.get(`/books/${encodeURIComponent(id)}`);
    return { status: 'success', data: response.data };
  } catch (error) {
    console.error('[API] Get book error:', error.message);
    return { status: 'error', data: null };
  }
}
