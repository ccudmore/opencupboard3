# syntax=docker/dockerfile:1

# Match CI. For fully reproducible builds, pin the digest as well:
#   docker buildx imagetools inspect node:24-alpine   -> node:24-alpine@sha256:<digest>
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
# Pick up Alpine security fixes released since the node image was built (the image scan fails
# on fixed HIGH/CRITICAL findings, e.g. busybox), then add what the Prisma CLI (db push) needs.
# The layer cache only looks at this command's text, not at what the Alpine mirrors now hold, so an
# old cached layer would keep the old packages. CI passes a value that changes weekly (APK_REFRESH),
# which makes this layer rebuild and fetch the newest fixes.
ARG APK_REFRESH=none
RUN echo "Alpine package refresh: ${APK_REFRESH}" \
 && apk upgrade --no-cache \
 && apk add --no-cache openssl

# --- All dependencies (incl. dev) + Prisma client generation ---
FROM base AS deps
# Lockfile is required so `npm ci` installs exactly what you tested
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN --mount=type=cache,target=/root/.npm npm ci
RUN npx prisma generate

# --- Build the SvelteKit app ---
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/prisma ./prisma
COPY . .
RUN BETTER_AUTH_SECRET=build-time-placeholder-build-time-placeholder \
    BETTER_AUTH_URL=http://localhost:3000 \
    DATABASE_URL=postgresql://ci:ci@localhost:5432/ci \
    npm run build

# --- Runtime dependencies (devDependencies omitted; some tooling such as
#     vite, prisma and tsx still installs because better-auth and
#     @prisma/client declare them as peer dependencies) ---
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

# --- Production image ---
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    PATH="/app/node_modules/.bin:${PATH}"

# npm/npx/corepack aren't needed at runtime. Removing them drops npm's bundled
# dependencies (brace-expansion, undici, ...) and shrinks the attack surface.
# Must run as root, so it stays before USER node.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
 && chown node:node /app

COPY --from=build     --chown=node:node /app/build ./build
COPY --from=build     --chown=node:node /app/package.json ./
COPY --from=build     --chown=node:node /app/prisma.config.ts ./
COPY --from=build     --chown=node:node /app/src/lib/geocodeLookup.ts ./src/lib/geocodeLookup.ts
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
# Schema, seed script and generated client (used by the db-push service)
COPY --from=deps      --chown=node:node /app/prisma ./prisma

USER node
EXPOSE 3000

# 127.0.0.1, not localhost: Alpine resolves localhost to ::1 first
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3000}/healthz" || exit 1

CMD ["node", "build"]
