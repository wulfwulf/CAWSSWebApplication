# Multi-stage build: compile the Vite app, then serve the static output with nginx.
# VITE_* variables are embedded into the JS bundle at build time (Vite convention), so they must
# be passed as build args by whatever composes this image (see backend-api/docs/architecture/env-vars.md).
FROM node:22-alpine AS build
WORKDIR /app

ARG VITE_API_BASE_URL
ARG VITE_KEYCLOAK_URL
ARG VITE_KEYCLOAK_REALM
ARG VITE_KEYCLOAK_CLIENT_ID
ARG VITE_DOCKER_REGISTRY_PUBLIC_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID \
    VITE_DOCKER_REGISTRY_PUBLIC_URL=$VITE_DOCKER_REGISTRY_PUBLIC_URL

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS run
COPY --from=build /app/dist /usr/share/nginx/html
# React Router client-side routing: fall back to index.html for unknown paths. Explicit cache
# headers added 23/09/2026 - without them nginx sends only ETag/Last-Modified (no Cache-Control),
# which lets browsers apply heuristic caching to index.html itself and keep serving a stale HTML
# shell (pointing at the PREVIOUS build's hashed JS/CSS filenames) for a while after a redeploy,
# even across an ordinary reload - a real deploy landed, but the browser never asked for it (traced
# directly: a bug already fixed in the served bundle was still reproducing in the browser). Vite's
# content-hashed filenames make the opposite safe: an asset's content never changes without its
# filename changing, so those can be cached forever.
RUN printf 'server {\n\
    listen 80;\n\
    server_name _;\n\
    root /usr/share/nginx/html;\n\
    location / {\n\
        try_files $uri /index.html;\n\
        add_header Cache-Control "no-cache";\n\
    }\n\
    location /assets/ {\n\
        add_header Cache-Control "public, max-age=31536000, immutable";\n\
    }\n\
}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80
