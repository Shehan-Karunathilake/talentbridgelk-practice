# ==========================================
# Stage 01 - Build React frontend
# ==========================================

FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --include=dev --include=optional --no-audit --no-fund

COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public

# PUBLIC frontend configuration only.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_API_URL=/

RUN npm run build


# ==========================================
# Stage 02 - Serve production build
# ==========================================

FROM nginx/nginx-unprivileged:1.30.6-alpine

COPY --from=build /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080