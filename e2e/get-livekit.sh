#!/usr/bin/env bash
# Downloads LiveKit's open-source media server for the video visit tests.
# The tests start it in dev mode (key "devkey", secret "secret") on
# localhost. Without it, the video tests are skipped.
set -euo pipefail
VERSION="${LIVEKIT_VERSION:-1.14.1}"
DIR="$(cd "$(dirname "$0")" && pwd)/.bin"
if [ -x "$DIR/livekit-server" ] && "$DIR/livekit-server" --version | grep -q "$VERSION"; then
  echo "livekit-server $VERSION already in $DIR"
  exit 0
fi
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) ARCH=linux_amd64 ;;
  Linux-aarch64) ARCH=linux_arm64 ;;
  Darwin-arm64) ARCH=darwin_arm64 ;;
  Darwin-x86_64) ARCH=darwin_amd64 ;;
  *) echo "No LiveKit build for $(uname -s)-$(uname -m)"; exit 1 ;;
esac
mkdir -p "$DIR"
TMP="$(mktemp -d)"
curl -fsSL -o "$TMP/lk.tgz" "https://github.com/livekit/livekit/releases/download/v$VERSION/livekit_${VERSION}_${ARCH}.tar.gz"
tar -xzf "$TMP/lk.tgz" -C "$TMP" livekit-server
mv "$TMP/livekit-server" "$DIR/livekit-server"
rm -rf "$TMP"
"$DIR/livekit-server" --version
