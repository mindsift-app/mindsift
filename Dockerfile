# The two build stages run on the platform of the building machine ($BUILDPLATFORM), whatever platform
# the image is for: the frontend is the same everywhere and Go cross-compiles. A build for several
# platforms therefore checks and builds once; only the binary and the last stage exist per platform.

# ==============================================================================
# Stage 1: Frontend Check & Build (Cached npm dependencies layer)
# ==============================================================================
# Node: the active LTS line, pinned to a release that was out for two weeks when it was chosen, or to a
# security release (26.13.1). It only builds the frontend; nothing of it ends up in the image. The FROM
# lines name the images of ci/images.env (NODE_IMAGE, GO_IMAGE, ALPINE_IMAGE); ci/check-images.sh compares.
FROM --platform=$BUILDPLATFORM node:26.13.1-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
# Local packages package.json links (an empty stand-in for pdf.js's canvas for Node, see stubs/)
COPY frontend/stubs/ ./stubs/
# npm ci installs exactly what package-lock.json lists and stops when it does not match package.json
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY frontend/ ./
# Version shown in the header: the git tag for releases (set by CI), otherwise "<package version>-dev"
ARG APP_VERSION=""
ARG SKIP_TESTS=0
RUN if [ "$SKIP_TESTS" != "1" ]; then \
      npx tsc --noEmit && npm run lint && npm run test:run; \
    else \
      echo "Skipping frontend tests (SKIP_TESTS=1)"; \
    fi && \
    APP_VERSION="${APP_VERSION}" npm run build
# Licenses of the npm packages bundled into the app (the first part of THIRD_PARTY_LICENSES.txt)
COPY ci/third-party-licenses-npm.mjs /app/ci/
RUN node /app/ci/third-party-licenses-npm.mjs . > /app/third-party-npm.txt

# ==============================================================================
# Stage 2: Go Backend Lint, Unit Tests & Binary Build (Cached Go module & sqlite layer)
# ==============================================================================
# Go: pinned like Node (1.27.4 is a security release); ci/local-checks.sh uses the same image (GO_IMAGE)
FROM --platform=$BUILDPLATFORM golang:1.27.4-alpine AS backend-builder
WORKDIR /app
RUN apk add --no-cache git ca-certificates

# Cache Go modules & pre-compile heavy dependencies (modernc.org/sqlite) in a dedicated layer.
# The versions come from go.mod/go.sum only, so an update there is what ends up in the binary.
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    go mod download && \
    CGO_ENABLED=0 go build \
      modernc.org/sqlite \
      github.com/go-chi/chi/v5 \
      github.com/go-chi/cors \
      github.com/golang-jwt/jwt/v5 \
      github.com/gorilla/websocket \
      golang.org/x/crypto/bcrypt \
      golang.org/x/net/html

# Copy application source & compiled frontend SPA assets for go:embed
COPY cmd/ ./cmd/
COPY internal/ ./internal/
# The route list the API test checks the router against (internal/api/openapi_test.go)
COPY Doku/api/openapi.json ./Doku/api/openapi.json
# The images install.sh and docker-compose.yml name next to MindSift (TestCompanionImagesMatchInstallScript)
COPY install.sh docker-compose.yml ./
# The editor's code languages, which the MCP code bullets accept as well (internal/api/mcp_code_test.go)
COPY frontend/src/features/workspace/codeLanguages.json ./frontend/src/features/workspace/codeLanguages.json
# The realtime event names of the app, checked against the server's (internal/api/events_test.go)
COPY frontend/src/lib/realtimeEvents.json ./frontend/src/lib/realtimeEvents.json
COPY --from=frontend-builder /app/frontend/dist ./cmd/server/dist

ARG SKIP_TESTS=0
# Check the downloaded modules against go.sum, run static analysis (go vet) and the unit tests (go test).
# go.mod and go.sum are used as committed.
# The tests run with a single database connection: code that needs a second one while holding one hangs
# here at once (and fails after the timeout) instead of deadlocking the pool under load.
# -timeout 20m per package: internal/api alone takes minutes on a busy runner (ci/local-checks.sh allows
# 40m, as it runs beside its other parts and other builds on the developer's machine).
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    go mod verify && \
    if [ "$SKIP_TESTS" != "1" ]; then \
      CGO_ENABLED=0 go vet ./... && \
      DB_MAX_CONNS=1 CGO_ENABLED=0 go test -v -timeout 20m ./...; \
    else \
      echo "Skipping backend tests (SKIP_TESTS=1)"; \
    fi

