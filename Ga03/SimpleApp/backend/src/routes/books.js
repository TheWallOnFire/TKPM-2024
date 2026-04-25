'use strict';

const express = require('express');
const router = express.Router();
const esClient = require('../elasticsearch');

const INDEX = 'book_metadata';

// ─── No-cache middleware (applied to all routes in this router) ────────────────
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  next();
});

// ─── 1. Metadata Deep Search ─────────────────────────────────────────────────
// GET /api/v1/books/search?q=<keywords>
router.get('/search', async (req, res) => {
  const { q } = req.query;

  if (!q || !q.trim()) {
    return res.status(400).json({ error: 'Query parameter "q" is required.' });
  }

  try {
    const esResponse = await esClient.search({
      index: INDEX,
      request_cache: false,
      body: {
        query: {
          multi_match: {
            query: q,
            fields: ['title^3', 'author^2', 'description'],
            fuzziness: 'AUTO',
          },
        },
        highlight: {
          fields: {
            title: {},
            author: {},
            description: {},
          },
          pre_tags: ['<mark>'],
          post_tags: ['</mark>'],
        },
      },
    });

    const hits = esResponse.hits.hits;
    const results = hits.map((hit) => ({
      id: hit._id,
      title: hit._source.title,
      author: hit._source.author,
      description: hit._source.description,
      categories: hit._source.categories,
      isbn: hit._source.isbn,
      publish_date: hit._source.publish_date,
      cover_image: hit._source.cover_image,
      highlight: hit.highlight || {},
      score: hit._score,
    }));

    return res.json({
      took: esResponse.took,
      total: esResponse.hits.total.value,
      results,
    });
  } catch (err) {
    console.error('[Search] Error:', err.message);
    return res.status(500).json({ error: 'Search failed. Please try again.' });
  }
});

// ─── 2. Type-ahead Suggestions ────────────────────────────────────────────────
// GET /api/v1/books/suggest?q=<partial>
router.get('/suggest', async (req, res) => {
  const { q } = req.query;

  if (!q || !q.trim()) {
    return res.status(400).json({ error: 'Query parameter "q" is required.' });
  }

  try {
    const esResponse = await esClient.search({
      index: INDEX,
      request_cache: false,
      body: {
        _source: ['title', 'author'],
        query: {
          multi_match: {
            query: q,
            type: 'bool_prefix',
            fields: [
              'title.suggest',
              'title.suggest._2gram',
              'title.suggest._3gram',
              'author.suggest',
            ],
          },
        },
        size: 8,
      },
    });

    const suggestions = esResponse.hits.hits.map((hit) => ({
      id: hit._id,
      title: hit._source.title,
      author: hit._source.author,
    }));

    return res.json({ suggestions });
  } catch (err) {
    console.error('[Suggest] Error:', err.message);
    return res.status(500).json({ error: 'Suggestion query failed.' });
  }
});

// ─── 3. Full Book Metadata ─────────────────────────────────────────────────────
// GET /api/v1/books/:id
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const esResponse = await esClient.get({
      index: INDEX,
      id,
    });

    return res.json({
      id: esResponse._id,
      ...esResponse._source,
    });
  } catch (err) {
    if (err.meta && err.meta.statusCode === 404) {
      return res.status(404).json({ error: `Book with id "${id}" not found.` });
    }
    console.error('[Get Book] Error:', err.message);
    return res.status(500).json({ error: 'Failed to retrieve book.' });
  }
});

module.exports = router;
