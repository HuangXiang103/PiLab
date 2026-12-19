# PiLab · 嵌入式 Linux 与具身智能工作台

[English](README.en.md) · [安装与排障](setup/README.md) · [机器人装配](机器人工作台.md) · [固件与电路](固件与电路.md) · [Linux 工程](projects/README.md) · [外设驱动](projects/pilab_peripherals/README.md) · [ROS 2](projects/ros/README.md) · [测试](test/README.md)

在 Windows 上装配机器人、编译单片机固件，再把控制程序和 Linux 驱动放到 ARM64 虚拟机里运行。工作台可切换中文和英文。三维场景、编辑器、编译工具和虚拟机都在本机运行。

![四驱车的装配树、零件库和三维视图](preview/studio.png)

## 打开工作台

**已经装好环境**时，双击 [启动实验室.cmd](启动实验室.cmd)。可先装配，等右上角显示「树莓派已连接」再做内核或 ROS 实验。使用结束后保存项目，退出编辑和运行中的任务，双击 [安全关机.cmd](安全关机.cmd)。关闭网页会保留虚拟机。

**刚克隆仓库**时，请在仓库根目录打开 PowerShell。先用 Node.js 22.13 或更新版体验三维装配、电路与本地运动仿真。

```powershell
npm ci
npm run preview
```

