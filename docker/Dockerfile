# One Dockerfile, three targets: `dev`, `docs`, `runtime`. The other stages (`supercronic`, `build`, `docs-build`) are internal.
#
# `runtime` is LAST, so a bare `docker build -f docker/Dockerfile .` produces the image that ships.
# Every other target is named: `--target dev` or `--target docs`.
# Why each stage is shaped this way: docs/operate/ways-to-deploy/docker-server.md#why-the-image-is-shaped-this-way

# ────────────────────────────────────────────────────────────────────────────────────────────────
# supercronic: the job scheduler, built from source. Not a target on its own; `dev` and `runtime` copy it.
# Built here, on a current Go toolchain, because the upstream release binaries embed the Go standard
# library they were compiled with and that one carries fixable CVEs, which turns the image scan red.
# The source build is permanent. `docker/Dockerfile.backup` builds its own copy: bump both together.
# https://github.com/aptible/supercronic
# ────────────────────────────────────────────────────────────────────────────────────────────────
FROM docker.io/library/golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS supercronic

# The release to build and the SHA-256 of its source tarball (one digest for every CPU). Bump both together.
# Also bump `SUPERCRONIC_VERSION` and its SHA-256 in `docker/Dockerfile.backup`.
ARG SUPERCRONIC_VERSION=v0.2.51
ARG SUPERCRONIC_SOURCE_SHA256=0aa17d5a4ace02fb744bc8336781250835e1d0b215737765de9c08b1d560b69e

# Download, verify, build. A tarball that does not match the digest fails the build.
#   GOTOOLCHAIN=local   never fetch another Go version: the one in this image is the one that is pinned.
#   CGO_ENABLED=0       a static binary, so the same file runs on the Debian `dev` and the Alpine `runtime`.
#   -trimpath -s -w     no build paths, no symbol tables: smaller, reproducible.
#   -X main.Version     what `supercronic -version` prints (upstream's build.sh sets it the same way).
# Go modules are fetched through the module proxy and checked against the source's own go.sum.
# https://pkg.go.dev/cmd/go#hdr-Compile_packages_and_dependencies
WORKDIR /src
RUN set -eu; \
    wget -q -O /tmp/supercronic.tar.gz "https://github.com/aptible/supercronic/archive/refs/tags/${SUPERCRONIC_VERSION}.tar.gz"; \
    echo "${SUPERCRONIC_SOURCE_SHA256}  /tmp/supercronic.tar.gz" > /tmp/supercronic.sha256; \
    sha256sum -c /tmp/supercronic.sha256; \
    tar -xzf /tmp/supercronic.tar.gz -C /src --strip-components=1; \
    GOTOOLCHAIN=local CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -X main.Version=${SUPERCRONIC_VERSION}" -o /usr/local/bin/supercronic .

# ────────────────────────────────────────────────────────────────────────────────────────────────
# dev: the development image and the one `npm run complete` runs in (CI `container-gate`).
# Debian (glibc), because the baked `mongod` cannot load on musl. Compose bind-mounts the tree over it.
# ────────────────────────────────────────────────────────────────────────────────────────────────
# `tag@sha256:digest`: the digest is what is pulled, the tag is a label that Dependabot moves with it.
# https://docs.docker.com/reference/dockerfile/#from
FROM docker.io/library/node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS dev

# bash, because Debian's `/bin/sh` is dash and has no `pipefail`: a failing left side of a pipe fails the build.
# https://docs.docker.com/reference/dockerfile/#shell
SHELL ["/bin/bash", "-o", "pipefail", "-c"]

WORKDIR /app

# The glob matches only when the browser module is in the tree (the Dockerfile itself keeps the COPY valid).
COPY docker/Dockerfile src/modules/browse[r]/module.yaml /tmp/flags/

