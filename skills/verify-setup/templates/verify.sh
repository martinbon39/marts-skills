#!/usr/bin/env bash
# The repo's verification CLI: the one way to check, launch, drive and collect evidence. Versioned with the verify skill
# (.claude/skills/verify/verify.sh); agents extend it instead of writing ad-hoc scripts. Every run writes to .verify/<stamp>-<slug>/.
# Usage: verify.sh <l0|l1|l2|all|start|stop|probe <feature>|evidence> [slug]
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
cmd=${1:-all}; arg=${2:-}
EV=".verify/$(date +%Y%m%d-%H%M%S)-${VERIFY_SLUG:-${cmd}}"; mkdir -p "$EV"
step() { local name=$1; shift; printf '── %s: %s\n' "$name" "$*"; "$@" > "$EV/$name.log" 2>&1; local rc=$?
  tail -5 "$EV/$name.log" | sed 's/^/   /'; printf '   → %s exit %d\n' "$name" "$rc"; echo "$name $rc" >> "$EV/summary.txt"; return $rc; }

l0() { step checks bash .claude/checks/check.sh all "${CHECK_BASE:-}" && step typecheck false; }   # REPLACE false: tsc / ruff / … (red until filled)
l1() { step tests false; }                                                                               # REPLACE: the unit/integration suite
l2() { step build false; }                                                                               # REPLACE: what CI gates (build, docker smoke…)

start() { echo "REPLACE: start the app (with a memory limit), wait for its health check, print the URL/PID"; }
stop()  { echo "REPLACE: stop what start launched"; }
probe() { # one case per FEATURE-MAP.md row worth driving: request/CLI/screenshot → files in $EV
  case ${1:-} in
    health) echo "REPLACE: curl -fsS http://127.0.0.1:PORT/health | tee $EV/health.json" ;;
    *) echo "unknown feature '${1:-}' — see .claude/skills/verify/FEATURE-MAP.md"; return 2 ;;
  esac
}

case $cmd in
  l0) l0 ;; l1) l1 ;; l2) l2 ;;
  all) l0 && l1 && l2 ;;
  start) start ;; stop) stop ;;
  probe) probe "$arg" ;;
  evidence) ls -1d .verify/*/ | tail -5; exit 0 ;;
  *) echo "usage: verify.sh <l0|l1|l2|all|start|stop|probe <feature>|evidence>"; exit 2 ;;
esac
rc=$?; echo "evidence: $EV"; exit $rc
