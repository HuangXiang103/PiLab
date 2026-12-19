# ESP32 固件实验

双击 `start.cmd` 启动默认的 LOLIN32。在终端看到 `READY` 后输入 `3000`，按回车，观察报警灯。按 Ctrl+C 退出。运行前先关闭使用同一固件的工作台会话。

## 选择板型

在本目录打开 PowerShell。下表给出本实验的编译配置，Flash 容量是仿真假设。两个 S3 配置和 C3 使用通用开发板参数，未启用 PSRAM。

| 参数 | 开发板 | QEMU 机器 | Flash |
| --- | --- | --- | --- |
| `lolin32` | WEMOS LOLIN32 | esp32 | 4 MiB |
| `s3wroom` | ESP32-S3-WROOM | esp32s3 | 8 MiB |
| `s3mini` | ESP32-S3 SuperMini | esp32s3 | 4 MiB |
| `c3mini` | ESP32-C3 Mini | esp32c3 | 4 MiB |

```powershell
node esp32.mjs run s3mini
```

程序运行在乐鑫 QEMU 的 Xtensa 或 RISC-V 处理器上，使用 UART0 收发数据。传感器输入、报警灯和左右电机指令值由固件模拟。本实验不模拟各板的完整引脚布线、无线通信或电机动力学，不会向实体板烧录程序。

## 串口命令

每行输入一条命令。自动模式每秒更新一次。手动输入后会保持读数。

| 输入 | 可观察的结果 |
| --- | --- |
| `3000` | 输出 `PILAB raw=3000 mv=2418 led=1`，达到 2600 时亮灯 |
| `2400` | 位于滞回区，保持之前的灯状态 |
| `2200` | 报警灯熄灭 |
| `auto` | 恢复自动采样序列 |
| `drive 90 -90` | 返回 `MOTOR 90 -90`，左右目标值范围均为 −200 至 200 |

## 修改、编译和验证

编辑 [pilab/pilab.ino](pilab/pilab.ino)，保存后在本目录执行以下命令。首次完整编译可能需要几分钟。

```powershell
node esp32.mjs build s3mini
node test.mjs s3mini
node esp32.mjs run s3mini
```

`node esp32.mjs build all` 依次编译四个配置。`node test.mjs` 启动四个虚拟芯片，验证真实启动、串口通信、错误输入、滞回控制与自动采样。修改阈值或输出格式后，请同步调整测试预期。

工具、编译产物和虚拟 Flash 位于 `esp32/.state`。推荐在仓库根目录执行 [MCU 安装](../setup/README.md)。也可以单独运行 `python setup/esp.py` 安装项目专用 Arduino CLI、Arduino-ESP32 与两种架构的乐鑫 QEMU，随后运行 `node esp32/esp32.mjs build all`。本机已有相应 Arduino 工具的用户也可查看 [setup.ps1](setup.ps1) 的复制安装选项。

在工作台使用「编辑源码」可修改四款 ESP32 共用的 `.ino`，并向选定的虚拟芯片发送 `io`、`guard` 信号，详见[固件与电路](../固件与电路.md)。物理板的 Flash、PSRAM、USB、无线与电源配置请依据具体模组复核。工具来源见 [Arduino CLI](https://docs.arduino.cc/arduino-cli/getting-started/) 和 [Arduino-ESP32](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html)。
