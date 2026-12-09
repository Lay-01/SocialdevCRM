# syntax=docker/dockerfile:1

# Stage 1: build the Vite client
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: runtime — API server + built client, served from one origin
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN npm ci --prefix server --omit=dev && mkdir -p /app/server/data
COPY server/src ./server/src
COPY --from=client-build /app/client/dist ./client/dist
# The platform injects PORT (Render/Railway/Fly); server/src/config/env.js reads it.
CMD ["node", "server/src/index.js"]