# Compile the binary for the platform of the image (set by the builder, e.g. linux/arm64). SQLite is pure
# Go (modernc.org/sqlite), so this needs neither a C toolchain nor emulation. Declared only here, so the
# steps above are the same for every platform and run once.
ARG TARGETOS
ARG TARGETARCH
# The version the server knows itself as (the same APP_VERSION as the header): a release looks for newer
# releases once a day (internal/api/update.go), a build without one never does
ARG APP_VERSION=""
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS="${TARGETOS}" GOARCH="${TARGETARCH}" \
      go build -ldflags="-s -w -X main.version=${APP_VERSION}" -o /app/mindsift ./cmd/server
# The licenses of everything in that binary: the npm packages from the frontend stage, the Go modules it
# imports on this platform and Go's standard library
COPY --from=frontend-builder /app/third-party-npm.txt /app/third-party-npm.txt
COPY ci/third-party-licenses.sh ./ci/
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS="${TARGETOS}" GOARCH="${TARGETARCH}" \
      sh ci/third-party-licenses.sh /app/third-party-npm.txt ./cmd/server > /app/THIRD_PARTY_LICENSES.txt

# ==============================================================================
# Stage 3: Minimal Production Runtime (< 35 MB)
# ==============================================================================
# The only stage on the platform of the image: its RUN step needs emulation (QEMU) when that is not the
# platform of the building machine.
FROM alpine:3.24.4
# The code state the image was built from (CI: decides whether a later build may skip the tests)
ARG GIT_SHA=""
ARG GIT_TREE=""
# Hash of Dockerfile, go.mod and go.sum (CI: decides whether a later build needs a security scan)
ARG GIT_DEPS=""
LABEL org.opencontainers.image.revision="${GIT_SHA}" io.mindsift.tree="${GIT_TREE}" io.mindsift.deps="${GIT_DEPS}"
# What the image is and which version (Dozzle, Portainer and others show it, e.g. next to an available update).
# IMAGE_VERSION: the release (vX.Y.Z) or "vX.Y.Z-dev" for dev builds (CI); empty for local builds.
ARG IMAGE_VERSION=""
LABEL org.opencontainers.image.title="MindSift" \
      org.opencontainers.image.description="Notes, tasks and a clear head, self-hosted: outliner notes, tasks with a Kanban board, shared lists, works offline." \
      org.opencontainers.image.version="${IMAGE_VERSION}" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.url="https://mindsift.app" \
      org.opencontainers.image.source="https://github.com/mindsift-app/mindsift"
# MindSift runs as the user mindsift (uid/gid 1000), not as root; the entrypoint hands /data over first.
# apk upgrade: security fixes of the base system released after the alpine image itself
RUN apk upgrade --no-cache && \
    apk add --no-cache ca-certificates tzdata su-exec && \
    addgroup -S -g 1000 mindsift && adduser -S -D -H -u 1000 -G mindsift mindsift && \
    mkdir -p /data /tmp && chown mindsift:mindsift /data && \
    chmod 1777 /tmp

WORKDIR /app
COPY --from=backend-builder /app/mindsift /app/mindsift
COPY --from=backend-builder /app/THIRD_PARTY_LICENSES.txt /app/THIRD_PARTY_LICENSES.txt
COPY ci/entrypoint.sh /app/entrypoint.sh
# The command line on PATH: docker exec <container> mindsift help
COPY ci/mindsift-cli.sh /usr/local/bin/mindsift

ENV PORT=8080
ENV DATA_DIR=/data
VOLUME ["/data"]

EXPOSE 8080
# State for docker ps, Portainer, Dockge and depends_on (condition: service_healthy). busybox wget is part
# of Alpine, so this needs no extra package. Shell form: $PORT is read when the check runs, so a port changed
# for the container is followed. -Y off: an HTTP_PROXY set for outgoing requests must not catch 127.0.0.1.
# Runs as the container's user (root unless --user is set), needs no files. Podman ignores it in OCI images
# (its own default build format, and the published images built by buildx); docker-compose.yml repeats it.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -Y off -T 4 -O /dev/null "http://127.0.0.1:${PORT:-8080}/api/v1/health" || exit 1
ENTRYPOINT ["/app/entrypoint.sh", "/app/mindsift"]
