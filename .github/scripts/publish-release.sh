#!/usr/bin/env bash
set -euo pipefail

[[ "${GITHUB_EVENT_NAME:-}" == push && "${GITHUB_REF:-}" == refs/heads/main ]]
[[ "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]]

assets_dir=${1:?Pass the directory containing both installers}
version=$(python3 -c 'import json; print(json.load(open("src-tauri/tauri.conf.json"))["version"])')
deb="Reporter_${version}_amd64.deb"
exe="Reporter_${version}_x64-setup.exe"
tag="preview-${GITHUB_SHA}"

[[ -s "$assets_dir/$deb" && -s "$assets_dir/$exe" ]]
mapfile -t files < <(find "$assets_dir" -maxdepth 1 -type f -printf '%f\n' | LC_ALL=C sort)
[[ "${files[*]}" == "$deb $exe" ]]
[[ "$(dpkg-deb --field "$assets_dir/$deb" Package)" == reporter ]]
[[ "$(dpkg-deb --field "$assets_dir/$deb" Architecture)" == amd64 ]]
(
  cd "$assets_dir"
  sha256sum "$deb" "$exe" > SHA256SUMS
  sha256sum -c SHA256SUMS
)

release_json=$(mktemp)
release_tags=$(mktemp)
notes_file=$(mktemp)
verify_dir=$(mktemp -d)
trap 'rm -f "$release_json" "$release_tags" "$notes_file"; rm -rf "$verify_dir"' EXIT

remote_tag_sha() {
  git ls-remote --tags origin "refs/tags/$tag" "refs/tags/$tag^{}" | tail -n1 | cut -f1
}

check_asset_names() {
  mapfile -t names < <(jq -r '.assets[].name' "$release_json" | LC_ALL=C sort)
  [[ "${names[*]}" == "$deb $exe SHA256SUMS" ]]
}

verify_published_release() {
  gh release view "$tag" --json isDraft,isPrerelease,targetCommitish,assets > "$release_json"
  jq -e --arg sha "$GITHUB_SHA" '.isDraft == false and .isPrerelease == true and .targetCommitish == $sha' "$release_json" >/dev/null
  [[ "$(remote_tag_sha)" == "$GITHUB_SHA" ]]
  check_asset_names
  gh release download "$tag" --dir "$verify_dir"
  (
    cd "$verify_dir"
    sha256sum -c SHA256SUMS
  )
}

if gh release view "$tag" --json isDraft,targetCommitish > "$release_json" 2>/dev/null; then
  jq -e --arg sha "$GITHUB_SHA" '.targetCommitish == $sha' "$release_json" >/dev/null
  if jq -e '.isDraft == false' "$release_json" >/dev/null; then
    verify_published_release
    echo "Release $tag already published and verified; leaving its assets untouched."
    exit 0
  fi
  existing_sha=$(remote_tag_sha)
  [[ -z "$existing_sha" || "$existing_sha" == "$GITHUB_SHA" ]]
  gh release delete "$tag" --cleanup-tag --yes
elif [[ -n "$(remote_tag_sha)" ]]; then
  echo "Refusing to reuse tag $tag without a matching release." >&2
  exit 1
fi

git fetch --tags origin
gh api --paginate "repos/$GITHUB_REPOSITORY/releases?per_page=100" \
  --jq '.[] | select(.draft == false) | .tag_name' > "$release_tags"
previous_tag=''
while IFS= read -r candidate; do
  [[ "$candidate" == "$tag" ]] && continue
  if git rev-parse -q --verify "refs/tags/$candidate^{commit}" >/dev/null \
    && git merge-base --is-ancestor "$candidate" "$GITHUB_SHA"; then
    previous_tag=$candidate
    break
  fi
done < "$release_tags"

{
  printf 'Reporter preview for commit `%s` (app version `%s`).\n\n' "$GITHUB_SHA" "$version"
  if [[ -z "$previous_tag" ]]; then
    printf '## First public preview\n\n'
    printf '%s\n' \
      '- Inspect local TCP listeners and bound UDP sockets with process and PID details.' \
      '- Search, filter, sort, copy addresses, and refresh manually or live.' \
      '- Native-style read-only interface with an integrated endpoint inspector.'
  else
    printf '## Changes since %s\n\n' "$previous_tag"
    git log --first-parent --format='- %s (%h)' "$previous_tag..$GITHUB_SHA"
  fi
  printf '\n## Installers\n\n'
  printf '%s\n' \
    "- Windows x64: \`$exe\`" \
    "- Ubuntu 24.04 x64: \`$deb\`" \
    '- Both installers are unsigned previews. There is no automatic updater.' \
    '- Verify downloads with `SHA256SUMS`.'
} > "$notes_file"

title="Reporter preview $(date -u +%Y-%m-%d) (${GITHUB_SHA:0:7})"
gh release create "$tag" "$assets_dir/$deb" "$assets_dir/$exe" "$assets_dir/SHA256SUMS" \
  --target "$GITHUB_SHA" --title "$title" --notes-file "$notes_file" --prerelease --draft
gh release view "$tag" --json isDraft,targetCommitish,assets > "$release_json"
jq -e --arg sha "$GITHUB_SHA" '.isDraft == true and .targetCommitish == $sha' "$release_json" >/dev/null
check_asset_names
gh release edit "$tag" --draft=false
verify_published_release
echo "Published and verified https://github.com/$GITHUB_REPOSITORY/releases/tag/$tag"
