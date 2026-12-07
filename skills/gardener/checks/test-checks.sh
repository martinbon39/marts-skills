#!/usr/bin/env bash
# Synthetic-repo tests for check.sh + boundaries.mjs. Run: bash test-checks.sh (exit 0 = all pass)
set -u
H=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d); fail=0
chk(){ if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected [$3] got [$2]"; fail=1; fi; }
run(){ bash .claude/checks/check.sh "$@" >/dev/null 2>&1; echo $?; }
cd "$T" && git init -q && mkdir -p .claude/checks src/lib src/app
cp "$H/check.sh" "$H/boundaries.mjs" .claude/checks/
printf 'export const a = 1\n' > src/lib/a.ts
printf "import { a } from '../lib/a.ts'\n// old comment: hack kept from before\nexport const b = a\n" > src/app/b.ts
git add . && git -c user.email=t@t -c user.name=t commit -qm init

cat > .claude/checks/forbidden.ini <<'EOF'
[no-process-env]
pattern = process\.env
paths = src/ :!src/lib/config.ts
why = read config through src/lib/config.ts
EOF
chk "patterns: clean → 0"                 "$(run patterns)" 0
echo 'export const p = process.env.X' > src/app/c.ts
chk "patterns: violation → 1"             "$(run patterns)" 1
mkdir -p src/lib && echo 'export const p = process.env.X' > src/lib/config.ts
printf 'max = 1\n' >> .claude/checks/forbidden.ini
chk "patterns: exception path ignored, ratchet max=1 → 0" "$(run patterns)" 0
rm src/app/c.ts
chk "patterns: below ratchet still → 0"   "$(run patterns)" 0

chk "comments: old hack comment not flagged" "$(run comments)" 0
printf '// workaround: the SDK drops the first event\nexport const d = 1\n' > src/app/d.ts
chk "comments: new workaround comment → 1"   "$(run comments)" 1
printf '// the device rejects labels over 63 UTF-8 bytes\nexport const d = 1\n' > src/app/d.ts
chk "comments: short WHY allowed → 0"        "$(run comments)" 0
printf 'export const d = 1 // @ts-ignore\n' > src/app/d.ts
chk "comments: new @ts-ignore → 1"           "$(run comments)" 1
printf 'x = 1  # for now we keep this\n' > src/app/e.py; rm src/app/d.ts
chk "comments: for-now comment in .py → 1" "$(run comments)" 1
rm src/app/e.py

cat > .claude/checks/boundaries.json <<'EOF'
{ "scan": ["src/"], "layers": { "lib": { "paths": ["src/lib/"] }, "app": { "paths": ["src/app/"], "may_import": ["lib"] } } }
EOF
chk "boundaries: legal graph → 0"          "$(run boundaries)" 0
printf "import { b } from '../app/b.ts'\nexport const x = b\n" > src/lib/x.ts
chk "boundaries: lib imports app → 1"      "$(run boundaries)" 1
rm src/lib/x.ts; mkdir -p src/other && echo 'export const o = 1' > src/other/o.ts
chk "boundaries: unclassified file → 1"    "$(run boundaries)" 1
rm -r src/other
cat > .claude/checks/boundaries.json <<'EOF2'
{ "scan": ["src/"], "layers": { "entry": { "paths": ["src/app/b.ts"], "may_import": ["rest"] }, "rest": { "paths": ["src/"] } } }
EOF2
chk "boundaries: first matching layer wins → 0" "$(run boundaries)" 0
printf "import { b } from '../app/b.ts'\nexport const y = b\n" > src/lib/y.ts
chk "boundaries: catch-all importing the entry → 1" "$(run boundaries)" 1
rm src/lib/y.ts
chk "all: clean → 0"                       "$(run all)" 0

# regressions
cp .claude/checks/forbidden.ini /tmp/fi.$$
printf '[x]\r\npattern = process\\.env\r\npaths = src/app/\r\n' > .claude/checks/forbidden.ini
echo 'export const p = process.env.X' > src/app/c.ts
chk "ini: CRLF file still parsed → 1"      "$(run patterns)" 1
printf '[x]\npattern = process\\.env(\n' > .claude/checks/forbidden.ini
chk "ini: bad regex fails, not green → 1"  "$(run patterns)" 1
printf '[x]\npattern = zzz\nmax = none\n' > .claude/checks/forbidden.ini
chk "ini: non-numeric max → 1"             "$(run patterns)" 1
printf '# only comments\n' > .claude/checks/forbidden.ini
chk "ini: no rule parsed → 1"              "$(run patterns)" 1
printf '[x]\npattern = process\\.env   \npaths = src/app/\nmax = 1\n' > .claude/checks/forbidden.ini
chk "ini: trailing spaces trimmed → 0"     "$(run patterns)" 0
printf 'process.env' > src/app/blob.bin; printf '\0' >> src/app/blob.bin
chk "patterns: binary files ignored → 0"   "$(run patterns)" 0
rm src/app/blob.bin src/app/c.ts; mv /tmp/fi.$$ .claude/checks/forbidden.ini
printf 'export const t = 1\n' > src/app/t.ts; git add . && git -c user.email=t@t -c user.name=t commit -qm base
printf 'export const t = 1\n// hack for now\n' > src/app/t.ts; git -c user.email=t@t -c user.name=t commit -qam hack
chk "comments: committed hack seen with BASE → 1" "$(run comments HEAD~1)" 1
git init -q --bare "$T.up"; git remote add up "$T.up"; git push -q up HEAD~1:refs/heads/main; git fetch -q up; git branch -q -u up/main
chk "comments: default BASE = merge-base with upstream → 1" "$(run comments)" 1
chk "comments: unknown BASE fails → 1"     "$(run comments no-such-ref)" 1
git reset -q --hard HEAD~1
printf '\t// workaround: SDK bug\n' > src/app/tab.go
chk "comments: tab-indented comment → 1"   "$(run comments)" 1
rm src/app/tab.go; mkdir -p src/hackathon && printf '// the device rejects labels over 63 bytes\n' > src/hackathon/w.ts
chk "comments: path is not the comment → 0" "$(run comments)" 0
printf '// write to a temporary file so the rename is atomic\n' > src/hackathon/w.ts
chk "comments: plain 'temporary' WHY → 0"  "$(run comments)" 0
rm -r src/hackathon; mkdir -p src/café && printf '// hack for now\n' > src/café/y.ts
chk "comments: non-ASCII path → 1"         "$(run comments)" 1
rm -r src/café
printf 'const x: number = y // @ts-expect-error -- y is untyped from the vendor sdk\n' > src/app/e.ts
chk "comments: targeted mute with reason → 0" "$(run comments)" 0
printf 'const x: number = y // @ts-expect-error\n' > src/app/e.ts
chk "comments: mute without reason → 1"    "$(run comments)" 1
rm src/app/e.ts
cat > .claude/checks/boundaries.json <<'EOF2'
{ "scan": ["src/"], "aliases": { "@/": "src/" }, "layers": { "lib": { "paths": ["src/lib/"] }, "app": { "paths": ["src/app/"], "may_import": ["lib"] } } }
EOF2
printf "import { b } from '@/app/b'\nexport const z = b\n" > src/lib/z.ts
chk "boundaries: alias import caught → 1"  "$(run boundaries)" 1
printf "// import { b } from '../app/b.ts'\nexport const z = 1\n" > src/lib/z.ts
chk "boundaries: commented import ignored → 0" "$(run boundaries)" 0
printf "const z = 1; import '../app/b'\n" > src/lib/z.ts
chk "boundaries: side-effect import after ; → 1" "$(run boundaries)" 1
rm src/lib/z.ts
rm -rf "$T" "$T.up"; exit $fail
