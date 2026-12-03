FROM node:24-bookworm-slim AS build

WORKDIR /app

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
