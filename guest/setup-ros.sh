#!/bin/bash
set -euo pipefail
root=/opt/pilab-jazzy
test -s "$root/opt/ros/jazzy/setup.bash"
# mktemp creates a private staging directory. After extraction the chroot
# root itself must be searchable by the unprivileged ROS process.
test ! -L "$root"
chmod 0755 "$root"
install -d -m 755 /usr/local/libexec "$root/projects" "$root/dev" "$root/proc" "$root/sys"
install -d -m 755 -o pi -g pi /home/pi/projects "$root/home/ubuntu"
cat >/usr/local/libexec/pilab-ros-mount <<'SHELL'
#!/bin/bash
set -euo pipefail
root=/opt/pilab-jazzy
for dir in dev dev/pts dev/shm proc sys projects; do
    from="/$dir"
    if [ "$dir" = projects ]; then from=/home/pi/projects; fi
    if ! mountpoint -q "$root/$dir"; then mount --bind "$from" "$root/$dir"; fi
done
SHELL
chmod 0755 /usr/local/libexec/pilab-ros-mount
cat >/etc/systemd/system/pilab-ros.service <<'UNIT'
[Unit]
Description=PiLab Ubuntu Jazzy project and system mounts
After=local-fs.target
Before=ssh.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/local/libexec/pilab-ros-mount

[Install]
WantedBy=multi-user.target
UNIT
cat >"$root/usr/local/bin/pilab-env" <<'SHELL'
#!/bin/bash
export HOME=/home/ubuntu USER=ubuntu LANG=C.UTF-8 ROS_DOMAIN_ID=68 ROS_AUTOMATIC_DISCOVERY_RANGE=LOCALHOST
source /opt/ros/jazzy/setup.bash || exit 1
cd /projects || exit 1
if [[ $# -eq 0 ]]; then
    echo 'ROS 2 Jazzy | ARM64 | local domain 68 | /projects'
    export PS1='[ROS 2] \w $ '
    exec /bin/bash --norc -i
fi
exec "$@"
SHELL
chmod 0755 "$root/usr/local/bin/pilab-env"
cat >/usr/local/bin/pilab-ros <<'SHELL'
#!/bin/bash
set -e
exec sudo -n /usr/sbin/chroot --userspec=1000:1000 /opt/pilab-jazzy /usr/local/bin/pilab-env "$@"
SHELL
chmod 0755 /usr/local/bin/pilab-ros
systemctl daemon-reload
systemctl enable pilab-ros.service
systemctl restart pilab-ros.service
test -c "$root/dev/null"
mountpoint -q "$root/projects"
