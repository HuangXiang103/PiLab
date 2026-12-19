# 在树莓派内核里调试传感器、总线和 GPIO

打开「开发终端」→「Linux 外设」。先试「实时采样」，把输入调到 `3151`。ADC、三轴加速度、气压和温度会一起变化。点 CSV 保存数据，再停止采样并选「完整自测」。这些操作在 PiLab 虚拟机内编译、加载和验证模块。

## 从命令行重现

在 **PiLab 的 Raspberry Pi OS 终端**运行。仅在实验客机加载自己检查过的驱动。测试一次只允许一个实例，结束时会释放自己创建的设备。若网页正在采样，请先停止。

```bash
cd ~/projects/pilab_peripherals
make -j2 check
sudo bash test.sh all
printf '0\n2048\n3151\n4095\n' | sudo bash test.sh stream
```

「完整自测」验证 GPIO、CAN、设备树、I²C、IIO 和 SPI 路径。`stream` 输出的 `SAMPLE` 列依次为 ADC 原始值、X/Y/Z 原始值、气压 Pa、温度百分之一摄氏度。输入 `3151` 时应读到 `3151 8824 0 16384 105453 2787`。运行中可在另一个终端检查设备。

```bash
# 第一个终端
cd ~/projects/pilab_peripherals
sudo bash test.sh hold
```

```bash
# 第二个终端
dev=/sys/bus/platform/devices/pilab-io
cat "$dev/buses"
echo 3151 | sudo tee "$dev/adc_raw"
for d in /sys/bus/iio/devices/iio:device*; do
    [ -r "$d/name" ] || continue
    printf '%s  ' "$d"
    cat "$d/name"
    if [ "$(cat "$d/name")" = pilab_adc ]; then
        cat "$d/in_voltage0_raw" "$d/in_voltage0_scale"
    fi
done
```

回到第一个终端按回车卸载。`hold` 最长等待一小时。可以配合「Linux 工程」中的 IIO 电压采集模板运行 `make run`。总线和 IIO 序号动态分配，应从设备名或 `buses` 读取。

## 驱动如何连接

[设备树覆盖层](pilab-io-overlay.dts)创建平台设备。[pilab_bus.c](pilab_bus.c) 注册虚拟 I²C 适配器和 SPI 控制器，处理有限的实验寄存器与指令。[pilab_iio.c](pilab_iio.c) 根据设备类型创建 IIO 通道。[io_demo.c](io_demo.c) 在用户态调用 I²C 和 SPI 接口。[test.sh](test.sh) 包含绑定、输入、读回、边界检查和清理步骤。

| `sudo bash test.sh` 的参数 | 实验接口 | 可以核对的内容 |
| --- | --- | --- |
| `adc` | I²C 0x4D | IIO 12 位原始值，电压比例为 3300/4095 mV |
| `imu` | I²C 0x69 | 有符号三轴读数 |
| `climate` | I²C 0x76 | 气压和温度两个通道 |
| `eeprom` | I²C 0x50 | 内核 at24 绑定，NVMEM 跨页写入与读回 |
| `rtc` | I²C 0x68 | 用组合传输读取虚拟机 UTC 时间和 BCD 字段 |
| `oled` | I²C 0x3C | 128 × 64 单色显存，棋盘图案点亮 4096 个像素 |
| `expander` | I²C 0x20 | 端口写入、重复起始和读回 |
| `spi` | SPI CS0 | 通过 spidev 读取 10 位采样 |
| `flash` | SPI CS1 | 识别码、写使能、编程和读回，4 KiB 易失存储 |
| `gpio` | gpio-mockup | 从字符设备依次读取 0、1、0 |
| `can` | SocketCAN | 临时 vcan，CAN_RAW 套接字收发左右轮速与停止帧 |

另一个「报警灯驱动」入口独立调用 [pilab_alarm](../pilab_alarm/README.md)。设备数据由实验驱动在内存中生成，寄存器集合和时序经过简化。设备名称可用于选择实验方向，部署到实物时还需要对照芯片手册和板级设备树。

进一步阅读 Linux 文档中的 [I²C 用户接口](https://docs.kernel.org/i2c/dev-interface.html)、[IIO 核心](https://docs.kernel.org/driver-api/iio/core.html)、[spidev](https://docs.kernel.org/spi/spidev.html) 与 [SocketCAN](https://docs.kernel.org/networking/can.html)。
