#!/bin/bash
# The guest's pi user may set up a virtual link. Run the program as pi.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
iface=pltest$$
sudo -n modprobe vcan
sudo -n ip link add dev "$iface" type vcan
trap 'sudo -n ip link del dev "$iface"' EXIT
sudo -n ip link set dev "$iface" up
./can "$iface"
