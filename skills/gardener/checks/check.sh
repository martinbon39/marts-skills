#!/usr/bin/env bash
# Repo checks, zero dependencies (bash + git; boundaries also needs node). Installed per repo at .claude/checks/.
# The engine is copied from the gardener skill; the RULES are the repo's own:
#   .claude/checks/forbidden.ini     one-way rules: a pattern that must not appear in given paths (max = N: a ratchet
#                                    for debt that exists today; the count may fall, never rise)
#   .claude/checks/boundaries.json   layers and the imports each may make (repos big enough, see gardener skill)
# Usage: check.sh [patterns|comments|boundaries|all] [BASE]
#   comments looks only at lines added since BASE, never at old code. BASE defaults to CHECK_BASE, else the merge-base
#   with the upstream branch (unpushed commits + working tree), else HEAD (uncommitted changes only).
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
D=.claude/checks
G="git -c core.quotePath=false"
what=${1:-all}
fail=0

base() {
  local b=${1:-${CHECK_BASE:-}}
  if [ -z "$b" ]; then b=$(git merge-base HEAD '@{upstream}' 2>/dev/null) || b=HEAD; fi
  git rev-parse --verify -q "$b^{commit}" >/dev/null || { echo "FAIL [base] '$b' is not a commit (set CHECK_BASE or pass BASE)"; return 2; }
  echo "$b"
}

patterns() {
  local f=$D/forbidden.ini; [ -f "$f" ] || { echo "patterns: no $f (skip)"; return 0; }
  local id="" pat="" paths="" why="" max=0 n=0 bad=0
  flush() {
    [ -n "$id" ] || return 0
    n=$((n+1))
    [ -n "$pat" ] || { echo "FAIL [$id] rule has no pattern"; bad=1; return 0; }
    case $max in ''|*[!0-9]*) echo "FAIL [$id] max must be a number, got '$max'"; bad=1; return 0;; esac
    local hits rc
    set -f
    hits=$($G grep --untracked -I -nE -e "$pat" -- $paths 2>&1); rc=$?
    set +f
    [ $rc -ge 2 ] && { echo "FAIL [$id] git grep error (bad regex or pathspec?): $hits"; bad=1; return 0; }
    hits=$(printf '%s\n' "$hits" | grep -v '^\.claude/checks/' | grep .)
    local c; c=$(printf '%s' "$hits" | grep -c . || true)
    if [ "$c" -gt "$max" ]; then
      echo "FAIL [$id] $c match(es), allowed $max — $why"; printf '%s\n' "$hits" | head -20 | sed 's/^/  /'; bad=1
    elif [ "$c" -lt "$max" ]; then
      echo "RATCHET [$id] $c match(es) < max $max — lower max to $c in $f"
    fi
  }
  val() { local v=${1#*=}; v=${v#"${v%%[![:space:]]*}"}; printf '%s' "${v%"${v##*[![:space:]]}"}"; }
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line%$'\r'}
    case $line in
      ''|'#'*|';'*) ;;
      '['*']') flush; id=${line#[}; id=${id%]}; pat=""; paths="."; why=""; max=0 ;;
      pattern*=*) pat=$(val "$line") ;;
      paths*=*) paths=$(val "$line") ;;
      why*=*) why=$(val "$line") ;;
      max*=*) max=$(val "$line") ;;
      *) echo "FAIL [ini] unparsed line in $f: $line"; bad=1 ;;
    esac
  done < "$f"
  flush
  [ $n -gt 0 ] || { echo "FAIL [ini] no rule parsed from $f"; return 1; }
  [ $bad = 0 ] && echo "patterns: $n rules, 0 violations"
  return $bad
}

pick() { awk -v L="$1" 'BEGIN { n = split(L, a, " "); for (i = 1; i <= n; i++) k[a[i]] = 1 } k[NR]'; }

