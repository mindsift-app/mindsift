#!/usr/bin/env bash
# Tests of ci/check-test-files.sh: the repository as it is, its Dockerfile with copies taken out (the
# build of v0.101.0 lacked install.sh and docker-compose.yml), and small made-up trees (run by
# ci/local-checks.sh and the pull request checks; no containers, no network). Usage: ci/test-check-test-files.sh
set -euo pipefail
cd "$(dirname "$0")/.."
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
CHECK="$PWD/ci/check-test-files.sh"
failures=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1" >&2; failures=$((failures + 1)); }

# check NAME pass|fail ROOT DOCKERFILE [TEXT…]: the check passes, or fails naming every TEXT
check() {
  local name="$1" want="$2" root="$3" dockerfile="$4" out result text
  shift 4
  out="$(DOCKERFILE="$dockerfile" sh "$CHECK" "$root" 2>&1)" && result=pass || result=fail
  if [ "$result" != "$want" ]; then bad "$name: expected $want, got $result: $out"; return; fi
  for text in "$@"; do
    if ! printf '%s' "$out" | grep -qF -- "$text"; then bad "$name: the message does not name $text: $out"; return; fi
  done
  ok "$name"
}

# The repository and its Dockerfile
check "the repository as it is" pass "$PWD" Dockerfile
grep -vxF 'COPY install.sh docker-compose.yml ./' Dockerfile > "$T/no-install"
check "without install.sh and docker-compose.yml (v0.101.0)" fail "$PWD" "$T/no-install" \
  "internal/api/companions_test.go:46 reads install.sh" "companions_test.go:56 reads docker-compose.yml"
grep -vxF 'COPY Doku/api/openapi.json ./Doku/api/openapi.json' Dockerfile > "$T/no-openapi"
check "without the OpenAPI file (a const path)" fail "$PWD" "$T/no-openapi" "reads Doku/api/openapi.json"
grep -vxF 'COPY internal/ ./internal/' Dockerfile > "$T/no-internal"
check "without internal/ (a sibling package)" fail "$PWD" "$T/no-internal" "reads internal/ws/events.go"
# the copy after the RUN with go test comes too late
awk '/^COPY install.sh docker-compose.yml/ { next } /^ARG TARGETOS/ { print "COPY install.sh docker-compose.yml ./" } { print }' \
  Dockerfile > "$T/late"
check "a copy after go test" fail "$PWD" "$T/late" "reads install.sh"
sed 's/AS backend-builder/AS backend/' Dockerfile > "$T/renamed"
check "the stage renamed" fail "$PWD" "$T/renamed" "no RUN with go test in the stage backend-builder"

# A made-up module: the tests of internal/x read files by const, by filepath.Join and from testdata
R="$T/tree"
mkdir -p "$R/internal/x/testdata" "$R/docs" "$R/desktop/y"
echo data > "$R/internal/x/testdata/in.txt"
echo spec > "$R/docs/spec.json"
echo rules > "$R/rules.txt"
echo notes > "$R/notes.md"
cat > "$R/internal/x/x_test.go" <<'EOF'
package x

const spec = "../../docs/spec.json"

func paths() []string {
	return []string{filepath.Join("..", "..", "rules.txt"), "testdata/in.txt", "../../etc/passwd"}
}
EOF
# the desktop module is not in the image
printf 'package y\n\nconst outside = "../../notes.md"\n' > "$R/desktop/y/y_test.go"
dockerfile() { # the lines between WORKDIR and the RUN with go test
  { echo 'FROM golang:1 AS backend-builder'; echo 'WORKDIR /app'; cat; echo 'RUN go test ./...'
    echo 'FROM alpine'; echo 'COPY --from=backend-builder /app/x /x'; } > "$R/Dockerfile"
}
printf 'COPY internal/ ./internal/\nCOPY docs ./docs\nCOPY rules.txt notes.md ./\n' | dockerfile
check "made-up: everything copied; testdata, a missing path and desktop/ left out" pass "$R" Dockerfile "2 paths"
printf 'COPY internal/ ./internal/\nCOPY docs/ /app/docs/\nCOPY rules.txt /app/rules.txt\n' | dockerfile
check "made-up: a folder and absolute destinations" pass "$R" Dockerfile
printf 'COPY internal/ ./internal/\nCOPY docs/ ./docs/\n' | dockerfile
check "made-up: filepath.Join of literals" fail "$R" Dockerfile "internal/x/x_test.go:6 reads rules.txt"
# several sources into a folder land under their own names: docs/spec.json becomes spec.json
printf 'COPY internal/ ./internal/\nCOPY rules.txt ./\nCOPY docs/spec.json notes.md ./\n' | dockerfile
check "made-up: a copy to another place" fail "$R" Dockerfile "internal/x/x_test.go:3 reads docs/spec.json"
if [ "$failures" -gt 0 ]; then
  echo "test-check-test-files: $failures FAILED"
  exit 1
fi
echo "test-check-test-files: all passed"
