# Image multi-étapes RJS Forecast (API + site de production, Node 22, utilisateur non-root)
# Build : docker build -t rjs-forecast:latest .
# API   : docker run -p 3410:3410 --env-file deploy/site.env rjs-forecast:latest
# Site  : docker run -p 4300:4300 -e SOCLE_API_UPSTREAMS=http://api1:3410,http://api2:3410 rjs-forecast:latest node scripts/site-server.mjs

FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY web/package.json web/package-lock.json ./web/
RUN npm ci && npm ci --prefix web

COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    SOCLE_USE_MANIFEST=1 \
    SOCLE_LOG_JSON=1 \
    SOCLE_HOST=0.0.0.0

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/api/src ./api/src
COPY --from=builder /app/api/scripts ./api/scripts
COPY --from=builder /app/api/generated ./api/generated
COPY --from=builder /app/base-de-donnees ./base-de-donnees
COPY --from=builder /app/m_moteur ./m_moteur
COPY --from=builder /app/f_moteur ./f_moteur
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/scripts/site-server.mjs ./scripts/site-server.mjs
COPY --from=builder /app/scripts/deploy-check.mjs ./scripts/deploy-check.mjs
COPY --from=builder /app/web/dist/web/browser ./web/dist/web/browser

RUN chown -R node:node /app
USER node

EXPOSE 3410 4300
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.J1_API_PORT || 3410) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "api/src/server.mjs"]
