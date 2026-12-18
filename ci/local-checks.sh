#!/usr/bin/env bash
# The full local check run, before a release (merge to GitHub main) or when asked for (AGENTS.md); during
# the work only the parts a change touches run. The pipeline itself only tests GitHub's main
# (ci/build-plan.sh, TEST_REFS). The steps of the test stage of the Dockerfile, in containers (no local Node
# or Go needed): tsc, ESLint and Vitest for the frontend, go vet and go test with a single database
# connection for the backend, plus the cases of the build plan. Only here, not in the image build: gofmt and
# golangci-lint (settings in .golangci.yml, staticcheck among its linters) and the desktop app's Go module.
#   ci/local-checks.sh            frontend (with the size of the bundle), backend, golangci-lint, desktop
#                                 Go module (with golangci-lint), build plan with the image pins
#                                 (ci/check-images.sh), the files the Go tests need in the image build
#                                 (ci/check-test-files.sh) and shellcheck over the scripts, Flatpak
#                                 sources (desktop/packaging/flatpak/check-sources.sh) (in parallel)
#   E2E=1 ci/local-checks.sh      additionally the browser tests (e2e/run.sh, a few minutes)
#   RELEASE=1 ci/local-checks.sh  additionally the release files (ci/release-check.sh: versions, CHANGELOG,
#                                 Flatpak manifest and metainfo name v<frontend/package.json version>)
# Exits non-zero when anything fails; the log of each part is printed at the end.
set -uo pipefail
ENGINE="${ENGINE:-podman}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOGS="$(mktemp -d)"
# Kept when something failed, so the full output can be read afterwards (the path is printed at the end)
trap '[ "${KEEP_LOGS:-}" = 1 ] || rm -rf "$LOGS"' EXIT
cd "$ROOT" || exit 1

# The images (NODE_IMAGE and GO_IMAGE as in the Dockerfile, GOLANGCI_LINT_IMAGE), pinned in one place
. ci/images.env

# Upper bounds for the compressed size (gzip, kB) of the start chunk (the index-*.js that index.html loads:
# shell and sign-in pages) and of the app chunk (mainViews-*.js), a little above the build of 2026-11 (about
# 170 and 240 kB; the texts of every language, German included, are chunks of their own). Going over them is not wrong as such, but should be a
# decision: raise the bound, or load the new part on demand (Doku/architecture.md).
# 2026-11-16: app chunk raised to 262 for the release's features (templates, pasted and dropped images, live
# drawing, dates and quantities from text: 257.6 kB). Loading the administration on demand was tried: it
# split shared modules into extra start chunks and made the start ~6 kB heavier, so the bound went up instead.
MAX_START_KB=180
MAX_APP_KB=262