# `libcurl4` for the baked `mongod`, `git` for the `local/comment-links` lint rule (`git ls-files`), and Chromium
# with its font for puppeteer (PDFs) only when the browser module is here. `--no-install-recommends` keeps the
# layer small. The `.git` itself is not in the build context: CI mounts it read-only when it runs the image.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libcurl4 \
    git \
    && if [ -f /tmp/flags/module.yaml ]; then \
    apt-get install -y --no-install-recommends chromium fonts-freefont-ttf; \
    fi \
    && rm -rf /var/lib/apt/lists/*

# supercronic, for the compose `cron` service: the same binary as production, from the `supercronic` stage.
COPY --from=supercronic /usr/local/bin/supercronic /usr/local/bin/supercronic

# Where puppeteer-core looks for the browser. Its own fallback is Alpine's path, which Debian lacks.
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Manifests first, so the install layer is reused whenever the lockfile did not move. The scripts wait:
# the root `postinstall` bundles and generates from `scripts/`, `shared/` and `src/modules/*/*.yaml`.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# The whole context. The compose bind mount overlays this copy at run time, so what lasts is the
# populated `/app/node_modules` volume. `.dockerignore` keeps node_modules, `.git`, `.env` and `tmp/` out.
COPY . .

# What `npm ci` would have run with scripts on: the dependencies' own install scripts (`npm rebuild`:
# esbuild, swc, the file watcher), then the root `postinstall`. Then the lockfile stamp, in the form
# `docker/ensure-deps.sh` checks, so a fresh `/app/node_modules` volume is not reinstalled by the compose
# services' own run of that script.
RUN npm rebuild && npm run postinstall \
    && sha256sum package-lock.json | cut -d ' ' -f 1 > node_modules/.package-lock.sha256

# Bakes a `mongod` in, so the suite (mongodb-memory-server) needs no network. `MONGOMS_DOWNLOAD_DIR` is
# the library's binary cache; set here it persists into the container, so no download at test time.
# https://typegoose.github.io/mongodb-memory-server/docs/guides/configuring-mms
ENV MONGOMS_DOWNLOAD_DIR=/opt/mongodb-binaries
RUN node -e "require('mongodb-memory-server').MongoMemoryServer.create().then((server) => server.stop())"

# Documentation only; compose publishes the port.
EXPOSE 3000

# ────────────────────────────────────────────────────────────────────────────────────────────────
# build: installs everything and is the type-check gate. Not a target on its own.
# Alpine: no test runs here, so no `mongod`, so no glibc.
# ────────────────────────────────────────────────────────────────────────────────────────────────
FROM docker.io/library/node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build

WORKDIR /app

# Manifests first, so this layer is reused whenever the lockfile did not move.
COPY package.json package-lock.json ./

# `npm ci`: exactly the lockfile, never rewrites it. Dev dependencies are the gate's tools.
# `--ignore-scripts`: postinstall needs `scripts/` and `shared/`, which are not copied yet.
RUN npm ci --ignore-scripts

# `.dockerignore` keeps node_modules, `.git`, `.env` and `tmp/` out.
COPY . .

# postinstall bundles the contracts and generates the typed client; `ts-check` then refuses the build
# on a type error. Not lint (needs `.git`) and not the tests (they need Mongo, Redis, RabbitMQ).
RUN npm run postinstall && npm run ts-check

# Test code, test builders and a module's test cases (`cases/`) are not part of what runs. Deleted after
# the gate type-checked them and before `runtime` copies `src/`. `-prune`: do not descend into a `tests/`
# it is about to remove.
RUN find src -type d -name tests -prune -exec rm -rf {} + \
    && find src -type f -name factories.ts -delete \
    && find src/modules -mindepth 2 -maxdepth 2 -type d -name cases -prune -exec rm -rf {} +

# ────────────────────────────────────────────────────────────────────────────────────────────────
# docs-build: the VitePress site, built on top of `build`. Not a target on its own.
# ────────────────────────────────────────────────────────────────────────────────────────────────
FROM build AS docs-build

# `lastUpdated: true` in docs/.vitepress/config.ts runs `git log` per page, so this stage needs the
# git binary and the repository's history. Neither reaches the final `docs` image.
RUN apk add --no-cache git

# The history arrives as a NAMED build context, `gitdir`, because the build context itself leaves
# `.git` out (`.dockerignore`). It is mounted read-only for this one step and never copied into a layer:
#   docker build -f docker/Dockerfile --target docs --build-context gitdir=.git .
# (compose passes it as `additional_contexts`). `safe.directory`: the mount belongs to the host user,
# the step runs as root, and git >= 2.35.2 refuses that as "dubious ownership".
# https://docs.docker.com/build/concepts/context/#named-contexts
# https://docs.docker.com/reference/dockerfile/#run---mount
RUN --mount=type=bind,from=gitdir,target=/app/.git,readonly \
    git config --global --add safe.directory /app \
    && npm run docs:build

# ────────────────────────────────────────────────────────────────────────────────────────────────
# docs: the documentation site served by nginx (compose profile `docs`).
# ────────────────────────────────────────────────────────────────────────────────────────────────
# `alpine-slim`: nginx without the xslt, geoip and image-filter modules, so libxslt and its CVEs are not in the image.
FROM docker.io/library/nginx:1.31.11-alpine-slim@sha256:16e1ee2677b0d3bd86f318c5d92e53e77fd84ee60a51313f712b805367059865 AS docs

# `apk upgrade` stays for good: it pulls the Alpine fixes published since the pinned tag was built.
# Not given `APK_REFRESH` like `runtime`: `docker/deploy.sh` never builds this stage.
RUN apk upgrade --no-cache \
    && rm -rf /usr/share/nginx/html/*

COPY --from=docs-build /app/docs/.vitepress/dist /usr/share/nginx/html

# Cache headers and the fallback rules.
COPY docker/nginx.docs.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

# ────────────────────────────────────────────────────────────────────────────────────────────────
# runtime: what ships. Production dependencies, the type-checked source, `node` as the user.
# Last stage on purpose: it is what a build without `--target` produces.
# ────────────────────────────────────────────────────────────────────────────────────────────────
FROM docker.io/library/node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runtime

# Chromium (~200 MB) ships only where the browser module does.
# The glob matches only when the browser module is in the tree (the Dockerfile itself keeps the COPY valid).
COPY docker/Dockerfile src/modules/browse[r]/module.yaml /tmp/flags/

WORKDIR /app

# `apk upgrade` stays for good: it pulls the Alpine fixes (zlib, openssl) published since the pinned
# Node tag was built. `APK_REFRESH` is a cache key only (`docker/deploy.sh` sets it to the ISO week):
# a new value re-runs this layer, so a long-lived server picks up a week's fixes without re-pinning.
# `dumb-init` is PID 1 so SIGTERM reaches Node and `src/serve.ts` can shut down gracefully.
ARG APK_REFRESH=unset
RUN echo "apk refresh: ${APK_REFRESH}" \
    && apk upgrade --no-cache \
    && apk add --no-cache dumb-init \
    && if [ -f /tmp/flags/module.yaml ]; then \
    apk add --no-cache chromium nss freetype harfbuzz ca-certificates ttf-freefont; \
    fi

# supercronic, the scheduler the compose `cron` service runs against this same image.
COPY --from=supercronic /usr/local/bin/supercronic /usr/local/bin/supercronic

# Where puppeteer-core looks for the browser (Alpine's binary name).
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# A deployment: no stack traces in errors, no development-only express work.
ENV NODE_ENV=production

COPY package.json package-lock.json ./

# `--omit=dev` (~200 MB instead of ~1.4 GB) and `--ignore-scripts` (no transitive install-time code).
# npm, npx, corepack and yarn go in the SAME layer, or a later RUN would leave them in the one below:
# nothing here starts through them (`node --import tsx`), and they are CVE surface.
RUN npm ci --omit=dev --ignore-scripts \
    && rm -rf /root/.npm /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
        /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
        /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-v*

# What something reads at run time, copied from `build` so what ships is what was type-checked.
# No `--chown`: the code is root-owned, so `node` can read it and cannot rewrite it.
#   src/            the application (with each module's own templates)
#   api.generated/  generated types and zod schemas, imported as @api/*
#   shared/         the EJS layout partials and the contract fragments
#   scripts/        the entry wrapper, flag reader and `tool` dispatcher, the deploy-time `db` scripts
#                   (file by file), and `ops/` whole (the cron jobs and the one-file tools)
#   public/         express.static root
COPY --from=build /app/src ./src
COPY --from=build /app/api.generated ./api.generated
COPY --from=build /app/shared ./shared
COPY --from=build /app/scripts/run-script.ts /app/scripts/cli.ts /app/scripts/tool.ts ./scripts/
COPY --from=build /app/scripts/db/index-sync.ts \
    /app/scripts/db/sync-indexes.ts /app/scripts/db/cache-clear.ts \
    /app/scripts/db/sync-media.ts ./scripts/db/
COPY --from=build /app/scripts/ops ./scripts/ops
COPY --from=build /app/public ./public
COPY --from=build /app/tsconfig.json ./

# The quarantine and the stored files land here (promoted images are in the media
# bucket). Each must exist and belong to `node` BEFORE its volume is mounted over it
# (compose.production.yaml mounts one on each); `public/images` stays for a deployment on the local driver.
RUN mkdir -p public/images tmp/storage tmp/quarantine \
    && chown -R node:node public/images tmp/storage tmp/quarantine

# Drop root: the `node` user (uid 1000) ships with the base image. Everything above needs root.
USER node

# Documentation only; the app binds NODE_PORT.
EXPOSE 3000

# No HEALTHCHECK here on purpose: Podman builds OCI images by default and OCI drops it, so the one
# definition lives in `compose.production.yaml` (`app`, `worker`, `worker-heavy` and `cron`), which both engines read.
# Outside compose, give the platform the same probe: `GET /livez`. docs/operate/health-checks.md

ENTRYPOINT ["dumb-init", "--"]

# `npm start`, spelled out (no npm here). `--import tsx` loads tsx inside the one node process, from
# the working directory, so every command runs from /app. https://tsx.is/node#nodejs-import
# One process per container: scale with orchestrator replicas.
CMD ["node", "--import", "tsx", "src/main.ts"]
