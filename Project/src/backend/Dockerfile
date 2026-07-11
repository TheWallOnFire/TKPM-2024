# Stage 1: Build & conditionally Run Tests
FROM node:22-alpine AS tester

# Declare the ARG before using it
ARG PROJECT_ENV=DEVELOPMENT

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Run linting and unit tests only if PROJECT_ENV is DEVELOPMENT
# This prevents broken code from being built into a dev image,
# but skips tests during production builds for speed.
RUN if [ "$PROJECT_ENV" = "DEVELOPMENT" ]; then \
      echo "DEVELOPMENT mode detected. Running tests..." && \
      npm run lint && npm run test; \
    else \
      echo "RELEASE mode detected. Skipping tests..."; \
    fi

# Stage 2: Final Image
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate

EXPOSE 5000

# The CMD is overridden in docker-compose.yml depending on whether 
# this container is used for the backend API or the worker.
CMD ["node", "src/app.js"]
