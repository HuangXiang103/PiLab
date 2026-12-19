#!/bin/bash
set -euo pipefail
cd /usr/local/lib/pilab-alarm
dt=/sys/kernel/config/device-tree/overlays/pilab-alarm
dev=/sys/bus/platform/devices/pilab-alarm
case "$1" in
start)
    mkdir "$dt"
    loaded=0
    rollback() {
        if (( loaded )); then rmmod pilab_alarm || true; fi
        rmdir "$dt" || true
    }
    trap rollback ERR
    cat pilab-alarm.dtbo >"$dt/dtbo"
    insmod ./pilab_alarm.ko
    loaded=1
    test -L "$dev/driver"
    test -f "$dev/state"
    chgrp gpio "$dev/sample"
    chmod 0660 "$dev/sample"
    trap - ERR
    ;;
stop)
    if [[ -d /sys/module/pilab_alarm ]]; then rmmod pilab_alarm; fi
    if [[ -d "$dt" ]]; then rmdir "$dt"; fi
    ;;
*) exit 2 ;;
esac
