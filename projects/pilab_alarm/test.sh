#!/bin/bash
# Run inside the PiLab guest. Keep other writers to sample stopped during the test.
set -euo pipefail
die() { echo "FAIL  $*" >&2; exit 1; }
(( EUID == 0 )) || die '请用 sudo bash test.sh 运行。'
reload=0
if (( $# )); then
    [[ $# == 1 && $1 == --reload ]] || die '用法：sudo bash test.sh [--reload]'
    reload=1
fi

dev=/sys/bus/platform/devices/pilab-alarm
node=/sys/firmware/devicetree/base/pilab-alarm
module=/usr/local/lib/pilab-alarm/pilab_alarm.ko
high=2600
low=2200

bound() {
    [[ $dev/of_node -ef $node && $dev/driver -ef /sys/bus/platform/drivers/pilab-alarm &&
       $dev/driver/module -ef /sys/module/pilab_alarm && -f $dev/sample && -f $dev/state ]]
}

cell() { od -An --endian=big -tu4 "$node/$1" | xargs; }
check_state() {
    local raw=$1 led=$2 mv=$(( ($1 * 3300 + 2047) / 4095 )) actual
    actual=$(<"$dev/state")
    [[ $(<"$dev/sample") == "$raw" && $actual == "$raw $mv $led $high $low" ]] ||
        die "期望 $raw $mv $led $high $low，实际 $actual"
}
sample() { printf '%s\n' "$1" >"$dev/sample"; check_state "$1" "$2"; }
grant_access() { chgrp gpio "$dev/sample" && chmod 0660 "$dev/sample"; }

bound || die '没有找到已绑定的 pilab-alarm，请检查 pilab-alarm.service。'
[[ $(tr -d '\0' <"$node/compatible") == pilab,alarm-v1 &&
   $(tr -d '\0' <"$node/status") == okay &&
   $(cell threshold-high) == "$high" && $(cell threshold-low) == "$low" ]] ||
    die '运行中的设备树与项目默认参数不符。'
if (( reload )); then
    [[ -f $module && $(modinfo -F name "$module") == pilab_alarm &&
       $(modinfo -F vermagic "$module") == "$(uname -r) "* ]] ||
        die '已安装的 pilab_alarm.ko 缺失或内核版本不匹配，已取消卸载。'
fi
echo 'PASS  OF /pilab-alarm -> pilab-alarm -> pilab_alarm  (2600/2200)'

read -r original _ previous _ <"$dev/state"
[[ $original =~ ^[0-9]{1,4}$ && $previous =~ ^[01]$ ]] || die '初始状态格式异常。'
check_state "$original" "$previous"
restore() {
    local rc=$?
    trap - EXIT HUP INT TERM
    if (( reload )) && [[ ! -d /sys/module/pilab_alarm ]]; then
        insmod "$module" || die '模块恢复失败，请执行 sudo systemctl restart pilab-alarm。'
    fi
    bound || die '驱动绑定未恢复，请检查 pilab-alarm.service。'
    if (( reload )); then grant_access; fi
    # A sample in the dead band alone cannot restore which side was active.
    printf '%s\n' "$(( previous * 4095 ))" >"$dev/sample"
    sample "$original" "$previous"
    echo "RESTORED  sample=$original led=$previous"
    exit "$rc"
}
trap restore EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

sample 0 0
sample 2400 0
sample 2599 0
sample 2600 1
sample 4095 1
sample 2599 1
sample 2400 1
sample 2201 1
sample 2200 0
sample 2400 0
echo 'PASS  10 samples, millivolt rounding, inclusive thresholds and hysteresis'
for bad in -1 4096 invalid 12x; do
    if { printf '%s\n' "$bad" >"$dev/sample"; } 2>/dev/null; then
        die "意外接受了无效值 $bad"
    fi
    check_state 2400 0
done
echo 'PASS  invalid writes rejected without state changes'

if (( reload )); then
    rmmod pilab_alarm
    [[ $dev/of_node -ef $node && ! -L $dev/driver && ! -e $dev/sample && ! -e $dev/state ]] ||
        die '卸载后设备树节点或 sysfs 属性状态异常。'
    insmod "$module"
    bound || die '重新插入模块后没有绑定设备。'
    grant_access
    check_state 0 0
    sample 2600 1
    echo 'PASS  rmmod, insmod and platform rebind'
fi
