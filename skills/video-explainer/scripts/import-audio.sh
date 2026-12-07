#!/usr/bin/env bash
# Brings voice clips generated elsewhere (any TTS service: one URL per line) into <folder>/<id>.mp3, re-encoded as mono
# 64 kbit/s mp3 (the format assemble.mjs derives durations from). Input: lines "<id> <url>" on stdin.
#   printf 'v01 https://…\nv02 https://…\n' | import-audio.sh audio-voice/
# Needs curl and ffmpeg.
set -euo pipefail
dir=${1:?usage: import-audio.sh <folder> < lines "id url"}
mkdir -p "$dir"; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
while read -r id url; do
  [ -z "${id:-}" ] && continue
  curl -sfL -o "$tmp/$id" "$url"
  ffmpeg -loglevel error -y -i "$tmp/$id" -ac 1 -ar 44100 -b:a 64k "$dir/$id.mp3"
  rm -f "$dir/$id.words.json"
  echo "ok $id $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$dir/$id.mp3" | cut -c1-5) s"
done
