# 在 Windows 安装与维护 PiLab

[回到工作台](../README.md) · [English quick start](../README.en.md) · [依赖来源](../THIRD_PARTY.md)

## 选择安装范围

请在仓库根目录的 PowerShell 运行。使用 Windows x64、本地 NTFS 文件夹和简短路径，避免网络盘、同步盘和目录链接。Node.js 需要 22.13 或更高版本并包含 npm。三维显示需要支持 WebGL 2 的浏览器。

| `-Profile` | 安装内容 | 启动方式 |
| --- | --- | --- |
| `Preview` | npm 依赖、代码编辑器。默认选项 | `npm run preview` 或 [预览工作台.cmd](../预览工作台.cmd) |
| `Pi` | 加上 QEMU、Raspberry Pi OS、示例项目、开发工具、桌面、ROS 2 | `npm start` |
| `MCU` | 网页、编译器、QEMU、Renode、各板固件。跳过 Pi OS | `npm run mcu` |
| `Full` | 合并 Pi 与 MCU 两套环境 | `npm start` |

完整安装建议预留 35 GiB 主机可用空间，安装时间视网络、首次启动、ARM 指令仿真和编译速度而定。使用 Python 3.12+、Windows 自带的 `curl.exe`、`tar.exe`、OpenSSH 客户端和 `fsutil.exe`。系统工具需能从命令行调用。ROS 安装从 Docker Hub 拉取已固定摘要的 ARM64 文件层，宿主机无需安装 Docker。

```powershell
node --version
python --version
Get-Command npm.cmd, ssh.exe, scp.exe, ssh-keygen.exe, curl.exe, tar.exe, fsutil.exe
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\setup.ps1 -Profile Full
npm run doctor -- --guest --full
npm start
```

- 指定 Python 可用 `-PythonExe 'C:\Tools\Python312\python.exe'`。Windows 商店的占位程序无法执行安装。
- 需要并排运行两个副本时，为新副本在首次安装增加 `-SshPort 2223`，启动网页前设置 `$env:PILAB_PORT='8775'`。网页地址变化会切换浏览器的本地项目存储。已有磁盘使用原先的 SSH 端口。
- `-SkipBuild` 会跳过单片机批量编译，之后可在工作台逐个编译。此时 `--full` 会列出缺少的固件。
- 安装器下载到项目内并校验软件包。下载中断时可以重跑同一命令。不要同时运行两份安装器。恢复过程保留已有系统和同名项目，已安装的开发与桌面包会被跳过。更新示例项目请先备份，再按[项目同步说明](../projects/README.md)操作。

## 分步检查

从干净仓库先执行 `npm ci`。以下命令可按需分别运行，`core` 已包含 QEMU 和系统盘。`dev`、`desktop`、`ros` 会在已有系统上继续安装相应组件。

```powershell
python setup/install.py core
python setup/install.py dev
python setup/install.py desktop
python setup/install.py ros
node lab.mjs ready
node doctor.mjs --guest
```

`npm run doctor` 只检查主机。`--guest` 需要已启动的虚拟机。`--full` 把完整环境的缺项列为错误。`--json` 输出机器可读报告，`--en` 切换报告语言。[测试说明](../test/README.md)列出了各测试对浏览器、串口和虚拟机的要求。

## 启动与数据位置

| 项目 | 默认设置 |
| --- | --- |
| 网页 | `127.0.0.1:8765` 完整工作台，`8787` 预览，`8788` 单片机。旧版工作台仍在运行时，升级兼容服务可能使用 `8766`。请从启动器打开有权限的页面。 |
| SSH | `127.0.0.1:2222` 转发到客机端口 22。运行 `ssh.exe -F .state/ssh.config pilab`。SSH 私钥在本机生成，首次启动从客机启动分区读取主机公钥。 |
| Linux | Raspberry Pi OS Lite ARM64，4 核，2 GiB 内存。`.state/os.img` 是 32 GiB 稀疏 SD，根分区为 21,474,836,480 字节。`df` 展示文件系统的容量与可用空间。 |
| 桌面 | `pilab-desktop.service` 启动 Openbox 和 X11。VNC 仅监听客机回环地址，通过 SSH 隧道在浏览器显示。 |
| ROS | `pilab-ros.service` 准备 Ubuntu ARM64 环境与挂载。主系统 `~/projects` 映射到 `/projects`，ROS 域为 68。 |
| 临时文件 | `.state/downloads` 保存下载，`.state` 和 `esp32/.state` 保存工具、构建产物和运行状态。`panel/generated` 是自动生成的编辑器。 |

## 排障与备份

- 没有显示「树莓派已连接」时，先看 `.state/boot.log`、`.state/qemu.err` 和 `.state/web-8765.log`。冷启动期间可以先装配。若端口被占用，请检查已有的 PiLab 实例。
- 主机公钥不匹配时先核实当前的磁盘、端口、私钥和备份。不要跳过主机检查。访问信息失效时，使用工作台启动器重新打开。
- Linux 桌面或 ROS 无法启动时，在客机执行 `systemctl status pilab-desktop pilab-ros --no-pager` 和 `journalctl -b -u pilab-desktop -u pilab-ros`。有限的 ARM 算力下，大型编译会让桌面响应变慢。
- 重新编译模块前，确认 `uname -r` 与 `/lib/modules/$(uname -r)/build` 匹配。QEMU 从主机的 `.state/Image` 和 `.state/bcm2711-rpi-4-b.dtb` 启动。更新客机内核之前先备份并安排同步引导文件。
- 先导出浏览器项目、拉取要保留的源码，再退出任务并执行 `npm stop`。关机完成后备份整个本机副本。普通复制工具可能将稀疏镜像展开为 32 GiB。备份含私钥及客机数据，请妥善保管。
