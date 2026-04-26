<div align="center">

# 📚 Book Search Engine

**A high-performance metadata search platform powered by Elasticsearch.**

![Book Search Engine UI Mockup](/C:/Users/LAPTOPBKU.COM/.gemini/antigravity/brain/b8630d35-3600-441a-aa45-09869acb6564/book_search_engine_ui_mockup_1777113478596.png)

<p align="center">
  <img src="https://img.shields.io/badge/Elasticsearch-8.10.0-005571?style=for-the-badge&logo=elasticsearch&logoColor=white" alt="Elasticsearch">
  <img src="https://img.shields.io/badge/Node.js-v18+-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker">
</p>

---

</div>

## 🌟 Project Overview

This project implements a professional search architecture designed for speed and precision in managing book metadata. It leverages advanced **Elasticsearch** features like custom analyzers, fuzzy matching, and real-time suggestions to provide a seamless search experience across titles, authors, ISBNs, and categories.

The system is optimized for benchmarking, maintaining a "raw performance" profile by disabling internal caching to demonstrate the engine's true capabilities.

---

## ✨ Key Features

| Feature | Description |
| :--- | :--- |
| 🔍 **Metadata Deep Search** | Instant search across titles, authors, and descriptions with sub-millisecond response. |
| ⌨️ **Type-ahead Suggestions** | Real-time title and author suggestions as you type. |
| 🧠 **Intelligent Fuzzy Matching** | Robust handling of typos and variations (e.g., "Hary Poter" → "Harry Potter"). |
| 🏷️ **Categorical Filtering** | Advanced indexing for categories, genres, and ISBN identifiers. |
| 🖍️ **Rich Highlighting** | Dynamic visual feedback highlighting matched keywords in search results. |
| ⚡ **No-Cache Benchmarking** | Enforced `request_cache=false` to measure raw engine processing time. |

---

## 🏗 System Architecture

The project is structured as a modular 3-tier system:

1.  **🗄️ Database (Elasticsearch):** Optimized indexing with ICU analyzers for high-accuracy text processing.
2.  **⚙️ Backend (Node.js/Express):** Robust API layer handling Query DSL construction and enforcing performance policies.
3.  **🖥️ Frontend (React/Vite):** A premium UI featuring debounced input, metadata-rich results, and real-time latency metrics.

### 📁 Project Directory
```plaintext
.
├── DB/               # Elasticsearch Index, Mapping, and Import scripts
├── backend/          # Node.js API server & Elasticsearch logic
├── frontend/         # Web UI (React/Vite)
├── docker.md         # Detailed Docker deployment guide
└── docker-compose.yml # Orchestration for the entire stack
```

---

## 🚀 Getting Started

### Prerequisites
*   **Docker & Docker Compose** (Highly Recommended)
*   **Node.js** (v18+)

### 🐳 Quick Start (Docker)

This is the fastest way to get the entire stack running:

1.  **Start the System:**
    ```bash
    docker-compose up -d --build
    ```
    *This builds and starts the Frontend, Backend, and Elasticsearch.*

2.  **Seed the Search Engine:**
    ```bash
    docker-compose exec backend node scripts/import-data.js
    ```
    *This creates the index and imports the book metadata.*

3.  **Explore:**
    - **Frontend UI:** [http://localhost:3000](http://localhost:3000)
    - **Backend API:** [http://localhost:5000/health](http://localhost:5000/health)

---

### 💻 Local Development (Optional)

If you prefer to run services individually without Docker, you will need **Yarn** installed.

1.  **Elasticsearch:** Ensure an instance is running at `http://localhost:9200`.
2.  **Run:** `yarn install` followed by `yarn dev`.
3.  **Seed Data:** `cd backend && node scripts/import-data.js`.

> [!TIP]
> Use `docker-compose down` to stop and clean up the containerized environment.

---

## ⏱ Performance Benchmarking

The system is specifically designed to measure raw search performance:
- **Server Side:** Every request includes `request_cache=false`.
- **Client Side:** The UI displays the `took` metric (internal ES time) and total round-trip latency.

---

## 🛠 Deployment

For full containerization and production-ready setups, please refer to the [Docker Deployment Guide](docker.md). For a deep dive into how the components interact, see the [System Interaction Flow](flow.md).

<div align="center">
  <sub>Built with ❤️ for Metadata Search Enthusiasts</sub>
</div>
