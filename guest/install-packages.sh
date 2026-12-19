#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
sha256sum -c SHA256SUMS
# All dependencies for this Pi OS release are transferred from the host.
# Keep the guest's usual apt sources and indexes untouched.
export DEBIAN_FRONTEND=noninteractive
# --no-download also disables the file transport used by local paths on
# Trixie. Hide network sources for this invocation and keep file: available.
: > sources.list
mkdir -p sources.list.d
apt-get -o DPkg::Lock::Timeout=180 -o "Dir::Etc::SourceList=$PWD/sources.list" \
    -o "Dir::Etc::SourceParts=$PWD/sources.list.d" --no-install-recommends -y install ./*.deb
if [[ -f install-desktop.sh ]]; then bash install-desktop.sh --cjk --installed; fi
