#!/bin/bash
# Run in Raspberry Pi OS after apt-get update: sudo bash install-desktop.sh [--cjk] [--manual]
set -euo pipefail
if (( EUID != 0 )) || ! id pi >/dev/null 2>&1; then
    echo "Run as root in the PiLab guest with the pi account." >&2
    exit 1
fi
packages=(tigervnc-standalone-server openbox lxpanel pcmanfm xterm
          x11-xserver-utils xauth dbus-daemon fonts-dejavu-core adwaita-icon-theme)
autostart=enable
installed=false
for arg in "$@"; do
    case "$arg" in
        --manual) autostart=disable ;;
        --installed) installed=true ;;
        --cjk) packages+=(fonts-wqy-microhei) ;;
        *) echo "Unknown argument: $arg" >&2; exit 2 ;;
    esac
done
export DEBIAN_FRONTEND=noninteractive
if [[ $installed == true ]]; then
    for package in "${packages[@]}"; do
        [[ $(dpkg-query -W -f='${db:Status-Status}' "$package") == installed ]] || exit 1
    done
else
    apt-get -y -o Acquire::Retries=3 -o DPkg::Lock::Timeout=120 \
        install --no-install-recommends "${packages[@]}"
fi

# Keep PiLab's launchers separate from any normal LXDE profile.
install -d /etc/xdg/lxpanel/pilab/panels /usr/local/libexec
cat >/etc/xdg/lxpanel/pilab/panels/panel <<'PANEL'
Global {
    edge=bottom
    widthtype=percent
    width=100
    height=36
    iconsize=24
    setdocktype=1
    setpartialstrut=1
}
Plugin {
    type=menu
    Config {
        name=PiLab
        image=/usr/share/lxpanel/images/my-computer.png
        system {
        }
        separator {
        }
        item {
            command=run
        }
    }
}
Plugin {
    type=launchbar
    Config {
        Button {
            id=debian-xterm.desktop
        }
        Button {
            id=pcmanfm.desktop
        }
    }
}
Plugin {
    type=taskbar
    expand=1
    Config {
        MaxTaskWidth=240
        ShowMapped=1
        ShowIconified=1
    }
}
Plugin {
    type=dclock
    Config {
        ClockFmt=%a   %H:%M
        TooltipFmt=%F
    }
}
PANEL

cat >/usr/local/libexec/pilab-desktop <<'SESSION'
#!/bin/bash
set -euo pipefail
export DISPLAY=:1 XAUTHORITY="$XDG_RUNTIME_DIR/Xauthority"
export XDG_MENU_PREFIX=lxde- XDG_CURRENT_DESKTOP=LXDE XDG_SESSION_TYPE=x11
touch "$XAUTHORITY"
xauth add "$DISPLAY" . "$(mcookie)"

# The SSH tunnel authenticates remote clients. Do not expose TCP 5901 to the LAN.
Xtigervnc "$DISPLAY" -auth "$XAUTHORITY" -nolisten tcp -noreset \
    -localhost -UseIPv6=0 -rfbport 5901 -SecurityTypes None \
    -geometry 1280x800 -depth 24 -dpi 96 -FrameRate 20 -desktop 'PiLab' &
server=$!
until xset q >/dev/null 2>&1; do
    kill -0 "$server"
    sleep 0.3
done
if [[ $(ss -Hltne 'sport = :5901' | awk '{print $4}') != 127.0.0.1:5901 ]]; then
    echo 'Expected a single VNC listener on 127.0.0.1:5901.' >&2
    exit 1
fi
xset s off
xsetroot -solid '#12666d' -cursor_name left_ptr
xrdb -nocpp -merge <<'XTERM'
XTerm*faceName: DejaVu Sans Mono
XTerm*faceSize: 11
XTerm*foreground: #e6f3f3
XTerm*background: #102330
XTerm*cursorColor: #71e4bf
XTerm*color4: #74abff
XTerm*color12: #88caff
XTerm*internalBorder: 16
XTerm*saveLines: 5000
XTERM
if [[ -f /usr/share/fonts/truetype/wqy/wqy-microhei.ttc ]]; then
    echo 'XTerm*faceNameDoublesize: WenQuanYi Micro Hei Mono' | xrdb -nocpp -merge
fi
openbox --sm-disable &
wm=$!
lxpanel --profile pilab &
panel=$!
xterm -geometry 94x28+100+85 -title 'PiLab | Raspberry Pi OS' -e bash -c '
    printf "\033[1;36mPiLab\033[0m   Raspberry Pi OS   %s   Linux %s\n\n" "$(uname -m)" "$(uname -r)"
    if [[ -f "$HOME/work/sensor.c" && -f "$HOME/work/Makefile" ]]; then
        cd "$HOME/work"
        printf "Sensor example    make test    make run\n\n"
    fi
    exec bash -i
' &
terminal=$!
sleep 1
kill -0 "$server" "$wm" "$panel" "$terminal"
systemd-notify --ready
# Closing the terminal is normal. Keep the desktop available for reconnections.
wait -n "$server" "$wm" "$panel"
SESSION
chmod 0755 /usr/local/libexec/pilab-desktop

cat >/etc/systemd/system/pilab-desktop.service <<'UNIT'
[Unit]
Description=PiLab local X11 desktop over SSH
After=systemd-tmpfiles-setup.service

[Service]
Type=notify
NotifyAccess=all
User=pi
WorkingDirectory=~
RuntimeDirectory=pilab-desktop
RuntimeDirectoryMode=0700
Environment=LANG=C.UTF-8 XDG_RUNTIME_DIR=/run/pilab-desktop
ExecStart=/usr/bin/dbus-run-session -- /usr/local/libexec/pilab-desktop
Restart=on-failure
RestartSec=5
TimeoutStartSec=90
TimeoutStopSec=15

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl "$autostart" pilab-desktop.service
if ! systemctl restart pilab-desktop.service; then
    journalctl --no-pager -u pilab-desktop.service -n 40 >&2
    exit 1
fi
echo 'PiLab desktop ready. Use SSH -L 127.0.0.1:15901:127.0.0.1:5901 and connect to 127.0.0.1:15901.'
