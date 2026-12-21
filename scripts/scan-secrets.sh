#!/usr/bin/env bash
# Docs: docs/scripts/scan-secrets.md
#
# Scan this branch's history for committed secrets: every commit reachable from HEAD, under
# gitleaks' default rules and this repository's own in .github/.gitleaks.toml, with secrets
# redacted from the output. The Check for Secrets workflow runs the same script, through
# make scan-secrets, so a scan here and one in CI use the same binary and the same rules.
#
# The binary is gitleaks GITLEAKS_VERSION from its GitHub release, checked against the SHA-256
# pinned below for this platform before it is kept, in a cache outside the repository that
# every worktree shares. A download that fails the check is discarded and nothing runs.
#
# Usage: scripts/scan-secrets.sh
#   GITLEAKS_CACHE  where the binary is kept (default ${XDG_CACHE_HOME:-~/.cache}/zt-decoder-ring/gitleaks)
#
# Exit status: gitleaks' own, 1 on a finding; or 1 when the clone is shallow, the platform has
# no pinned binary, or the download fails or fails its checksum.
set -euo pipefail

GITLEAKS_VERSION=8.30.1

# From gitleaks_8.30.1_checksums.txt in the release.
pinned_sha256() {
  case "$1" in
    darwin_arm64) echo b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5 ;;
    darwin_x64)   echo dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709 ;;
    linux_arm64)  echo e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080 ;;
    linux_x64)    echo 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb ;;
    *) return 1 ;;
  esac
}

die() { echo "❌ $*" >&2; exit 1; }

# The root is the folder above this script. The scan reads git history, so the root must be the
# top of a git work tree: a release extracted without git has no history, and one extracted inside
# another checkout would scan that checkout's. git's own errors show, such as its refusal of a
# folder another user owns. -ef compares the folders themselves, since on a case-insensitive disk
# pwd keeps the case the path was typed in and git gives the real one.
#
# The script itself, through any symlinks to it, so a link elsewhere still finds this folder. cd -P
# then resolves a symlinked folder on the way, rather than stepping back out of it.
src=${BASH_SOURCE[0]}
while [ -L "$src" ]; do
  link=$(readlink -- "$src")
  case "$link" in /*) src=$link ;; *) src=$(dirname -- "$src")/$link ;; esac
done
CDPATH='' cd -P -- "$(dirname -- "$src")/.."
[ -e .git ] || die "$(pwd -P) is not a git checkout, so it has no history of its own to scan."
top=$(git rev-parse --show-toplevel) || die "git could not read $(pwd -P); its message is above."
[ "$top" -ef . ] \
  || die "$(pwd -P) is not the top of a git checkout, so it has no history of its own to scan."
CONFIG=.github/.gitleaks.toml
[ -f "$CONFIG" ] || die "No gitleaks config at $CONFIG."

# A shallow clone holds only part of the history, and a scan of it would pass on what it
# never saw.
[ "$(git rev-parse --is-shallow-repository)" = false ] \
  || die "This clone is shallow, so the scan would miss history. Run git fetch --unshallow first."

case "$(uname -s)" in
  Darwin) os=darwin ;;
  Linux) os=linux ;;
  *) die "No gitleaks is pinned for $(uname -s)." ;;
esac
case "$(uname -m)" in
  x86_64 | amd64) arch=x64 ;;
  arm64 | aarch64) arch=arm64 ;;
  *) die "No gitleaks is pinned for $(uname -m)." ;;
esac
platform="${os}_${arch}"
want=$(pinned_sha256 "$platform") || die "No gitleaks is pinned for $platform."

dir="${GITLEAKS_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/zt-decoder-ring/gitleaks}/$GITLEAKS_VERSION/$platform"
bin="$dir/gitleaks"
if [ ! -x "$bin" ]; then
  archive="gitleaks_${GITLEAKS_VERSION}_${platform}.tar.gz"
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  echo "Fetching gitleaks $GITLEAKS_VERSION for $platform..."
  curl -fsSL -o "$work/$archive" "https://github.com/gitleaks/gitleaks/releases/download/v$GITLEAKS_VERSION/$archive" \
    || die "Could not download $archive."
  got=$(python3 -I -c 'import hashlib, sys; print(hashlib.sha256(open(sys.argv[1], "rb").read()).hexdigest())' "$work/$archive")
  [ "$got" = "$want" ] || die "$archive has SHA-256 $got, not the pinned $want. Nothing was kept."
  tar -xzf "$work/$archive" -C "$work" gitleaks
  mkdir -p "$dir"
  chmod 755 "$work/gitleaks"
  mv "$work/gitleaks" "$bin"
  rm -rf "$work"
  trap - EXIT
fi

have=$("$bin" version 2>/dev/null || true)
[ "${have#v}" = "$GITLEAKS_VERSION" ] \
  || die "$bin reports version '${have}', not $GITLEAKS_VERSION. Delete $dir and run this again."

exec "$bin" git . --config "$CONFIG" --log-opts=HEAD --redact --no-banner --verbose