comments() {
  local b; b=$(base "${1:-}") || { echo "$b"; return 1; }
  local added
  added=$( { $G diff -U0 --no-color "$b" -- . ':!*.md' ':!.claude/checks/*'
             $G ls-files --others --exclude-standard -- . ':!*.md' ':!.claude/checks/*' | while IFS= read -r u; do
               [ -f "$u" ] && grep -Iq . "$u" 2>/dev/null && { echo "+++ b/$u"; sed 's/^/+/' "$u"; }; done; } |
    awk '/^\+\+\+ b\//{file=substr($0,7); next} /^\+/ && !/^\+\+\+/{print file "\t" substr($0,2)}')
  [ -n "$added" ] || { echo "comments: no added lines since $b"; return 0; }
  local cm
  cm=$(printf '%s\n' "$added" | awk '
    { i = index($0, "\t"); f = substr($0, 1, i - 1); l = substr($0, i + 1); sub(/^[ \t]+/, "", l); c = "" }
    f ~ /\.(py|sh|bash|rb|ya?ml|toml|ini|cfg|conf)$|(^|\/)(Makefile|Dockerfile)$/ { if (l ~ /^#/ && l !~ /^#!/) c = l; else if (match(l, /[ \t]#/)) c = substr(l, RSTART + 1) }
    f ~ /\.(ts|tsx|js|jsx|mjs|cjs|java|kt|c|cc|cpp|h|hpp|ino|go|rs|swift|css|scss|vue|svelte)$/ { if (l ~ /^(\/\/|\/\*|\*)/) c = l; else if (match(l, /[ \t;)}]\/\//)) c = substr(l, RSTART + 1) }
    f ~ /\.(sql|lua)$/ { if (match(l, /--/)) c = substr(l, RSTART) }
    f ~ /\.(html|vue|svelte|xml)$/ { if (l ~ /<!--/) c = l }
    c != "" { print f "\t" c }')
  local hack='\b(hacks?|hacky|workarounds?|kludge|bodge|band-?aid|monkey.?patch(ed|ing)?)\b|\bfor now\b|just in case|quick fix|temporary (fix|hack|workaround|solution)'
  local mute='@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|noqa|type: *ignore|pylint: *disable|nolint|#\[allow\('
  local reason='(@ts-expect-error|eslint-disable[a-z-]* [@a-z0-9/_,-]+|noqa: *[A-Z]+[0-9]+|type: *ignore\[[a-z-]+\]) +(--|#) .{8,}'
  local bad=0 h m
  h=$(printf '%s\n' "$cm" | pick "$(printf '%s\n' "$cm" | cut -f2- | grep -niE "$hack" | cut -d: -f1 | tr '\n' ' ')")
  m=$(printf '%s\n' "$added" | pick "$(printf '%s\n' "$added" | cut -f2- | grep -nE "$mute" | grep -vE "$reason" | cut -d: -f1 | tr '\n' ' ')")
  [ -n "$h" ] && { echo "FAIL [comment-justifies-workaround] fix the code or add a check (gardener skill) instead of explaining the hack:"; printf '%s\n' "$h" | head -20 | sed 's/^/  /'; bad=1; }
  [ -n "$m" ] && { echo "FAIL [silenced-check] don't silence a linter/typechecker in new code; fix the cause. A targeted @ts-expect-error / eslint-disable <rule> / noqa: CODE / type: ignore[code] needs a reason on the line ('-- why'):"; printf '%s\n' "$m" | head -20 | sed 's/^/  /'; bad=1; }
  local nc; nc=$(printf '%s\n' "$cm" | grep -c . || true)
  [ $bad = 0 ] && echo "comments: $nc added comment line(s) since $b, none justify a workaround (each must be a short WHY the code cannot say)"
  return $bad
}

boundaries() {
  [ -f $D/boundaries.json ] || { echo "boundaries: no $D/boundaries.json (skip)"; return 0; }
  node $D/boundaries.mjs $D/boundaries.json
}

case $what in
  patterns) patterns || fail=1 ;;
  comments) comments "${2:-}" || fail=1 ;;
  boundaries) boundaries || fail=1 ;;
  all) patterns || fail=1; comments "${2:-}" || fail=1; boundaries || fail=1 ;;
  *) echo "usage: check.sh [patterns|comments|boundaries|all] [BASE]"; exit 2 ;;
esac
exit $fail
