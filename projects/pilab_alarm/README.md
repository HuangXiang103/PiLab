# 在树莓派 Linux 中调试设备树和内核模块

本实验用设备树创建一个平台设备。Linux 根据 `compatible = "pilab,alarm-v1"` 匹配驱动，驱动读取两个阈值并创建 sysfs 文件。模块加载、设备绑定和属性读写都在客机内核中实际运行。ADC 读数由软件输入，LED 是驱动中的状态位。真实的引脚电平、ADC 精度、中断时序和外部电路仍需在硬件上验证。

## 先观察滞回

在树莓派终端运行以下命令。默认账号 `pi` 通过 `gpio` 组写入 `sample`。

```bash
cd ~/projects/pilab_alarm
dev=/sys/bus/platform/devices/pilab-alarm
for raw in 0 2400 2600 2400 2200 2400; do
    echo "$raw" > "$dev/sample"
    cat "$dev/state"
done
```

`sample` 接受 0 到 4095 的十进制整数。`state` 每行依次显示原始值、毫伏数、LED 状态、上阈值、下阈值。毫伏数按 `raw × 3300 ÷ 4095` 四舍五入。读数达到 2600 时亮，降至 2200 时灭。三次输入 2400，第三列依次是 0、1、0。

## 测试和调试

测试期间请暂停其他写入 `sample` 的程序。脚本按默认阈值检查设备树、绑定、边界、换算和非法输入，退出时恢复原始读数和灯状态。`--reload` 还会短暂卸载并重新插入已安装的模块，验证设备重新绑定并恢复组写权限。

```bash
sudo bash test.sh
sudo bash test.sh --reload
readlink -f "$dev/of_node"
readlink -f "$dev/driver/module"
od -An --endian=big -tu4 "$dev/of_node/threshold-high"
systemctl status pilab-alarm --no-pager
sudo journalctl -b -u pilab-alarm --no-pager
sudo dmesg | grep -i pilab
```

## 改代码并重新安装

在客机项目目录编译。若缺少 `/lib/modules/$(uname -r)/build`，先核对运行内核与头文件版本。

```bash
make
make dtbo
modinfo ./pilab_alarm.ko
dtc -I dtb -O dts pilab-alarm.dtbo
sudo bash install.sh
sudo bash test.sh
```

`make` 生成 `pilab_alarm.ko`，`make dtbo` 将 `pilab-alarm-overlay.dts` 编译为 `pilab-alarm.dtbo`。仅编译时，内核仍使用当前版本。`install.sh` 更新 `/usr/local/lib/pilab-alarm/` 中的安装副本。开机时 `pilab-alarm.service` 通过 configfs 把叠加层写入 `/sys/kernel/config/device-tree/overlays/pilab-alarm/dtbo`，随后插入模块，并把 `sample` 设为 `gpio` 组可读写。

想改变开关点时，修改 DTS 里的 `threshold-high` 和 `threshold-low`，确保上阈值大于下阈值。重新编译安装后读取 `state` 的最后两列确认。测试脚本使用 2600 和 2200 作为基准，改变阈值后需同步调整边界用例。
