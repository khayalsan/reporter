#!/usr/bin/env bash
set -euo pipefail

bundle_log=$(mktemp)
trap 'rm -f "$bundle_log"' EXIT

if npm run tauri bundle -- --bundles deb >"$bundle_log" 2>&1; then
  cat "$bundle_log"
  exit 0
else
  bundle_status=$?
fi

cat "$bundle_log"
checksum_error='failed to bundle project: Failed to copy the asset GStreamer plugin: failed to download libgsttauriasset-x86_64.so: hash mismatch of downloaded file'
if ! grep -Fq "$checksum_error" "$bundle_log"; then
  exit "$bundle_status"
fi

echo 'Retrying Debian bundling once after the asset plugin checksum download failure.'
npm run tauri bundle -- --bundles deb
