#!/usr/bin/env bash
# app-polish inventory: the numbers that say where a codebase stands, before and after. Run from the repo root.
# Usage: inventory.sh [src dirs…]   (default: apps packages src lib app components server)
set -uo pipefail
dirs=("$@"); [ ${#dirs[@]} -eq 0 ] && for d in apps packages src lib app components server web; do [ -d "$d" ] && dirs+=("$d"); done
files() { find "${dirs[@]}" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.jsx' -o -name '*.mts' -o -name '*.py' -o -name '*.vue' -o -name '*.svelte' \) \
  -not -path '*/node_modules/*' -not -path '*/.next/*' -not -path '*/dist/*' -not -path '*/out/*' -not -path '*/build/*' -not -path '*/public/*' -not -path '*/vendor/*' -not -name '*.min.*' 2>/dev/null; }
css() { find "${dirs[@]}" -type f \( -name '*.css' -o -name '*.scss' \) -not -path '*/node_modules/*' -not -path '*/.next/*' -not -path '*/out/*' -not -path '*/public/*' -not -path '*/vendor/*' 2>/dev/null; }
echo "## Size"; echo "source files: $(files | wc -l), lines: $(files | xargs cat 2>/dev/null | wc -l)"
echo; echo "## Largest files (split candidates > 300 lines)"; files | xargs wc -l 2>/dev/null | grep -v ' total$' | sort -rn | awk '$1>300' | head -20
echo; echo "## Files without a header comment (first line not a comment)"
n=0; for f in $(files); do head -3 "$f" | grep -qE '^\s*(//|/\*|\*|#|"""|<!--)' || { n=$((n+1)); [ -n "${VERBOSE:-}" ] && echo "  $f"; }; done; echo "$n  (VERBOSE=1 lists them)"
echo; echo "## Config scattered: env reads outside a config module"
files | grep -viE 'config|test|spec' | xargs grep -lE 'process\.env|os\.environ|import\.meta\.env' 2>/dev/null | wc -l
echo; echo "## Escape hatches"; echo "any: $(files | xargs grep -hoE ':\s*any\b|as any\b' 2>/dev/null | wc -l)  ts-ignore: $(files | xargs grep -ho '@ts-ignore\|@ts-expect-error' 2>/dev/null | wc -l)  eslint-disable: $(files | xargs grep -ho 'eslint-disable' 2>/dev/null | wc -l)  'as Error': $(files | xargs grep -ho 'as Error' 2>/dev/null | wc -l)"
echo; echo "## Design system"
echo "colour literals in CSS outside tokens files: $(css | grep -vi token | xargs grep -hoE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' 2>/dev/null | wc -l)  (target: 0)"
echo "px font-sizes in CSS: $(css | xargs grep -hoE 'font-size:\s*[0-9.]+px' 2>/dev/null | wc -l)  (target: 0, use rem tokens)"
echo "inline style={{…}} in JSX: $(files | xargs grep -ho 'style={{' 2>/dev/null | wc -l)"
echo "100vh (iOS bug, use dvh/svh): $(css | xargs grep -ho '100vh' 2>/dev/null | wc -l)"
echo; echo "## Tooling present"
for t in knip eslint vitest jest playwright prettier; do [ -d node_modules/$t ] || [ -d node_modules/@playwright/test ] && [ $t = playwright ] && { echo "$t: yes"; continue; }; [ -d node_modules/$t ] && echo "$t: yes" || echo "$t: no"; done
[ -f package.json ] && { echo "scripts:"; node -e 'const s=require("./package.json").scripts||{};for(const k in s)console.log("  "+k+": "+s[k])'; }
echo; echo "## Agent onboarding"; for f in CLAUDE.md AGENTS.md STATUS.md LOG.md docs/ARCHITECTURE.md docs/DESIGN-SYSTEM.md docs/TELEMETRY.md; do [ -e "$f" ] && echo "$f: yes" || echo "$f: MISSING"; done
[ -d node_modules/knip ] && { echo; echo "## knip"; npx knip --no-progress 2>/dev/null | tail -25; }
