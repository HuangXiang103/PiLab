#!/bin/bash
# Install the validated local build into a root-owned directory in the QEMU guest.
set -euo pipefail
cd "$(dirname "$0")"
if (( EUID != 0 )); then echo "Run sudo bash install.sh" >&2; exit 1; fi
test -d /sys/kernel/config/device-tree/overlays || { echo 'Missing configfs overlays'; exit 1; }
test -s pilab_alarm.ko && test -s pilab-alarm.dtbo || { echo 'Run make && make dtbo first'; exit 1; }
[[ "$(modinfo -F vermagic ./pilab_alarm.ko)" == "$(uname -r) "* ]] || { echo 'Kernel version mismatch'; exit 1; }
node=/fragment@0/__overlay__/pilab-alarm
[[ "$(fdtget -t s pilab-alarm.dtbo "$node" compatible)" == pilab,alarm-v1 ]]
high=$(fdtget -t u pilab-alarm.dtbo "$node" threshold-high)
low=$(fdtget -t u pilab-alarm.dtbo "$node" threshold-low)
[[ "$high" =~ ^[0-9]+$ && "$low" =~ ^[0-9]+$ ]] && (( low < high && high <= 4095 )) || { echo 'Invalid thresholds'; exit 1; }
base=/usr/local/lib/pilab-alarm
if systemctl is-active --quiet pilab-alarm.service; then
    systemctl stop pilab-alarm.service
fi
install -d -m 0755 "$base"
install -m 0644 pilab_alarm.ko pilab-alarm.dtbo "$base/"
install -m 0755 manage.sh "$base/"
install -m 0644 pilab-alarm.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now pilab-alarm.service
cat /sys/bus/platform/devices/pilab-alarm/state
