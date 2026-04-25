# 🐳 Docker Deployment Guide

This guide provides instructions on how to deploy the entire Book Search Engine stack using Docker and Docker Compose. This ensures environment consistency across different systems.

---

## 🏗️ Docker Architecture

The system is orchestrated into three primary containers:

1.  **`elasticsearch`**: The search engine (Single-node configuration).
2.  **`backend`**: Node.js RESTful API service.
3.  **`frontend`**: Modern Web UI.

---

## 🚀 Quick Start

### Step 1: Preparation
Ensure you have `docker-compose.yml` in the root directory of the project.

### Step 2: Launch the System
Open your terminal in the project root and run:
```bash
docker-compose up -d
```
*The `-d` flag runs the containers in detached mode (background).*

### Step 3: Verify Status
Wait approximately 30-60 seconds for Elasticsearch to initialize completely. Verify the status:
```bash
docker-compose ps
```

---

## 📥 Initial Data Import

Once the containers are running, you must seed the Elasticsearch index with the book metadata. You can do this from within the backend container:

```bash
# Run the import script inside the backend container
docker-compose exec backend node scripts/import-data.js
```

---

## 🔗 Access Information

| Service | URL | Description |
| :--- | :--- | :--- |
| **Frontend UI** | [http://localhost:3000](http://localhost:3000) | Main search interface |
| **Backend API** | [http://localhost:5000](http://localhost:5000) | REST API endpoints |
| **Elasticsearch** | [http://localhost:9200](http://localhost:9200) | Search engine core |

---

## 🛠️ Useful Commands

**View Backend Logs:**
```bash
docker-compose logs -f backend
```

**Stop and Remove System:**
```bash
docker-compose down
```

**Complete Reset (Delete Data Volumes):**
```bash
docker-compose down -v
```

---

## ⚠️ Important Notes

- **Memory (RAM):** Elasticsearch requires at least **2GB of RAM** to run reliably. Ensure your Docker Desktop/Engine has sufficient resources allocated.
- **Environment Variables:** Ensure `.env` files within subdirectories point to the Docker service names (e.g., `ELASTICSEARCH_URL=http://elasticsearch:9200`) instead of `localhost`.
- **No-Cache Policy:** Running in Docker does not affect the "No-Cache" requirement. The `request_cache: false` setting in the application code remains active.