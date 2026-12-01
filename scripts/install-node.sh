#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

version=24.23.0
target=".runtime/node-v$version"
if [[ -x "$target/bin/node" ]]; then
  test "$("$target/bin/node" --version)" = "v$version"
  test "$(PATH="$PWD/$target/bin:$PATH" npm --version)" = 11.21.3
  exit 0
fi

# SHA-256 values from https://nodejs.org/dist/v24.23.0/SHASUMS256.txt.
case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) platform=darwin-arm64; digest=4826b81554389e505b393282725544a0dbf3604701d6a1f3701810632200c017 ;;
  Darwin-x86_64) platform=darwin-x64; digest=8013a7c72370838f725c1bd38ca6929b80c55feec57a0503b0eae0ed979558b0 ;;
  Linux-aarch64) platform=linux-arm64; digest=2887a787e600588c0bac69748f8544b5627aff1e6957634225e6f59940297d7b ;;
  Linux-x86_64) platform=linux-x64; digest=2fc22187ff0f84142061112bb34fa8e1f5161172f0735b8aa98ba45917fa2369 ;;
  *) printf 'Unsupported platform for the pinned Node.js runtime\n' >&2; exit 1 ;;
esac

mkdir -p .runtime
workspace=$(mktemp -d .runtime/node-download.XXXXXXXX)
archive="node-v$version-$platform.tar.xz"
curl --fail --silent --show-error --location --retry 2 --max-time 90 "https://nodejs.org/dist/v$version/$archive" --output "$workspace/$archive"
printf '%s  %s\n' "$digest" "$workspace/$archive" | shasum -a 256 --check
mkdir "$workspace/node"
tar -xJf "$workspace/$archive" -C "$workspace/node" --strip-components 1
test "$("$workspace/node/bin/node" --version)" = "v$version"
test "$(PATH="$PWD/$workspace/node/bin:$PATH" npm --version)" = 11.21.3
test ! -e "$target"
mv "$workspace/node" "$target"
unlink "$workspace/$archive"
rmdir "$workspace"
