# 📔 Book Metadata - Database & Elasticsearch Setup

<p align="left">
  <img src="https://img.shields.io/badge/Elasticsearch-005571?style=for-the-badge&logo=elasticsearch&logoColor=white" alt="Elasticsearch">
  <img src="https://img.shields.io/badge/JSON-000000?style=for-the-badge&logo=json&logoColor=white" alt="JSON">
  <img src="https://img.shields.io/badge/Schema-Optimized-blueviolet?style=for-the-badge" alt="Schema">
</p>

This guide covers the specialized Elasticsearch mapping and core Query DSL required to power a high-performance book metadata search engine.

---

## 🏗️ 1. Optimized Data Mapping

Our schema is engineered for **Full-text Search (FTS)** and **Real-time Autocomplete** across multiple metadata fields. We utilize a custom analyzer (`standard` tokenizer + `lowercase` + `asciifolding` filters) for robust text processing and normalization.

**Index:** `book_metadata`

### Mapping Configuration
```json
PUT /book_metadata
{
  "settings": {
    "analysis": {
      "analyzer": {
        "book_content_analyzer": {
          "type": "custom",
          "tokenizer": "standard",
          "filter": ["lowercase", "asciifolding"]
        }
      }
    }
  },
  "mappings": {
    "properties": {
      "title": {
        "type": "text",
        "analyzer": "book_content_analyzer",
        "fields": {
          "suggest": { "type": "search_as_you_type" },
          "keyword": { "type": "keyword" }
        }
      },
      "author": {
        "type": "text",
        "analyzer": "book_content_analyzer",
        "fields": {
          "suggest": { "type": "search_as_you_type" },
          "keyword": { "type": "keyword" }
        }
      },
      "description": { "type": "text", "analyzer": "book_content_analyzer" },
      "categories": { "type": "keyword" },
      "isbn": { "type": "keyword" },
      "publish_date": { "type": "date" },
      "cover_image": { "type": "keyword", "index": false }
    }
  }
}
```

---

## 🔍 2. Core Search Queries

### 2.1. Metadata Deep Search (FTS)
Multi-field matching with field boosting (`title^3`, `author^2`) and fuzzy logic.

```json
GET /book_metadata/_search
{
  "query": {
    "multi_match": {
      "query": "J.K. Rowling Harry Potter",
      "fields": ["title^3", "author^2", "description"],
      "fuzziness": "AUTO"
    }
  },
  "highlight": {
    "fields": {
      "title": {},
      "author": {},
      "description": {}
    },
    "pre_tags": ["<mark>"],
    "post_tags": ["</mark>"]
  }
}
```

### 2.2. Type-ahead (Autocomplete)
Leverages `search_as_you_type` for instant suggestions on titles and authors.

```json
GET /book_metadata/_search
{
  "query": {
    "multi_match": {
      "query": "rowl",
      "type": "bool_prefix",
      "fields": [
        "author.suggest",
        "title.suggest",
        "title.suggest._2gram",
        "title.suggest._3gram"
      ]
    }
  }
}
```

---

## 🚀 3. Deployment Workflow

1.  **Cluster Ready:** Ensure Elasticsearch is running (Docker recommended).
2.  **Define Schema:** Run the `PUT /book_metadata` command provided above.
3.  **Data Ingestion:**
    ```bash
    npm install
    node import-data.js
    ```
4.  **Health Check:** `GET /book_metadata/_count` to verify document synchronization.

---

## ✅ Feature Checklist

- [x] **Search-as-you-type** (Sub-100ms latency)
- [x] **Fuzzy Logic** (Handles typos gracefully)
- [x] **Multilingual Support** (Custom Analyzer with asciifolding)
- [x] **Metadata Filtering** (ISBN, Categories, Authors)
- [x] **No-Cache Ready** (For benchmark accuracy)

---
<div align="center">
  <sub>Data Foundation for the Future of Search</sub>
</div>

