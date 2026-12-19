#!/bin/bash
# The arguments and files come from setup/install.py's pinned layer archive.
set -euo pipefail
root=/opt/pilab-jazzy
if [[ -e $root ]]; then
    echo "$root exists. Reusing its installed ROS distribution."
    test -s "$root/opt/ros/jazzy/setup.bash"
    exec bash "$(dirname "$0")/setup-ros.sh"
fi
cd "$(dirname "$0")"
sha256sum -c SHA256SUMS
stage=$(mktemp -d /opt/.pilab-jazzy.XXXXXXXX)
trap 'if [[ -d "$stage" ]]; then rm -rf -- "$stage"; fi' EXIT
for layer in {00..05}.tgz; do
    tar --numeric-owner -xf "$layer" -C "$stage"
done
chmod 0755 "$stage"
# Shell hooks expect a writable /dev/null. Validate the layer layout here
# and defer the unprivileged import test until the real bind mounts exist.
test -x "$stage/bin/bash"
test -x "$stage/usr/bin/python3"
test -s "$stage/opt/ros/jazzy/setup.bash"
mv -T "$stage" "$root"
bash setup-ros.sh
