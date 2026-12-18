#!/bin/sh
# Checks that the files the Go tests read from outside their package reach the tests of the image build
# (run by ci/local-checks.sh and the pull request checks; no containers, no network). ci/local-checks.sh
# tests in the whole repository, the Dockerfile's stage backend-builder only sees what it copies before
# go test, so a test reading ../../install.sh passed here and failed in the build of v0.101.0.
#   - the paths: string literals in *_test.go that start with "../" and name something ("../../install.sh",
#     a const like "../../Doku/api/openapi.json", not ".." alone) and filepath.Join("..", "..", "x") of
#     literals only, taken from the
#     test's package folder; a path that does not exist in the repository is no file a test reads
#     ("../../etc/passwd" as an input) and is left out
#   - the copies: the COPY lines (without --from) of the stage backend-builder before the RUN with go test,
#     each counted when it puts its source at the same path under the WORKDIR (COPY cmd/ ./cmd/,
#     COPY install.sh docker-compose.yml ./); cmd/ and internal/ cover their own testdata folders
# Not seen: paths built at run time from variables, or found through runtime.Caller or os.Getwd.
# The desktop app's own module (desktop/) is not in the image and is left out.
# Usage: ci/check-test-files.sh [<repository root>]   (DOCKERFILE=<file> checks another Dockerfile)
set -eu
ROOT="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$ROOT"
DOCKERFILE="${DOCKERFILE:-Dockerfile}"
STAGE=backend-builder
status=0
tab="$(printf '\t')"
fail() { echo "check-test-files: $*" >&2; status=1; }

# A path without ".", ".." and double slashes; "^" when it leaves the repository
norm() {
  printf '%s\n' "$1" | awk -F/ '{
    n = 0
    for (i = 1; i <= NF; i++) {
      if ($i == "" || $i == ".") continue
      if ($i == "..") { if (n == 0) { print "^"; exit } n--; continue }
      part[++n] = $i
    }
    out = ""
    for (i = 1; i <= n; i++) out = out (i > 1 ? "/" : "") part[i]
    print out
  }'
}

# The COPY lines of the stage before its go test, as "source<TAB>destination<TAB>number of sources", the
# destination taken from the WORKDIR; the WORKDIR of go test last as "workdir<TAB>…"
copies="$(awk -v stage="$STAGE" '
  toupper($1) == "FROM" { inside = (tolower($(NF - 1)) == "as" && $NF == stage); next }
  !inside || done || /^[ \t]*#/ { next }
  toupper($1) == "WORKDIR" { workdir = ($2 ~ /^\// ? $2 : workdir "/" $2); next }
  /go test/ { print "workdir\t" workdir; done = 1; next }
  toupper($1) == "COPY" {
    n = 0
    for (i = 2; i <= NF; i++) {
      if ($i ~ /^--from/) next
      if ($i ~ /^--/) continue
      arg[++n] = $i
    }
    if (n < 2) next
    dest = arg[n]
    if (dest !~ /^\//) dest = workdir "/" dest
    if (n > 2 || arg[n] ~ /\/$/) dest = dest "/"
    for (i = 1; i < n; i++) print arg[i] "\t" dest "\t" (n - 1)
  }
' "$DOCKERFILE")"
workdir="$(printf '%s\n' "$copies" | sed -n "s/^workdir$tab//p")"
if [ -z "$workdir" ]; then
  fail "no RUN with go test in the stage $STAGE of $DOCKERFILE (renamed? then update this check)"
  exit 1
fi

# The repository paths that end up at the same path under the WORKDIR, one per line
covered="$(printf '%s\n' "$copies" | grep -v '^workdir' | while IFS="$tab" read -r src dest _; do
  case "$dest" in "$workdir"/*) dest="${dest#"$workdir"/}" ;; *) continue ;; esac
  src="$(norm "$src")"
  [ "$src" != "^" ] || continue
  case "$dest" in
    */|"") # into a folder: a folder's contents, a file under its own name
      dest="$(norm "$dest")"
      if [ -d "$src" ] || [ -z "$src" ]; then target="$dest"; else target="$(norm "$dest/${src##*/}")"; fi ;;
    *) target="$(norm "$dest")" ;;
  esac
  if [ "$target" = "$src" ]; then printf '%s\n' "$src"; fi
done)"

# The paths the tests name, as "file:line<TAB>path relative to the package"
named="$(find . \( -path ./desktop -o -name node_modules -o -name '.?*' \) -prune -o -name '*_test.go' -print |
  sort | while read -r file; do
    grep -nE '"\.\.(/[^"]*)?"' "$file" | while IFS= read -r line; do
      num="${line%%:*}"
      printf '%s\n' "${line#*:}" | grep -oE '"(\.\./)+([^./"]|\.[^./"])[^"]*"' | tr -d '"' | sed "s|^|$file:$num$tab|"
      printf '%s\n' "${line#*:}" | grep -oE '(filepath|path)\.Join\("\.\."(, *"[^"]*")*\)' |
        sed -E 's/^[a-z]+\.Join\(//; s/\)$//; s/", *"/\//g; s/"//g' | sed "s|^|$file:$num$tab|"
    done
  done)"

count=0
while IFS="$tab" read -r where rel; do
  [ -n "$where" ] || continue
  file="${where%:*}"
  dir="${file%/*}"
  path="$(norm "$dir/$rel")"
  # outside the repository, or no such file or folder: not something the test reads from here
  [ "$path" != "^" ] && [ -e "${path:-.}" ] || continue
  count=$((count + 1))
  ok=""
  for src in $covered; do
    case "$path" in "$src"|"$src"/*) ok=1; break ;; esac
  done
  [ -n "$ok" ] && [ -n "$path" ] || fail "${where#./} reads ${path:-the repository root}, which the $DOCKERFILE does not copy into the stage $STAGE before go test (add a COPY like the one for install.sh)"
done <<EOF
$named
EOF

[ "$status" = 0 ] && echo "check-test-files: ok ($count paths outside the test packages, all copied)"
exit "$status"
