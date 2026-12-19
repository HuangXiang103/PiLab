#!/bin/bash
# Build in pi's home. Only installation and kernel integration tests use sudo.
set -euo pipefail
cd "$HOME"
test "$(uname -m)" = aarch64
test -d "/lib/modules/$(uname -r)/build"
test -d /sys/kernel/config/device-tree/overlays
test "$(lsblk -bno SIZE /dev/disk/by-partuuid/2956d574-02)" = 21474836480
df -h /
# Provisioning is complete. The locked pi account and the generated host
# identity survive reboots. The Raspberry Pi firmware updater requires hardware.
sudo -n systemctl mask rpi-eeprom-update.service userconfig.service systemd-networkd-wait-online.service
sudo -n touch /etc/cloud/cloud-init.disabled
sudo -n systemctl reset-failed rpi-eeprom-update.service userconfig.service || true
make -C work test
make -C projects/telemetry test
make -C projects/pilab_alarm -j3 check dtbo
sudo -n bash projects/pilab_alarm/install.sh
sudo -n bash projects/pilab_alarm/test.sh
make -C projects/pilab_peripherals -j3 check
sudo -n bash projects/pilab_peripherals/test.sh all
echo 'PiLab ARM64 guest ready.'
