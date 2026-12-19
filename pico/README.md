# Raspberry Pi Pico · RP2040

在仓库根目录完成 [MCU 安装](../setup/README.md)。Pico 与 Pico W 在单片机工作区使用 RP2040 实验配置。它们与运行 Linux 的 Raspberry Pi 4B 有独立的处理器模型和开发流程。

```powershell
node pico/pico.mjs build all
node pico/test.mjs
node pico/pico.mjs run pico
node pico/pico.mjs run picoW
```

按 Ctrl+C 结束当前运行再切换板型。`picoW` 的 W 要大写。编译器使用 Arm GCC，构建产物在 `.state/pico/<目标>/`。查看 [app.c](app.c)、[启动代码](startup.c)、[链接脚本](firmware.ld) 和 [模拟器入口](emulate.mjs)。

示例通过 [rp2040js](https://github.com/wokwi/rp2040js) 运行一个 Cortex-M0+ 核，从 XIP 启动，跳过 Boot ROM。使用 UART0 和定时器中断。Pico W 无线网络、第二核以及真实 USB 引导流程未覆盖。这里构建的二进制用于 PiLab。对照[官方 Pico 资料](https://www.raspberrypi.com/documentation/microcontrollers/pico-series.html)确认实物连接和启动条件。

在串口输入 `drive 90 -90` 查看左右目标值，输入 `io 2 2048` 查看归一化占空比。更多示例见[固件与电路](../固件与电路.md)。
