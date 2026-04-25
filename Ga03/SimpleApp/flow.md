# 🔄 System Interaction Flow

This document details the end-to-end interaction flow between the **Frontend UI**, **Backend API**, and **Elasticsearch Database** within the Book Search Engine.

---

## 🏗️ Architectural Overview

The system operates on a Request-Response cycle optimized for low-latency search. The primary objective is to deliver sub-100ms search results while bypassing cache layers for accurate performance benchmarking.

```mermaid
sequenceDiagram
    participant FE as Frontend (React/Vite)
    participant BE as Backend (Node/Express)
    participant ES as Database (Elasticsearch)

    Note over FE, ES: Search Flow (Query Phase)
    FE->>BE: GET /api/v1/books/search?q="harry"
    BE->>BE: Construct Query DSL (Multi-match + Fuzzy)
    BE->>ES: POST /book_metadata/_search?request_cache=false
    ES-->>BE: Results + metadata + "took" metric
    BE->>BE: Process results & highlight matches
    BE-->>FE: JSON (took, total, results)
    FE->>FE: Render results & display performance

    Note over FE, ES: Suggestion Flow (Real-time)
    FE->>BE: GET /api/v1/books/suggest?q="ha"
    BE->>ES: POST /book_metadata/_search (search_as_you_type)
    ES-->>BE: Title & Author suggestions
    BE-->>FE: JSON (suggestions)
```

---

## 🛠️ Detailed Interaction Steps

### 1. Data Ingestion (Setup Phase)
Before the search flows can occur, the data must be prepared:
1.  **Schema Definition:** The `DB/README.md` mapping is applied to Elasticsearch.
2.  **Import Script:** `import-data.js` reads `books.json` and pushes records to the `book_metadata` index via the Bulk API.
3.  **Analyzer Processing:** The `book_content_analyzer` (ICU) tokenizes and normalizes the text for multilingual support.

### 2. Search Execution Flow
When a user types in the search bar and submits (or after debounce):
1.  **Frontend:** Collects the search string and sends an Axios request to the Backend.
2.  **Backend:** 
    -   Intercepts the request.
    -   Builds an Elasticsearch **Multi-match Query**.
    -   Applies **Boosting** (e.g., Title matches are 3x more relevant than description matches).
    -   Enables **Fuzziness** to handle typos.
    -   Enforces `request_cache=false`.
3.  **Elasticsearch:** Executes the search against the inverted index, calculates relevancy scores, and identifies highlights.
4.  **Backend:** Returns the results along with the `took` metric (internal ES execution time).
5.  **Frontend:** Calculates the total round-trip latency and renders the book cards.

### 3. Autocomplete (Type-ahead) Flow
To maintain a fluid experience:
1.  **Debounce:** The Frontend waits for 300ms of inactivity before sending a suggestion request.
2.  **Prefix Query:** The Backend uses the `search_as_you_type` field type to perform instant prefix matching.
3.  **Minimal Response:** Only the most relevant titles and authors are returned to minimize payload size.

---

## ⚡ Performance & Caching Policies

To ensure that every search is a "raw" test of the engine's power:

-   **Elasticsearch Caching:** Specifically disabled via the `request_cache=false` parameter in every query.
-   **HTTP Caching:** The Backend adds `Cache-Control: no-store` headers to ensure the browser does not cache API responses.
-   **Monitoring:** The Frontend explicitly differentiates between **Engine Time** (from ES) and **Total Time** (from the browser's perspective).

---
<div align="center">
  <sub>Optimized for Speed, Engineered for Precision</sub>
</div>
