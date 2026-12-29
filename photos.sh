#!/usr/bin/env bash
# Prepares the pictures that pop up over words.
# Put originals in photos/<name>/ (never committed), then run ./photos.sh
# Writes small copies, without GPS or other metadata, to assets/photos/<name>/ and lists them in js/photos_list.js
set -euo pipefail
shopt -s nullglob nocaseglob
cd "$(dirname "$0")"

for dir in photos/*/; do
  name=$(basename "$dir")
  [[ $name =~ ^[a-z0-9-]+$ ]] || { echo "Skipped '$name': use only lowercase letters, digits and dashes"; continue; }
  files=("$dir"*.{jpg,jpeg,png,webp,heic,avif})
  (( ${#files[@]} )) || continue
  mapfile -t files < <(printf '%s\n' "${files[@]}" | sort -V)
  out="assets/photos/$name"
  mkdir -p "$out"
  rm -f "$out"/[0-9][0-9].webp
  i=0
  for file in "${files[@]}"; do
    i=$((i + 1))
    magick "${file}[0]" -auto-orient -resize '720x720>' -strip -quality 78 "$out/$(printf %02d "$i").webp"
  done
  echo "$name: $i pictures"
done

{
  echo "/* Written by photos.sh: how many pictures each folder in assets/photos has. */"
  echo "window.PHOTOS = {"
  for dir in assets/photos/*/; do
    count=("$dir"[0-9][0-9].webp)
    echo "  \"$(basename "$dir")\": ${#count[@]},"
  done
  echo "};"
} > js/photos_list.js
