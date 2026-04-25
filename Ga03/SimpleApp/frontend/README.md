# 🎨 Book Search Engine - Frontend UI

<p align="left">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind">
</p>

A premium, metadata-focused search interface designed for fluid interactions and high-performance monitoring.

![UI Mockup](/C:/Users/LAPTOPBKU.COM/.gemini/antigravity/brain/b8630d35-3600-441a-aa45-09869acb6564/book_search_engine_ui_mockup_1777113478596.png)

---

## 🌟 1. Core UX Features

### 🔍 Intelligent Metadata Search
*   **Universal Search Bar:** Deep search across titles, authors, and ISBNs.
*   **Instant Suggestions:** Real-time feedback for both book titles and authors.
*   **Optimized Debouncing:** 300ms logic to ensure a smooth, lag-free experience.

### 📚 Metadata-Rich Results
*   **Comprehensive Cards:** Each result displays the title, author, ISBN, and categories.
*   **Relevancy Ranking:** Dynamic sorting based on Elasticsearch scoring.
*   **Visual Highlights:** Real-time highlighting of search terms within the results.

### ⚡ Performance Dashboard
*   **Raw Latency Metrics:** Direct display of the Elasticsearch `took` time.
*   **Round-trip Monitoring:** End-to-end request tracking for performance audits.
*   **Live Inventory:** Real-time total record count for current search parameters.

---

## 🛠️ 2. Technology Stack

- **Framework:** React.js (Vite)
- **Styling:** Tailwind CSS / Modern Glassmorphism
- **API Client:** Axios
- **State:** React Hooks & Context API

---

## 🔌 3. Configuration

The frontend communicates with the API via environment variables:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

---

## 📁 4. Project Blueprint

```plaintext
/src
  ├── components/   # UI components (SearchBar, MetadataCard, PerformanceMetrics)
  ├── hooks/        # Custom search & debounce logic
  ├── services/     # API service definitions
  ├── assets/       # Styles & Static Media
  └── App.jsx       # Main Entry Point
```

---

## 🚀 5. Launch Pad

1.  **Dependency Installation:**
    ```bash
    npm install
    ```
2.  **Dev Server Launch:**
    ```bash
    npm run dev
    ```
    UI will be available at `http://localhost:3000`.

---
<div align="center">
  <sub>Crafted for an Unparalleled Metadata Search Experience</sub>
</div>
