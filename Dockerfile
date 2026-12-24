# Memoria: one Node process, one SQLite file on a volume.
# docker compose up -d, then open http://localhost:3000: the first visit is the setup page.
# Local mode: mount a project's .memoria/ folder and set MEMORIA_DIR to it.
#
# Everything is built once, on the builder's own platform: the code is JavaScript,
# and better-sqlite3 ships its binary for each platform in its package. Only the
# last stage is the target's, and it runs nothing, so arm64 needs no emulation.
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS base
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && mkdir /data

FROM base AS deps
RUN pnpm install --frozen-lockfile --prod

FROM node:24-bookworm-slim
WORKDIR /app
# The image's own name, for the instructions that run it beside a project.
ARG MEMORIA_IMAGE=memoria:latest
ENV MEMORIA_IMAGE=$MEMORIA_IMAGE
ENV NODE_ENV=production \
    DATABASE_URL=/data/memoria.db \
    MIGRATIONS_DIR=/app/drizzle \
    PORT=3000
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/drizzle ./drizzle
COPY --from=build --chown=node:node /data /data
COPY package.json server.js cli.js ./
VOLUME /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/healthz`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
