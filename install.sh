#!/usr/bin/env bash
# Install Mart's skills.
#   ./install.sh                  every skill into ~/.claude/skills
#   ./install.sh delusional ambitious
#   ./install.sh --agents         also into ~/.agents/skills (Codex, opencode)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dests=("$HOME/.claude/skills")
picked=()
for a in "$@"; do
  case "$a" in
    --agents) dests+=("$HOME/.agents/skills") ;;
    -h|--help) sed -n '2,5p' "$0"; exit 0 ;;
    *) picked+=("$a") ;;
  esac
done
[ ${#picked[@]} -eq 0 ] && for d in "$here"/skills/*/; do picked+=("$(basename "$d")"); done
for s in "${picked[@]}"; do
  [ -f "$here/skills/$s/SKILL.md" ] || { echo "unknown skill: $s" >&2; exit 1; }
  for dest in "${dests[@]}"; do
    mkdir -p "$dest"
    if [ -e "$dest/$s" ] && ! diff -rq "$here/skills/$s" "$dest/$s" >/dev/null 2>&1; then
      mv "$dest/$s" "$dest/$s.bak-$(date +%Y%m%d%H%M%S)"
      echo "  backed up your existing $dest/$s"
    fi
    rm -rf "${dest:?}/$s"; cp -R "$here/skills/$s" "$dest/$s"
  done
  echo "✓ $s"
done
echo "Done. Restart your agent session so it picks the skills up."
