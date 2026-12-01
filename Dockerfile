FROM node:24-bookworm-slim AS build

WORKDIR /app

# Render Mermaid diagrams with Chromium and Chinese fonts in the build stage.
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium fonts-noto-cjk \
    && rm -rf /var/lib/apt/lists/*
ENV MERMAID_CHROMIUM_PATH=/usr/bin/chromium
ENV MERMAID_CHROMIUM_NO_SANDBOX=1

# Cache dependency installation until the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Astro embeds the public site URL in the static output at build time.
ARG SITE_URL
ENV SITE_URL=${SITE_URL}
ENV ASTRO_TELEMETRY_DISABLED=1
RUN --mount=type=secret,id=posts_env,target=/app/.env.production npm run build

FROM nginx:stable-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
