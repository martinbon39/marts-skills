#!/usr/bin/env bash
# Installs Playwright's WebKit and Firefox on a Debian/Ubuntu host where `sudo npx playwright install-deps` is not
# possible (no root). The missing system libraries are downloaded as .deb packages (apt-get download needs no root) and
# unpacked into $PW_DEPS_DIR (default ~/.local/share/pw-deps); playwright.config.ts points Firefox at them
# (LD_LIBRARY_PATH) and WebKit at Mesa's EGL. Run it from the project root (it uses the project's Playwright).
# WebKit's own launcher resets LD_LIBRARY_PATH to its bundled folders, so the libraries are also linked into its sys/lib.
# Idempotent: run it again after a Playwright upgrade. On a machine with the system deps installed, it is not needed.
set -euo pipefail

DEPS="${PW_DEPS_DIR:-$HOME/.local/share/pw-deps}"
ROOT="$DEPS/root"
LIB="$ROOT/usr/lib/$(dpkg-architecture -qDEB_HOST_MULTIARCH 2>/dev/null || echo x86_64-linux-gnu)"

PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 npx playwright install webkit firefox

# the packages Playwright would install with root, minus the X server, fonts, dictionaries and icon themes
list=$(npx playwright install-deps --dry-run webkit firefox 2>&1 | sed -n 's/^  //p' |
  grep -vE '^(xvfb|xserver-common|emacsen-common|dictionaries-common|timgm6mb-soundfont|user-session-migration|hunspell-en-us|adwaita-icon-theme|hicolor-icon-theme|gtk-update-icon-cache|dconf-service)$' || true)
mapfile -t pkgs <<<"$list"
if [ "${#pkgs[@]}" -lt 20 ]; then echo "playwright install-deps --dry-run listed ${#pkgs[@]} packages: its output changed?" >&2; exit 1; fi
pkgs+=(libbacktrace0) # WebKit needs it, Playwright's list does not name it
# from scratch each time: an older .deb left over must not be unpacked over a newer one
rm -rf "$DEPS/debs" "$ROOT"
mkdir -p "$DEPS/debs" "$ROOT"
(cd "$DEPS/debs" && apt-get download "${pkgs[@]}" >/dev/null)
for deb in "$DEPS"/debs/*.deb; do dpkg -x "$deb" "$ROOT"; done

# glvnd looks the Mesa EGL driver up by bare name in the system path: give it the unpacked one
sed -i "s|\"library_path\" *: *\"[^\"]*\"|\"library_path\" : \"$LIB/libEGL_mesa.so.0\"|" "$ROOT/usr/share/glvnd/egl_vendor.d/50_mesa.json"

shopt -s nullglob
for wk in "$HOME"/.cache/ms-playwright/webkit-*/minibrowser-wpe; do
  mkdir -p "$wk/sys/lib"
  for so in "$LIB"/*.so* "$LIB"/libproxy/*.so*; do
    # WebKit's own libraries in sys/lib are files, never replaced; links from an earlier run are refreshed
    [ -e "$wk/sys/lib/$(basename "$so")" ] && [ ! -L "$wk/sys/lib/$(basename "$so")" ] || ln -sfn "$so" "$wk/sys/lib/"
  done
done
echo "browser deps ready in $DEPS"
