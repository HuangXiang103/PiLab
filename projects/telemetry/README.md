# Linux 定时采集器

这个 C 程序在 Linux 客机内运行，定时读取内核提供的运行时间、负载和可用的温度数据。无需外接硬件或管理员权限。

## 编译和运行

```sh
cd ~/projects/telemetry
make test
./build/telemetry --output metrics.csv --interval-ms 500 --count 5
cat metrics.csv
```

每隔 500 毫秒采样一次，写完 5 行后退出。再次运行会追加记录。程序检查表头并给输出文件加锁，避免两个采集进程同时写入。请使用已有目录下的专用 CSV 文件。

省略 `--count` 可持续采集，按 Ctrl+C 停止。默认每秒写入当前目录的 `telemetry.csv`。每行写完都会刷新缓冲区，可在另一个终端用 `tail -f telemetry.csv` 查看。

| 字段 | 读取方式与含义 |
| --- | --- |
| `unix_ms` | 系统时间戳，单位为毫秒。系统校时可能改变它。 |
| `uptime_s` | `/proc/uptime` 第一列，系统已运行的秒数。 |
| `load_1m` | `/proc/loadavg` 第一列，最近一分钟的平均负载，单位不是百分比。 |
| `temp_c` | `/sys/class/thermal/thermal_zone0/temp` 换算为摄氏度。节点缺失或不可读时留空。虚拟机读数不能代表物理板温。 |
| `expirations` | 本次读取定时器时累计到期的次数。大于 1 表示进程未能逐次响应定时器。 |

## 读代码和调试

从 `run()` 看起。单调时钟驱动 `timerfd`，系统校时不会改变采样间隔。`poll()` 同时等待定时器和 `signalfd`，收到 SIGINT 或 SIGTERM 时结束采集。即使多个周期连续到期，程序也只记录一次当前测量值。

`make test` 会在临时目录中检查行数、追加写入、非法参数、文件锁和 SIGTERM 退出。默认编译参数包含 `-Og -g`。如果已安装 GDB，可以在 `sample()` 处停几秒后继续，观察下一行的 `expirations`。

```sh
gdb --args ./build/telemetry --output debug.csv --interval-ms 500 --count 3
# 在 GDB 中依次执行 tbreak sample、run、print ticks、continue
```

## 可选的用户服务

在已运行 systemd 用户管理器的会话中，可从项目目录执行以下命令。服务文件假定程序位于 `~/projects/telemetry/build/telemetry`。每 5 秒写一行，文件保存在用户运行时目录，注销后可能被清理。

```sh
mkdir -p ~/.config/systemd/user
cp telemetry.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user start telemetry.service
systemctl --user status telemetry.service --no-pager
# 等待至少 5 秒
tail "$XDG_RUNTIME_DIR/pilab-telemetry.csv"
systemctl --user stop telemetry.service
```