# Named volumes keep npm and Go downloads between runs. npm ci as in the Dockerfile: exactly the versions of
# package-lock.json, and a lockfile that does not match package.json fails here as it would in the build.
# The build goes to a folder inside the container, not to frontend/dist; then the size of the two chunks.
frontend() {
  "$ENGINE" run --rm -v "$ROOT/frontend":/app:z -v mindsift-npm-cache:/root/.npm -e NO_COLOR=1 -e FORCE_COLOR=0 -w /app \
    -e MAX_START_KB="$MAX_START_KB" -e MAX_APP_KB="$MAX_APP_KB" "$NODE_IMAGE" \
    sh -c 'npm ci --no-audit --no-fund --loglevel=error && npx tsc --noEmit && npm run lint && npm run test:run &&
      npx vite build --outDir /tmp/dist --logLevel error && for chunk in index:$MAX_START_KB mainViews:$MAX_APP_KB; do
        name=${chunk%%:*} max=${chunk#*:}
        if [ "$name" = index ]; then
          set -- $(grep -o "<script[^>]*src=\"/assets/index-[^\"]*[.]js\"" /tmp/dist/index.html | sed "s|.*src=\"|/tmp/dist|; s|\"\$||")
        else
          set -- /tmp/dist/assets/$name-*.js
        fi
        [ $# = 1 ] && [ -f "$1" ] || { echo "bundle: expected one $name chunk in the build, found: $*"; exit 1; }
        file=$1
        kb=$(( $(gzip -c "$file" | wc -c) / 1000 ))
        echo "bundle: $name $kb kB gzip (at most $max)"
        [ "$kb" -le "$max" ] || { echo "bundle: $name is larger than $max kB, see MAX_START_KB/MAX_APP_KB in ci/local-checks.sh"; exit 1; }
      done'
}
# Tests of calendar days, due dates, alarms, summaries and backups, run once more in a zone far from UTC
# (the container itself runs on UTC): code that takes time.Now() where the server's zone is meant fails
# there. All of internal/clock and internal/domain, and these tests of internal/api and internal/storage
# (one group: go test -run splits a pattern at a top-level | and (?i) would cover only the first part).
TZ_RUN_ZONE="Asia/Tokyo"
TZ_RUN_TESTS='(?i)(time|zone|alarm|due|digest|summar|backup|today|clock|day|date|greet|remind|sched|calendar|week|journal|repeat|recur|midnight|overdue|deadline|retention|expir|trash|hour|month|filter|center|completed|done|notif)'

# The Go packages of the image build (cmd/ and internal/), not ./...: that would also walk frontend/node_modules,
# which has Go files of its own and is deleted and rebuilt by npm ci in the frontend part at the same time.
# The time zone run: -count=1, since the test cache does not notice a change of TZ and would only replay the
# results of the first run (code that reads TZ through the time package is not tracked). ZONEINFO names Go's
# own zone data, as the Alpine image has no /usr/share/zoneinfo; clock's TestProcessRunsInTZ fails when the
# zone is not in effect.
# -timeout 40m per package: internal/api alone takes about three minutes and can take more than Go's default ten beside
# the other parts and other builds on the machine (a passing run is not slowed by the higher bound).
backend() {
  "$ENGINE" run --rm -v "$ROOT":/src:z -v mindsift-go-cache:/go/pkg/mod -v mindsift-go-build:/root/.cache/go-build -w /src \
    -e DB_MAX_CONNS=1 -e CGO_ENABLED=0 -e TZ_RUN_ZONE="$TZ_RUN_ZONE" -e TZ_RUN_TESTS="$TZ_RUN_TESTS" "$GO_IMAGE" \
    sh -c 'test -z "$(gofmt -l internal cmd)" || { echo "gofmt:"; gofmt -l internal cmd; exit 1; }; go vet ./cmd/... ./internal/... && go test -timeout 40m ./cmd/... ./internal/... &&
      echo "time zone run: TZ=$TZ_RUN_ZONE" && export TZ="$TZ_RUN_ZONE" ZONEINFO="$(go env GOROOT)/lib/time/zoneinfo.zip" &&
      go test -count=1 -timeout 40m ./internal/clock/ ./internal/domain/ && go test -count=1 -timeout 40m -run "$TZ_RUN_TESTS" ./internal/api/ ./internal/storage/'
}
# The standard linters of golangci-lint (.golangci.yml, staticcheck included) over the same packages, read-only
lint() {
  "$ENGINE" run --rm -v "$ROOT":/src:ro,z -v mindsift-go-cache:/go/pkg/mod -v mindsift-golangci-cache:/root/.cache -w /src \
    -e CGO_ENABLED=0 "$GOLANGCI_LINT_IMAGE" golangci-lint run ./cmd/... ./internal/...
}
# The desktop app's own Go module (desktop/go.mod): gofmt, go vet and go test, see ci/desktop-go-checks.sh;
# then golangci-lint over it as go vet sees it there (purego instead of cgo, and once for Windows)
desktop() {
  "$ENGINE" run --rm -v "$ROOT":/src:ro,z -v mindsift-desktop-gomod:/go/pkg/mod -v mindsift-go-build:/root/.cache/go-build -w /src \
    "$GO_IMAGE" sh ci/desktop-go-checks.sh &&
    "$ENGINE" run --rm -v "$ROOT":/src:ro,z -v mindsift-desktop-gomod:/go/pkg/mod -v mindsift-golangci-cache:/root/.cache -w /src/desktop \
      -e CGO_ENABLED=0 -e GOFLAGS=-mod=readonly "$GOLANGCI_LINT_IMAGE" \
      sh -c 'golangci-lint run --build-tags purego ./... && GOOS=windows golangci-lint run ./... && echo "desktop golangci-lint: ok"'
}
# The build plan's cases, the image pins, the release check's cases, the files the Go tests read from
# outside their package against the Dockerfile's copies (the backend part tests in the whole repository and
# would not notice a missing one; ci/check-test-files.sh, with its cases), and shellcheck (warnings and
# errors) over the repository's shell scripts (a few seconds)
# shellcheck disable=SC2046 # the scripts' names have no spaces
plan() {
  bash ci/test-build-plan.sh && sh ci/check-images.sh && bash ci/test-release-check.sh &&
    sh ci/check-test-files.sh && bash ci/test-check-test-files.sh &&
    "$ENGINE" run --rm -v "$ROOT":/mnt:ro,z -w /mnt "$SHELLCHECK_IMAGE" shellcheck -S warning $(git ls-files '*.sh') &&
    echo "shellcheck: ok"
}
# The release files of the version in frontend/package.json (RELEASE=1; no containers)
release() { bash ci/release-check.sh "v$(sh ci/version.sh package)"; }
# The Flatpak manifest's generated Go and npm sources, tag and metainfo fit the tree (no containers)
flatpak() { sh desktop/packaging/flatpak/check-sources.sh && sh desktop/packaging/flatpak/test-check-sources.sh; }

start=$(date +%s)
pids=()
parts="frontend backend lint desktop plan flatpak"
[ "${RELEASE:-}" = 1 ] && parts="$parts release"
for part in $parts; do
  "$part" >"$LOGS/$part.log" 2>&1 &
  pids+=("$!:$part")
done
failed=()
for entry in "${pids[@]}"; do
  wait "${entry%%:*}" || failed+=("${entry#*:}")
done
if [ "${E2E:-}" = 1 ] && [ ${#failed[@]} -eq 0 ]; then
  # The Go and frontend tests just passed: the image for the browser tests is built without running them again
  E2E_SKIP_TESTS=1 bash e2e/run.sh >"$LOGS/e2e.log" 2>&1 || failed+=(e2e)
fi

# The lines of a passing part worth seeing: for the backend internal/api and internal/storage of the full run
# and of the time zone run (marked TZ), so the duration of the long full run shows; else the last three.
summary() {
  if [ "$1" = backend ]; then
    awk '/^time zone run:/ { tz = "TZ " } /^ok .*\/internal\/(api|storage)[[:space:]]/ { print tz $0 }' "$2"
  else
    grep -E 'Tests +[0-9]+ passed|^bundle: |^ok |ALL CASES PASSED|test-check-sources: all passed|test-release-check: all passed|check-images: ok|check-test-files: ok|test-check-test-files: all passed|release-check: ok|desktop-go-checks: ok|desktop golangci-lint: ok|shellcheck: ok|All checks passed|^0 issues' "$2" | tail -n 3
  fi
}
for log in "$LOGS"/*.log; do
  part="$(basename "$log" .log)"
  if printf '%s\n' "${failed[@]}" | grep -qx "$part"; then
    echo "===== $part: FAILED"
    tail -n 60 "$log"
  else
    echo "===== $part: ok ($(summary "$part" "$log" | tr -s ' \t' ' ' | paste -sd ';' -))"
  fi
done
echo "Took $(( $(date +%s) - start )) s"
if [ ${#failed[@]} -ne 0 ]; then
  KEEP_LOGS=1
  echo "Full logs: $LOGS"
  exit 1
fi
