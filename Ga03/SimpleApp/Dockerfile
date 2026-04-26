# --- Base Stage (Shared dependencies) ---
FROM node:20-alpine AS base
WORKDIR /app

# Enable Corepack for Yarn 4
RUN corepack enable

# Copy workspace configuration and lockfile
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn

# Copy package configurations for all workspaces
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

# Install dependencies for the entire workspace
RUN yarn install

# --- Backend Stage ---
FROM base AS backend
# Copy source code and scripts
COPY backend/ ./backend/
COPY backend/scripts/ ./backend/scripts/

# Set working directory to backend
WORKDIR /app/backend

# Expose backend port
EXPOSE 5000

# Start backend
CMD ["yarn", "start"]

# --- Frontend Build Stage ---
FROM base AS frontend-build
# Build arguments for Vite
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Copy frontend source code
COPY frontend/ ./frontend/

# Set working directory and build
WORKDIR /app/frontend
RUN yarn build

# --- Frontend Stage (Nginx) ---
FROM nginx:stable-alpine AS frontend
# Copy built artifacts from the build stage
COPY --from=frontend-build /app/frontend/dist /usr/share/nginx/html

# Copy custom nginx configuration
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Expose Nginx port
EXPOSE 80

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
