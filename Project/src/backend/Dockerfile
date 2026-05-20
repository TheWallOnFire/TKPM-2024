# Stage 1: Build & Run Tests
FROM node:18-alpine AS tester

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Run linting and unit tests. If any of these fail, Docker build will fail.
RUN npm run lint
RUN npm run test

# Stage 2: Final Production Image
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 5000

CMD ["node", "src/app.js"]
