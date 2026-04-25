<div align="center">

# 📚 Book Search Engine

**A modern, high-performance search experience powered by Elasticsearch.**

![Book Search Engine UI Mockup](file:///C:/Users/LAPTOPBKU.COM/.gemini/antigravity/brain/b8630d35-3600-441a-aa45-09869acb6564/book_search_engine_ui_mockup_1777113478596.png)

<p align="center">
  <img src="https://img.shields.io/badge/Elasticsearch-8.10.0-005571?style=for-the-badge&logo=elasticsearch&logoColor=white" alt="Elasticsearch">
  <img src="https://img.shields.io/badge/Node.js-v18+-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker">
</p>

---

</div>

## 🌟 Project Overview

### 🇬🇧 English
This project showcases a professional search architecture built for speed and precision. It leverages advanced **Elasticsearch** features like custom analyzers, fuzzy matching, and real-time suggestions, all while maintaining a "raw performance" profile by disabling internal caching for benchmarking.

### 🇻🇳 Tiếng Việt
Dự án này trình bày một kiến trúc tìm kiếm chuyên nghiệp được xây dựng để đạt tốc độ và độ chính xác tối ưu. Hệ thống tận dụng các tính năng nâng cao của **Elasticsearch** như bộ phân tích tùy chỉnh (analyzers), so khớp mờ (fuzzy matching) và gợi ý thời gian thực (real-time suggestions), đồng thời duy trì hồ sơ "hiệu năng thuần" bằng cách tắt bộ nhớ đệm nội bộ để phục vụ mục đích đo lường (benchmarking).

---

## ✨ Key Features

| Feature | Description |
| :--- | :--- |
| 🔍 **Full-text Search** | Search through vast libraries of titles and descriptions with sub-millisecond response times. |
| ⌨️ **Type-ahead (Autocomplete)** | Instant suggestions as you type, powered by `search_as_you_type` mapping. |
| 🧠 **Intelligent Fuzzy Matching** | Robust handling of typos and spelling errors (e.g., "Hary Poter" → "Harry Potter"). |
| 🖍️ **Rich Highlighting** | Dynamic visual feedback by highlighting matching keywords in real-time results. |
| ⚡ **Raw Performance** | Benchmarked with `request_cache=false` to demonstrate the true power of the engine. |

---

## 🏗 System Architecture

The project is structured as a modular 3-tier system:

1.  **🗄️ Database (Elasticsearch):** High-speed indexing with custom ICU analyzers for Vietnamese language support.
2.  **⚙️ Backend (Node.js/Express):** Robust API layer handling Query DSL construction and enforcing performance policies.
3.  **🖥️ Frontend (React/Vite):** A premium, responsive UI featuring debounced input and real-time latency metrics.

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
*   **Docker & Docker Compose** (Recommended)
*   **Node.js** (v18+)

### Quick Launch Sequence

1.  **Initialize the Engine:**
    ```bash
    docker run -p 9200:9200 -e "discovery.type=single-node" -e "xpack.security.enabled=false" elasticsearch:8.10.0
    ```

2.  **Seed the Data:**
    ```bash
    cd DB && npm install && node import-data.js
    ```

3.  **Power Up the API:**
    ```bash
    cd ../backend && npm install && npm start
    ```

4.  **Launch the UI:**
    ```bash
    cd ../frontend && npm install && npm run dev
    ```

> [!TIP]
> Access the application at `http://localhost:3000` once the frontend server is running.

---

## ⏱ Performance Benchmarking

To demonstrate the raw capabilities of the search engine, we bypass standard caching layers:
- **Server Side:** Every request includes `request_cache=false`.
- **Client Side:** The UI displays the `took` metric (internal ES time) and total round-trip latency.

---

## 🛠 Deployment

For full containerization and production-ready setups, please refer to the [Docker Deployment Guide](docker.md).

<div align="center">
  <sub>Built with ❤️ for High-Performance Search Enthusiasts</sub>
</div>
