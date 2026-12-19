# AVR · Arduino UNO、Nano、Mega

在仓库根目录完成 [MCU 安装](../setup/README.md)。[app.c](app.c) 使用 AVR-GCC、AVR libc、USART0 和定时器。可以在「单片机」编辑源码，或从 PowerShell 编译和运行。

```powershell
node avr/avr.mjs build all
node avr/test.mjs
node avr/avr.mjs run uno
```

| 参数 | 芯片配置 | QEMU | Flash / SRAM |
| --- | --- | --- | --- |
| `uno` | ATmega328P | uno | 32 / 2 KiB |
| `nano` | ATmega328P | uno | 32 / 2 KiB |
| `mega` | ATmega2560 | mega2560 | 256 / 8 KiB |

示例为 16 MHz AVR C，输出 ELF 和 HEX 到 `.state/avr/<目标>/`。使用 ELF 启动 [QEMU AVR](https://www.qemu.org/docs/master/system/target-avr.html)。Nano 采用 ATmega328P 版本，共用 Uno 模型。板载 USB、引脚映射和模拟电路需要另行核实。Arduino IDE 草图需移植为当前 C 工程，或在自己的工具链构建。

在串口发送 `3000`、`2400`、`2200` 验证滞回，发送 `auto` 恢复采样。完整的串口和实验信号约定见[固件与电路](../固件与电路.md)。
