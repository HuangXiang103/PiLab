# STM32 裸机开发

先在项目根目录运行一次 [MCU 安装](../setup/README.md)。双击 [单片机实验.cmd](../单片机实验.cmd)，在顶部选择 STM32，选择板卡后点击「编译」和「启动」。固件实际运行在 QEMU 或 Renode 的 Cortex-M 模型上。串口使用 USART1。

| CLI 名称 | 实验目标 | 仿真配置 | 链接 Flash / RAM |
| --- | --- | --- | --- |
| `stm32f100` | F100 Discovery | QEMU `stm32vldiscovery` | 128 / 8 KiB |
| `stm32f205` | F205 Netduino 2 | QEMU `netduino2` | 1024 / 128 KiB |
| `stm32f405` | F405 Olimex | QEMU `olimex-stm32-h405` | 1024 / 128 KiB |
| `stm32l475` | L475 IoT Discovery | QEMU `b-l475e-iot01a` | 1024 / 96 KiB |
| `bluepill` | F103 Blue Pill | Renode `stm32f103` | 64 / 20 KiB |
| `blackpill` | F411 Black Pill | Renode `stm32f4` | 512 / 128 KiB |
| `f407` | F407 Discovery | Renode `stm32f4` | 1024 / 128 KiB |
| `h743` | H743 | Renode `stm32h743` | 2048 / 128 KiB DTCM |

表中容量为当前示例的链接配置。F411 和 F407 共用 F4 外设模型。核对覆盖范围可查看 [QEMU STM32 机型](https://www.qemu.org/docs/master/system/arm/stm32.html)、[Renode F103](https://github.com/renode/renode/blob/master/platforms/cpus/stm32f103.repl)、[F4](https://github.com/renode/renode/blob/master/platforms/cpus/stm32f4.repl) 和 [H743](https://github.com/renode/renode/blob/master/platforms/cpus/stm32h743.repl) 描述。

## 修改和测试

在仓库根目录运行。修改 [app.c](app.c) 后要重新编译使用的每种配置。查看 [startup.c](startup.c) 了解启动和中断向量，[stm32.mjs](stm32.mjs) 负责选择工具链与仿真器。产物在 `.state/stm32/<目标>/`。

```powershell
node stm32/stm32.mjs list
node stm32/stm32.mjs build bluepill
node stm32/stm32.mjs run bluepill
# 在另一次会话中验证全部配置
node stm32/stm32.mjs build all
node stm32/test.mjs
```

看到 `READY` 后每行输入一条[实验串口命令](../固件与电路.md)。例如 `io 1 4095` 应返回目标脉宽 2500 µs。`guard 120 140 140` 让示例的前进轮速归零。按 Ctrl+C 退出。仿真器负责执行指令与串口通信，传入的外设读数以及电机和脉宽目标由实验协议提供。
