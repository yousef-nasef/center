# Stage 1: Build Angular RTL frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Production runtime (Express API + Angular static bundle)
FROM node:20-alpine AS runtime
WORKDIR /app

COPY backend/package*.json ./backend/
RUN npm ci --omit=dev --prefix backend

COPY backend/ ./backend/
COPY --from=frontend-builder /app/frontend/dist/educational-center-frontend/browser ./frontend/dist/educational-center-frontend/browser

RUN mkdir -p backend/uploads/logos

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "backend/src/server.js"]