访问 [本机预览](http://127.0.0.1:8787/)，用 Ctrl+C 结束。需要 Linux、ROS 2 和固件工具时，在 Windows x64 安装 Python 3.12+ 和 OpenSSH 客户端，选择本地 NTFS 短路径，建议预留 35 GiB 空间。首次安装需联网并等待系统初始化和编译完成。

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\setup.ps1 -Profile Full
npm run doctor -- --guest --full
npm start
```

[安装说明](setup/README.md)包含 `Pi`、`MCU` 分开安装、换端口、恢复中断安装和数据备份。仓库只存放源码、配置、示例、说明及界面截图。虚拟磁盘、登录凭据、工具链和用户模型留在本机。[第三方软件清单](THIRD_PARTY.md)列出了软件来源、锁文件和许可证位置。

## 第一次实验

想直接改现成工程时，在仓库根目录运行 `npm run samples`。它会在 `samples/output` 下创建一个新目录，包含[六个可编辑示例](samples/README.md)、动作、场地、加工图、ROS 描述包和便于分享的 `PiLab-Demos.zip`。生成器使用本机 Chrome 或 Edge，只需装好预览环境。

1. 打开「机器人工作台」，点「新建」，选择「探索者 · 四驱车」。在装配树中选中激光雷达，按 G 移动，按 M 点击两个表面点测距。拖动空白区域可绕模型旋转。
2. 点「运行仿真」，在「编程」里运行前进 400 mm、左转 90°、再前进 300 mm 的示例。可切换场景、放置障碍、记录轨迹并下载 CSV。
3. 在仿真页连接 ROS 2，打开内嵌「Linux 终端」。点「相机像素」后按回车，让树莓派程序处理场景的机载相机数据。先用 Ctrl+C 结束，再断开 ROS 2。
4. 切到「单片机」，选择 STM32F103 或 ESP32-S3-WROOM。启动固件后依次发送 `3000`、`2400`、`2200`，观察串口和报警灯滞回。点「编辑源码」可修改、保存和重新编译。
5. 返回装配，按 Ctrl+S 导出 `.robot.json`。模型原文件合计超过 64 MiB 时自动导出 `.robot.zip`。这两种格式都保留原模型、程序、姿态和场地。自动保存以浏览器和端口为单位，换浏览器、从预览切换到完整环境或清理站点数据前先导出。

## 工作区

| 想做什么 | 从哪里开始 |
| --- | --- |
| 从零搭建整机 | [机器人工作台](机器人工作台.md)有 16 套整机和 8 个场景。编辑位置、尺寸、颜色、关节、父子关系，使用吸附、镜像、拆解和测量工具。[布置场地](preview/field-custom.png)可按米输入 ROS 坐标，用同一条测试路线比较不同机器。可在「三维装配」将原项目复制到新工作台。 |
| 自己设计安装底板 | 在零件库下点「设计底板」，输入板材、圆角、孔距与支柱尺寸。可将树莓派 4B 对齐到 58 × 49 mm 的支柱组，导出 STEP、DXF 和钻孔表。见[底板设计与校验](机器人工作台.md#设计安装底板)。 |
| 调试宇树 Go2 模型 | 「新建」→「宇树 Go2」→「下载并打开」。也可用 `npm run go2` 生成离线包。支持 42 个连杆、12 轴示教、四足步态、前置相机与平面激光扫描。[试跑 Go2](机器人工作台.md#宇树-go2) |
| 导入自己的设计 | 可在有有效许可的 Windows 电脑上[转换 SOLIDWORKS 原件](solidworks/README.md)，或直接导入 STEP、STL、OBJ、GLB、URDF 和网格 ZIP。可以拆分多实体 STEP，重新分配转轴，导出 ROS 描述包。将 ZIP 拖到 [模型送到Linux.cmd](模型送到Linux.cmd) 可检查并传到虚拟机。 |
| 选器件和接线 | [器件库](preview/catalog-controllers.png)含 17 类、426 种零件。按型号、用途、接口或可用能力筛选。304 种可放入电路实验，提供 31 个模板。120 种有单片机信号适配。各项能力有重叠。 |
| 修改固件 | [单片机实验.cmd](单片机实验.cmd) 可独立运行。支持 [8 个 STM32 配置](stm32/README.md)、[4 个 ESP32 配置](esp32/README.md)、[3 个 AVR 配置](avr/README.md)和 [2 个 RP2040 配置](pico/README.md)。 |
| 开发 Linux 项目 | 「开发终端」→「Linux 工程」可新建 8 种工程，包括内核模块与设备树、C++ 底盘、IIO、CAN 和 Modbus。另有 [VSCode开发.cmd](VSCode开发.cmd)、[开发终端.cmd](开发终端.cmd) 和 Linux 桌面。它们连接同一台虚拟机。 |
| 在 Windows 写驱动 | 用 VS Code 打开 [PiLab.code-workspace](PiLab.code-workspace)，选中 `projects/pilab_alarm/pilab_alarm.c`，保存后按 Ctrl+Shift+B。树莓派会在临时目录编译，把 `.ko` 和 `.dtbo` 传回 Windows。见[本地构建说明](projects/README.md#用-vs-code-在本机编辑并在树莓派编译)。 |
| 验证驱动 | 「开发终端」→「Linux 外设」运行 [I²C、SPI、IIO、GPIO 与 SocketCAN 实验](projects/pilab_peripherals/README.md)。另有[设备树报警驱动](projects/pilab_alarm/README.md)、[定时采集器](projects/telemetry/README.md)和 [C 入门](work/README.md)。 |
| 调试机器人 | [ROS 2 Jazzy](projects/ros/README.md)控制速度和关节，处理里程计、激光、距离和图像。支持[夹爪坐标定位](preview/teach-arm.png)和[多关节示教回放](preview/ros-teach-dog.png)。差速及履带底盘也可以由板上示例固件通过串口驱动。 |

[底板设计](preview/plate-plan.png) · [树莓派对孔装配](preview/plate-pi.png) · [整机模板](preview/preset.png) · [四足](preview/ws-dog.png) · [机械臂](preview/ws-arm.png) · [STEP 拆分](preview/split.png) · [电路](preview/electronic.png) · [固件编辑](preview/firmware-editor.png) · [IIO 波形](preview/linux-iio.png) · [Linux 源码](preview/linux-editor.png) · [视觉节点](preview/linux-vision.png)

## 数据和仿真范围

- QEMU 模拟 Raspberry Pi 4B，4 核、2 GiB 内存。Raspberry Pi OS Lite 64 位系统的根分区为 **20 GiB**。虚拟 SD 卡为 32 GiB 稀疏文件，另有启动分区和未分配空间。用 `lsblk`、`df -h /` 查看。可参考 [QEMU 树莓派机型说明](https://www.qemu.org/docs/master/system/arm/raspi.html)。
- 设备树、内核模块、用户程序和 ROS 节点在 ARM64 Linux 运行。单片机固件在各自的仿真器执行。外设寄存器、板卡接点、传感器值、运动和碰撞使用简化模型。内置四足模板和可选的宇树 Go2 模型均在本地仿真，未接入宇树真机 SDK。上机前需核对原理图、引脚、电源、时序、载荷和安全保护。
- 使用可信的本地项目。`pi` 在虚拟机内可免密使用 sudo。请勿向局域网开放工作台、转发会话链接或分享 `.state`。本机 Windows 项目和虚拟机项目各自保存，见[项目同步说明](projects/README.md)。[检查环境.cmd](检查环境.cmd) 可以检查主机依赖，完整检查请运行 `npm run doctor -- --guest --full`。
