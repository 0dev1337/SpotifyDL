#!/bin/sh
# Builds a full-resolution .icns (16–1024 px) from a 1024×1024 PNG with Apple's
# iconutil. `wails3 generate icons` only embeds sizes up to 256 px.
# Usage: make-icns.sh input.png output.icns
set -eu
src="$1"
out="$2"
tmp="$(mktemp -d)"
set_dir="$tmp/icon.iconset"
mkdir -p "$set_dir"
for s in 16 32 128 256 512; do
  sips -z "$s" "$s" "$src" --out "$set_dir/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z "$d" "$d" "$src" --out "$set_dir/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$set_dir" -o "$out"
rm -rf "$tmp"
