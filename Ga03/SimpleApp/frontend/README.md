# 🎨 Book Search Engine - Frontend UI

<p align="left">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind">
</p>

A premium, responsive search interface designed for fluid interactions and transparent performance monitoring.

![UI Mockup](file:///C:/Users/LAPTOPBKU.COM/.gemini/antigravity/brain/b8630d35-3600-441a-aa45-09869acb6564/book_search_engine_ui_mockup_1777113478596.png)

---

## 🌟 1. Core UX Features

### 🔍 Intelligent Search Bar
*   **Type-ahead:** Instant results as you type.
*   **Optimized Debouncing:** 300ms delay to balance UX responsiveness and server load.
*   **Aria-compliant:** Full keyboard navigation for accessibility.

### 📚 Rich Visual Results
*   **Relevancy Scoring:** Automatically sorted by Elasticsearch `_score`.
*   **Keyword Highlighting:** Matches are visually distinct within titles and descriptions.
*   **Adaptive Layout:** Responsive grid for book cards including metadata and covers.

### ⚡ Live Performance Metrics
*   **ES Took:** Raw processing time from the engine.
*   **Total Latency:** Real-world end-to-end round trip time.
*   **Inventory Tracking:** Live count of matching records.

---

## 🛠️ 2. Technology Stack

- **Framework:** React.js (Vite)
- **Styling:** Vanilla CSS / Tailwind CSS
- **API Client:** Axios (Custom Instance)
- **State:** Functional Components & Hooks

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
  ├── components/   # Modular UI (SearchBar, BookCard, MetricDisplay)
  ├── hooks/        # Search logic & Debounce utilities
  ├── services/     # API abstraction layer
  ├── assets/       # Global styles & Media
  └── App.jsx       # Application Gateway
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
  <sub>Crafted for an Unparalleled Search Experience</sub>
</div>
