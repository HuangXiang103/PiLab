#!/bin/bash
# Run inside the ARM64 guest. All devices created by this script are ephemeral.
set -euo pipefail
cd "$(dirname "$0")"
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
die() { echo "FAIL  $*" >&2; exit 1; }
((EUID == 0)) || die 'Run sudo bash test.sh'
mode=${1:-all}
case "$mode" in
  all|adc|imu|climate|eeprom|rtc|expander|oled|spi|flash|gpio|can|stream|hold) ;;
  *) die 'Unknown experiment' ;;
esac
exec 9>/run/pilab-peripherals.lock
flock -n 9 || die 'An experiment is already active'
dev=/sys/bus/platform/devices/pilab-io
dt=/sys/kernel/config/device-tree/overlays/pilab-io
gpio=0 can=0 overlay=0 bus=0 iio=0
net=plcan$$
cleanup(){
  local code=$?
  trap - EXIT INT TERM HUP
  set +e
  if ((can)); then ip link del "$net" || code=1; fi
  if ((gpio)); then rmmod gpio_mockup || code=1; fi
  if ((iio)); then rmmod pilab_iio || code=1; fi
  if ((bus)); then rmmod pilab_bus || code=1; fi
  if ((overlay)); then rmdir "$dt" || code=1; fi
  if ((code == 0)); then echo 'PASS  cleanup'; fi
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
wait_for(){
  local path=$1
  for i in {1..50}; do
    if [[ -e $path ]]; then return; fi
    sleep .05
  done
  die "Missing $path"
}
gpio_test(){
  [[ ! -d /sys/module/gpio_mockup ]] || die 'gpio-mockup is already in use'
  modprobe gpio_mockup gpio_mockup_ranges=-1,8 gpio_mockup_named_lines=1
  gpio=1
  local chip='' label path
  for path in /sys/bus/gpio/devices/gpiochip*; do
    [[ $(realpath "$path") == /sys/devices/platform/gpio-mockup.*/gpiochip* ]] || continue
    chip=${path##*/}; break
  done
  [[ $chip ]] || die 'No gpio-mockup chip'
  wait_for "/dev/$chip"
  label=$(gpiodetect | awk -v name="$chip" '$1==name {print $2}')
  [[ $label == *gpio-mockup* ]] || die 'Wrong GPIO provider'
  local pin="/sys/kernel/debug/gpio-mockup/$chip/0"
  wait_for "$pin"
  for value in 0 1 0; do
    echo "$value" > "$pin"
    [[ $(gpioget --numeric -c "$chip" 0) == "$value" ]] || die 'GPIO level mismatch'
  done
  echo "PASS  libgpiod $chip $label  line 0 = 0, 1, 0"
}
can_test(){
  modprobe vcan
  ip link add dev "$net" type vcan
  can=1
  ip link set dev "$net" up
  python3 - "$net" <<'PY'
import socket, struct, sys
packet = struct.Struct("=IB3x8s")
name = sys.argv[1]
with socket.socket(socket.AF_CAN, socket.SOCK_RAW, socket.CAN_RAW) as tx, \
     socket.socket(socket.AF_CAN, socket.SOCK_RAW, socket.CAN_RAW) as rx:
    for sock in (tx, rx):
        sock.bind((name,))
        sock.settimeout(2)
    for channel, left, right in [(0x201, 120, -60), (0x202, 0, 0)]:
        payload = struct.pack("<hh", left, right)
        tx.send(packet.pack(channel, len(payload), payload))
        ident, n, raw = packet.unpack(rx.recv(packet.size))
        if ident != channel or raw[:n] != payload:
            raise SystemExit("SocketCAN echo mismatch")
        print(f"PASS  SocketCAN  {name}  id={ident:03x}  left={left}  right={right}")
PY
}
if [[ $mode == gpio || $mode == all ]]; then gpio_test; fi
if [[ $mode == can || $mode == all ]]; then can_test; fi
if [[ $mode == can || $mode == gpio ]]; then exit 0; fi

[[ ! -d /sys/module/pilab_bus && ! -d /sys/module/pilab_iio && ! -e $dt && ! -e $dev ]] || die 'PiLab buses already in use'
for m in pilab_bus pilab_iio; do
  [[ $(modinfo -F vermagic "./$m.ko") == "$(uname -r) "* ]] || die "Build $m for the running kernel first"
done
for m in industrialio at24 i2c_dev spidev; do modprobe "$m"; done
mkdir "$dt"
overlay=1
cat pilab-io.dtbo > "$dt/dtbo"
insmod ./pilab_iio.ko
iio=1
insmod ./pilab_bus.ko
bus=1
wait_for "$dev/buses"
[[ $dev/of_node -ef /sys/firmware/devicetree/base/pilab-io && $dev/driver/module -ef /sys/module/pilab_bus ]] || die 'Wrong platform device'
read -r I S < "$dev/buses"
[[ $I =~ ^[0-9]+$ && $S =~ ^[0-9]+$ ]] || die 'Bad bus numbers'
ib=/sys/bus/i2c/devices
sb=/sys/bus/spi/devices
wait_for "/dev/i2c-$I"
[[ $(<"$ib/i2c-$I/name") == 'PiLab virtual I2C' ]] || die 'Wrong I2C adapter'
for cs in 0 1; do
  part=spi$S.$cs
  wait_for "$sb/$part/driver_override"
  [[ $(realpath "$sb/$part") == /sys/devices/platform/pilab-io/* ]] || die 'Wrong SPI device'
  echo spidev > "$sb/$part/driver_override"
  if [[ ! -L $sb/$part/driver ]]; then echo "$part" >/sys/bus/spi/drivers/spidev/bind; fi
  wait_for "/dev/spidev$S.$cs"
done
echo "PASS  device tree -> pilab_bus -> i2c-$I + spi$S"
channel(){
  local name=$1 n=$2
  local list=( "$ib/$I-$n"/iio:device* )
  [[ -d ${list[0]} && $(<"${list[0]}/name") == pilab_$name ]] || die "Missing IIO $name"
  printf '%s' "${list[0]}"
}
adc=$(channel adc 004d)
imu=$(channel imu 0069)
climate=$(channel climate 0076)
echo "PASS  ADC, accelerometer, climate -> pilab_iio -> IIO"
if [[ $mode == stream ]]; then
  echo "READY $I $S"
  while IFS= read -r n; do
    [[ $n =~ ^(0|[1-9][0-9]{0,3})$ ]] && ((n <= 4095)) || continue
    echo "$n" > "$dev/adc_raw"
    echo "SAMPLE $(<"$adc/in_voltage0_raw") $(<"$imu/in_accel_x_raw") $(<"$imu/in_accel_y_raw") $(<"$imu/in_accel_z_raw") $(<"$climate/in_pressure_raw") $(<"$climate/in_temp_raw")"
  done
  exit 0
fi
if [[ $mode == hold ]]; then
  echo "Buses active. Use another terminal. Press Enter here to unload."
  read -r -t 3600 || true
  exit 0
fi
if [[ $mode == eeprom || $mode == all ]]; then
  rom="$ib/$I-0050/eeprom"
  wait_for "$rom"
  [[ $ib/$I-0050/driver -ef /sys/bus/i2c/drivers/at24 ]] || die 'at24 binding'
  printf 'PiLab-NVMEM' | dd of="$rom" bs=1 seek=29 conv=notrunc status=none
  [[ $(dd if="$rom" bs=1 skip=29 count=11 status=none) == PiLab-NVMEM ]] || die 'EEPROM mismatch'
  echo "PASS  at24 $I-0050  NVMEM offset=29 data=PiLab-NVMEM"
fi
check_value(){
  local val=$1
  echo "$val" > "$dev/adc_raw"
  if [[ $mode == all || $mode == adc ]]; then
    [[ $(<"$adc/in_voltage0_raw") == "$val" ]] || die 'ADC mismatch'
    echo "PASS  IIO in_voltage0_raw=$val  scale=$(<"$adc/in_voltage0_scale") mV"
  fi
  if [[ $mode == all || $mode == imu ]]; then
    [[ $(<"$imu/in_accel_x_raw") == $(((val - 2048) * 8)) && $(<"$imu/in_accel_z_raw") == 16384 ]] || die 'IMU mismatch'
    echo "PASS  IIO accel x=$(<"$imu/in_accel_x_raw") y=$(<"$imu/in_accel_y_raw") z=$(<"$imu/in_accel_z_raw")"
  fi
  if [[ $mode == all || $mode == climate ]]; then
    [[ $(<"$climate/in_temp_raw") == $((2000+val/4)) && $(<"$climate/in_pressure_raw") == $((96000+val*3)) ]] || die 'Climate mismatch'
    echo "PASS  IIO pressure=$(<"$climate/in_pressure_raw") Pa, temp=$(<"$climate/in_temp_raw") x0.01 C"
  fi
  if [[ $mode == all || $mode == spi ]]; then ./io_demo spi; fi
}
for n in 0 2048 3151 4095; do check_value "$n"; done
if { echo 4096 > "$dev/adc_raw"; } 2>/dev/null; then die 'ADC accepted 4096'; fi
for task in rtc expander oled flash; do
  if [[ $mode == all || $mode == "$task" ]]; then ./io_demo "$task"; fi
done
if [[ $mode == oled || $mode == all ]]; then
  [[ $(<"$dev/pixels") == 4096 ]] || die 'OLED pixel count'
  echo 'PASS  4096 illuminated pixels'
fi
