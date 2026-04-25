# 🚀 Book Search Service - Backend API

<p align="left">
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/Elasticsearch-005571?style=for-the-badge&logo=elasticsearch&logoColor=white" alt="Elasticsearch">
</p>

The backend acts as the high-performance orchestration layer between the frontend and Elasticsearch. It constructs complex **Query DSL** to search across book metadata fields including titles, authors, and ISBNs.

---

## 🏗️ Service Architecture

```mermaid
graph TD
    A[Frontend Client] -->|HTTP/JSON| B[Express API Server]
    B -->|Query DSL| C[Elasticsearch Cluster]
    C -->|Results + Metrics| B
    B -->|Processed Response| A
    style B fill:#f9f,stroke:#333,stroke-width:2px
    style C fill:#005571,stroke:#fff,stroke-width:2px,color:#fff
```

---

## 🛣️ API Reference

All requests and responses use `application/json`.

### 1. Metadata Deep Search
`GET /api/v1/books/search`

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `q` | `string` | Keywords for titles, authors, and descriptions. |

**Example Response:**
```json
{
  "took": 15,
  "total": 120,
  "results": [
    {
      "id": "1",
      "title": "Harry Potter",
      "author": "J.K. Rowling",
      "highlight": "...character <strong>Harry</strong>...",
      "score": 12.5
    }
  ]
}
```

### 2. Instant Suggestions
`GET /api/v1/books/suggest`

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `q` | `string` | Partial keyword for instant title/author suggestions. |

### 3. Comprehensive Metadata
`GET /api/v1/books/:id`

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Unique identifier to fetch full book metadata. |

---

## ⚙️ Performance Enforcement: "No Cache" Policy

To ensure raw engine performance is measured, the backend implements:

1.  **Elasticsearch Policy:** Appends `?request_cache=false` to every outgoing query.
2.  **API Policy:** Returns `Cache-Control: no-store, no-cache, must-revalidate` headers to prevent intermediary caching.

---

## 🏃 Quick Setup

1.  **Install Dependencies:**
    ```bash
    npm install
    ```
2.  **Environment Setup:**
    Create a `.env` file:
    ```env
    ELASTICSEARCH_URL=http://localhost:9200
    PORT=5000
    ```
3.  **Start the Engine:**
    ```bash
    npm start
    ```

---

## 🛡️ Error Protocol

| Status Code | Reason |
| :--- | :--- |
| `404` | Resource not found (Invalid Book ID). |
| `500` | Elasticsearch connection failure or query error. |
| `Timeout` | ES failed to respond within 5,000ms. |

---
<div align="center">
  <sub>Orchestrated for Speed & Precision</sub>
</div>
