# PiLab · 嵌入式 Linux 与具身智能工作台

[English](README.en.md) · [快速开始](#快速开始) · [小车实验](#雷达前移后小车会停在哪里) · [Linux 驱动](#在树莓派上开发-linux-驱动) · [单片机](#编译固件和调试电路) · [三维装配](#从自己的模型搭建机器人) · [ROS 2](#用-ros-2-控制机器人) · [测试](#如何验证结果)

**[下载 Windows x64 桌面版 2.1.1](https://github.com/HuangXiang103/PiLab/releases/download/v2.1.1/PiLab-2.1.1-windows-x64.exe)** · [安装与使用](windows/README.md) · [版本说明与 SHA-256](https://github.com/HuangXiang103/PiLab/releases/tag/v2.1.1)

PiLab 让你在一台 Windows 电脑上完成机器人装配、固件编译和嵌入式 Linux 开发。你可以导入自己画的底盘，装上树莓派、轮组、雷达和相机，再让运行在 ARM64 Linux 中的 ROS 2 节点读取传感器、控制小车，最后用轨迹和采样数据检查结果。

**没有开发板也能开始。** 浏览器负责三维场景、电路和交互。QEMU 中的 Raspberry Pi OS 负责编译程序、加载内核模块和运行 ROS 2。单片机固件在对应的处理器仿真器里执行。三个部分可以分开安装，界面支持中英文切换。

![PiLab 机器人工作台，左侧是器件库，中间可旋转查看四驱车，右侧是装配树和零件属性](preview/studio.png)

## 可以做哪些项目

| 你想解决的问题 | 在 PiLab 里动手做 | 可以检查的结果 |
| --- | --- | --- |
| 改了设备树，驱动能否读到参数？ | 修改报警阈值，编译 `.ko` 和 `.dtbo`，在客机内核中验证设备绑定。 | [驱动源码](projects/pilab_alarm/pilab_alarm.c)、sysfs 状态、内核日志 |
| 采集程序怎样处理传感器和总线数据？ | 在虚拟 I²C、SPI 总线上挂载设备，通过 IIO 读取通道，用 SocketCAN 收发帧。 | [IIO 波形](preview/linux-iio.png)、采样 CSV、[外设自测](projects/pilab_peripherals/README.md) |
| 小车离障碍物很近时，固件会怎样处理前进指令？ | 编译 ESP32 或 STM32 示例，把差速或履带底盘的净距和轮速发给固件。 | [串口收发](preview/esp32-new.png)、左右轮目标值、运动轨迹 |
| 换了底板，主控和传感器还装得下吗？ | 导入 STEP，分离实体、调整支柱和孔位，测量安装间隙。 | [三维测距](preview/ruler.png)、STEP 实体、DXF 轮廓、钻孔表 |
| 机械臂能否到达指定位置？机器狗如何抬爪？ | 设置夹爪坐标或编辑多轴姿态，先本地回放，再交给 ROS 2 发送目标。 | [夹爪定位](preview/teach-arm.png)、[四足关节反馈](preview/ros-teach-dog.png)、姿态文件 |
| 相机换了位置，目标方向会怎样变？ | 放置红色标靶，转动相机，让 Python 节点处理车载相机的 RGB 图像。 | [视觉节点](preview/linux-vision.png)输出的红色像素数、质心和水平角 |

## 快速开始

**使用 Windows 桌面版**时，双击下载的 EXE，点底部「示例项目」，导入 `02-rover.robot.json` 即可开始。预览所需的运行库和六个工程都在包内。用「环境管理」按需联网安装树莓派、ROS 2 或单片机工具链。源码开发者可用下方命令。

### 先体验三维装配与运动

使用 Windows x64、Node.js 22.13 或更新版、支持 WebGL 2 的浏览器。在 PowerShell 进入准备存放项目的本地目录，建议选择路径较短的 NTFS 目录。

```powershell
git clone https://github.com/HuangXiang103/PiLab.git
cd PiLab
npm.cmd ci
npm.cmd run preview
```

打开 [本机预览](http://127.0.0.1:8787/)。点「新建」→「探索者 · 四驱车」，拖动空白处绕车旋转，滚轮缩放，双击零件聚焦。点「运行仿真」，用 W、A、S、D 驾驶，空格制动。按 Ctrl+C 结束预览服务。

想用现成工程做实验，在仓库根目录另开一个 PowerShell 窗口运行 `npm.cmd run samples`。生成器默认使用本机 Chrome。使用 Edge 时先执行 `$env:PILAB_BROWSER='msedge'`。

每次生成都会在 `samples/output` 下创建独立目录，里面有[六个可编辑工程](samples/README.md)、配套文件和 `PiLab-Demos.zip`。选一个 `.robot.json` 拖进工作台即可。安装底板、四驱车、全向底盘、机械臂、四足和四旋翼都能在预览模式打开。

### 按开发方向安装工具

| 安装选项 | 适合的工作 | 安装后的启动命令 |
| --- | --- | --- |
| `Preview` | 三维装配、场地、运动、示教、电路。上面的预览命令已满足需要。 | `npm.cmd run preview` |
| `MCU` | 编辑、编译和运行 17 种板卡配置的固件，调试虚拟串口。 | `npm.cmd run mcu` |
| `Pi` | Raspberry Pi OS、内核驱动、Linux 桌面、VS Code 远程开发和 ROS 2。 | `npm.cmd start` |
| `Full` | 同时使用树莓派和单片机工具链。 | `npm.cmd start` |

完整安装需要 Python 3.12+、Windows OpenSSH 客户端及系统自带的 `curl.exe`、`tar.exe` 和 `fsutil.exe`，建议预留 **35 GiB 主机空间**。首次安装需要联网下载依赖、初始化系统盘和编译示例。只做驱动开发可把命令中的 `Full` 换成 `Pi`，只用单片机则换成 `MCU`。

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\setup.ps1 -Profile Full
```

已经装好完整环境时，双击 [启动实验室.cmd](启动实验室.cmd)，等右上角显示「树莓派已连接」。单片机也有[独立启动器](单片机实验.cmd)。换端口、恢复中断安装和备份方法见[安装与排障](setup/README.md)。

## 雷达前移后小车会停在哪里

同一辆车、同一个货箱，控制程序让小车在激光测距接近 **600 mm** 时停下。把雷达向车头移 **50 mm**，程序一行不改，车会停得更早吗？

| 仓储中心里的三步程序 | 回看第一次停车时的轨迹和激光读数 |
| --- | --- |
| ![四驱车已完成靠近、等待和倒车三个动作](preview/lidar-program.png) | ![回看时橙点位于等待阶段，底盘 X 为 0.723 米，正前方激光读数为 0.609 米](preview/lidar-review.png) |

1. 导入 `02-rover.robot.json`。进入「运行仿真」→「编程」，点「回到原点」→「记录轨迹」→「运行程序」。小车靠近货箱，等待 1 秒，再倒车 250 mm。
2. 停止记录，点「回看」，选择「正前方激光」。在曲线最低的水平段读取停车位置。程序结束时小车已经倒退，要比较的是**倒车前**的 X。
3. 返回装配，选中激光雷达，把位置 Z 从 `-92` 改到 `-42` mm，从原点再跑一遍。第三次保留安装位置，只把「激光靠近」目标改到 `550` mm。

| 本机仿真记录 | 雷达位置 Z | 激光目标 | 停车时底盘 X | 雷达读数 | 车头净距 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 原始装配 | −92 mm | 600 mm | 0.723 m | 0.609 m | 0.359 m |
| 前移雷达 | −42 mm | 600 mm | 0.672 m | 0.610 m | 0.410 m |
| 调整目标 | −42 mm | 550 mm | 0.724 m | 0.558 m | 0.358 m |

**雷达量的是从自身到货箱的距离。** 前移后，两次测距几乎一样，底盘却少走了约 51 mm。目标调低 50 mm 后，底盘停回了原位置附近。装配页用 Z 表示前方，单位为毫米。轨迹和 ROS 用 X 表示前方，单位为米。具体读数会随仿真步长和采样时刻略有变化。

[查看逐步实验与 CSV 对比命令](samples/README.md#小车停车实验) · [查看动作控制逻辑](panel/studio/sequence.js) · [查看轨迹字段](panel/studio/recorder.js)

## 在树莓派上开发 Linux 驱动

**Pi / Full** 环境用 QEMU 模拟 Raspberry Pi 4B，提供 4 核、2 GiB 内存和 Raspberry Pi OS Lite ARM64。虚拟 SD 卡为 32 GiB 稀疏文件，**根分区为 20 GiB**。在 Linux 终端用 `uname -m`、`lsblk` 和 `df -h /` 查看架构、分区和剩余容量。

| 在浏览器编辑和构建 Linux 工程 | 给虚拟传感器输入数据并记录 IIO 波形 |
| --- | --- |
| ![Linux 工程源码和构建输出](preview/linux-editor.png) | ![Linux 外设的实时采样曲线](preview/linux-iio.png) |

### 从设备树跟到驱动

打开[设备树覆盖层](projects/pilab_alarm/pilab-alarm-overlay.dts)，找到 `compatible = "pilab,alarm-v1"`。内核用它匹配[平台驱动](projects/pilab_alarm/pilab_alarm.c)。驱动读取上下阈值，通过 sysfs 接收 12 位样本并返回报警状态。

暂停其他写入采样值的实验，在**树莓派终端**运行下面的命令。使用安装时自带的默认阈值。

```bash
dev=/sys/bus/platform/devices/pilab-alarm
for raw in 0 2400 2600 2400 2200 2400; do
    echo "$raw" > "$dev/sample"
    cat "$dev/state"
done
```

三次输入 `2400`，第三列依次是 `0`、`1`、`0`。读数升到 2600 时灯亮，降到 2200 时灯灭，中间区间保留上一次状态。可以继续[检查绑定、修改阈值并重载驱动](projects/pilab_alarm/README.md)，也可以在「开发终端」→「Linux 外设」中测试 I²C、SPI、IIO、GPIO 和 SocketCAN。

### 创建自己的工程

- **直接在虚拟机开发**。打开「开发终端」→「Linux 工程」，选择「新建工程」。[八种模板](projects/README.md#八种工程起点)包含 C、内核模块与设备树、C++ 差速底盘、IIO 电压采集、SocketCAN、通过伪终端测试的 Modbus RTU、Python 和 ROS 2。Ctrl+S 保存，Ctrl+Enter 构建。
- **用 Windows 上的 VS Code 编辑**。打开 [PiLab.code-workspace](PiLab.code-workspace)，选中工程源码，按 Ctrl+Shift+B。客机在临时目录构建，把产物传回 Windows 的 `.state/builds`。也可在仓库根目录用 PowerShell 生成并测试一个新驱动。

```powershell
node lab.mjs ready
node build.mjs new module lab_probe
node build.mjs test projects/lab_probe
```

生成的 `lab_probe.ko` 和 `sample.dtbo` 供后续加载实验使用。构建任务不会自动安装模块。Windows 源码和虚拟机的 `~/projects` 分开保存，`node projects.mjs list` 可以比较两边的工程。需要直接改客机文件时，安装 VS Code 和 Remote - SSH 扩展后使用 [VSCode开发.cmd](VSCode开发.cmd)，或进入[开发终端](开发终端.cmd)和 Linux 桌面。

[本机构建与同步](projects/README.md) · [总线与传感器](projects/pilab_peripherals/README.md) · [C 定时采集器](projects/telemetry/README.md) · [Modbus 示例](preview/linux-rtu.png) · [C 语言入门](work/README.md)

## 编译固件和调试电路

器件库有 **17 类、426 个条目**。可按型号、接口、用途和能力查找主控、电机、驱动器、编码器、传感器、显示与通信模块等。其中 304 个条目提供电路接点，120 个支持与示例固件交换信号。两组有重叠。选择器件时可分别查看三维外形、电路接点和固件能力。

| 从 31 个模板开始连线 | 在单片机上修改并编译程序 |
| --- | --- |
| ![树莓派、面包板和采样电路](preview/electronic.png) | ![固件源码编辑与构建](preview/firmware-editor.png) |

| 系列 | 可运行的 17 种配置 | 固件入口与执行环境 |
| --- | --- | --- |
| [STM32](stm32/README.md) | F100、F205、F405、L475、F103 Blue Pill、F411 Black Pill、F407、H743 | [app.c](stm32/app.c) · QEMU 或 Renode |
| [ESP32](esp32/README.md) | ESP32-S3-WROOM、S3 SuperMini、C3 Mini、WEMOS LOLIN32 | [pilab.ino](esp32/pilab/pilab.ino) · Arduino CLI 编译，乐鑫 QEMU 执行 |
| [AVR](avr/README.md) | Arduino Uno、Nano、Mega | [app.c](avr/app.c) · AVR-GCC 与 QEMU |
| [RP2040](pico/README.md) | Raspberry Pi Pico、Pico W | [app.c](pico/app.c) · rp2040js 单核模型 |

**调试一次串口报警。** 在「单片机」选择 STM32F103 或 ESP32-S3-WROOM，编译并启动。等串口出现 `READY`，依次单独发送 `3000`、`2400`、`2200`。灯应当依次亮、亮、灭。可以把结果与 Linux 驱动的滞回逻辑对照。停止固件后点「编辑源码」，Ctrl+S 保存，Ctrl+Enter 保存并编译。同系列共用源码，改完需分别编译目标配置。

**让固件参与小车控制。** 给差速或履带底盘装上支持的主控，在场地中放一个货箱。进入仿真页的「单片机」启动固件，按住 W 观察左右轮速。示例在前方净距小于 480 mm 时降低前进速度，在 180 mm 及以下停止前进。可单独发送 `guard 120 140 140`，观察固件怎样处理净距只有 120 mm 时的双轮前进请求。

[器件筛选](preview/catalog-controllers.png) · [接线与串口协议](固件与电路.md) · [STM32 舵机信号](preview/stm32-servo.png)

## 从自己的模型搭建机器人

从空白车架开始，或拆开 [16 套整机模板](preview/preset.png)修改。轮式底盘有差速、全向与阿克曼，另有履带车、四足、六足、六轴机械臂、移动机械臂、SCARA、龙门工作站、叉车、视觉云台和四旋翼等。单个项目可放置 180 个零件。

1. **导入设计。** 可直接打开 STEP/STP、STL、OBJ、单文件 GLB 和 URDF。带网格的 URDF 请连同引用的 STL、OBJ 或静态 DAE 按相对路径打包为 ZIP。SOLIDWORKS 零件和装配体可先导出 STEP，或在有许可的 SOLIDWORKS 2026 电脑上用[本机转换工具](solidworks/README.md)。
2. **装配与测量。** [拆分多实体 STEP](preview/split.png) 后指定父件、转轴、初值和行程。按 G 移动、R 旋转、M 测两点距离、E 拆解。CAD 配合和控制逻辑需要在工作台重建。用[底板设计器](机器人工作台.md#设计安装底板)生成孔组和支柱，可把树莓派 4B [对齐到 58 × 49 mm 的孔组](preview/plate-pi.png)。
3. **更换实验场景。** 在仓库、智能工厂、果园、驾驶测试道等 8 个场景中切换。用[布置场地](preview/field-custom.png)添加货架、路锥、托盘、红色标靶等，每个场地最多自定义 48 个物件。保存 `.field.json` 供其他机型复用。
4. **编排动作。** 最多编排 48 步。机械臂可输入夹爪坐标，四足可分组调整髋和膝。姿态示教支持最多 24 帧、64 轴，可保存为 `.poses.json` 并在兼容模型上回放。

**宇树 Go2 需要单独下载。** 选择「新建」→「宇树 Go2」→「下载并打开」，或执行 `npm.cmd run go2` 生成 `Unitree-Go2.zip`。工作台从指定版本的上游仓库获取 URDF、7 份网格和许可证。可以查看 42 个连杆、编辑 12 个关节、回放 5 帧抬爪动作，切换前置相机与平面激光。内置的通用四足与 Go2 各自使用对应的姿态定义。[Go2 模型说明](机器人工作台.md#宇树-go2)

## 用 ROS 2 控制机器人

树莓派虚拟机中的 Ubuntu ARM64 环境运行 ROS 2 Jazzy。`pilab-ros` 进入该环境，树莓派的 `~/projects` 映射为 `/projects`。浏览器中的机器人接收速度和关节目标，向节点返回里程计、测距、关节状态和图像。

在「探索者 · 四驱车」中打开「运行仿真」→「回到原点」→「连接 ROS 2」。保持场景可见，打开仿真页的「Linux 终端」。每次只启动一个运动控制器。下面的命令可逐条尝试，常驻节点用 Ctrl+C 结束。

```bash
pilab-ros python3 /projects/ros/observe.py
pilab-ros python3 /projects/ros/play.py drive=400 turn=90 drive=300
pilab-ros python3 /projects/ros/vision.py
```

| 实验 | 信号与代码 | 观察目标 |
| --- | --- | --- |
| 里程计闭环 | [play.py](projects/ros/play.py) 发布 `/cmd_vel`，读取 `/odom` | 空旷处前进 400 mm、左转 90°、前进 300 mm，终点应接近 X 0.40 m、Y 0.30 m。 |
| 激光停车 | [approach.py](projects/ros/approach.py) 读取 `/scan` | 在正前方放货箱，观察 36 个方向的扫描，结合 `/pilab/laser_pose` 理解安装偏移。 |
| 机器视觉 | [vision.py](projects/ros/vision.py) 读取 `/camera/image_raw` 与 `/camera/camera_info` | 放置红色标靶，用 160 × 120 RGB8 像素计算质心和水平角，转动车体再比较。 |
| 多轴示教 | [teach.py](projects/ros/teach.py) 发布 `/pilab/joint_targets`，读取 `/joint_states` | 在机械臂或四足的示教面板选择 ROS 2，比较目标关节与实际反馈。 |

装配完成后可导出含 URDF 和网格的 ROS 描述包。在 Windows 运行 `node model.mjs "路径\02-rover.ros.zip" --check`，将引号中的内容换成实际 ZIP 路径。也可把 ZIP 拖到 [模型送到Linux.cmd](模型送到Linux.cmd) 检查并传入虚拟机。[全部话题和节点](projects/ros/README.md)

## 如何验证结果

PiLab 2.1.0 在本机完整环境通过了 [40 组回归测试](test/README.md)，覆盖 24 组网页与模型测试、5 组单片机测试、11 组联机测试。一次 ARM64 ROS 2 路线实验的终点为 X 0.398 m、Y 0.297 m、航向 89.67°。这是该次仿真记录，硬件表现需在实物上测量。

| 验证内容 | 在仓库根目录运行 |
| --- | --- |
| 预览功能与可编辑示例 | `npm.cmd test` 和 `npm.cmd run samples -- --verify` |
| 完整环境依赖 | 启动虚拟机后运行 `npm.cmd run doctor -- --guest --full` |
| Windows 编辑、客机编译 | `npm.cmd run test:build` |
| 全部回归 | 先保存工作，在独立的完整测试副本中按[测试说明](test/README.md#完整环境)启动服务，运行 `npm.cmd run test:all` |

## 保存项目与仿真范围

- **保存与迁移**。在装配页按 Ctrl+S 下载 `.robot.json`。原模型合计超过 64 MiB 时自动改用 `.robot.zip`，最多容纳 256 MiB 模型数据，单个导入模型上限 90 MiB。两种格式保留原模型、程序、姿态与场地。电路单独保存为 `.circuit.json`。浏览器自动保存按站点区分，换浏览器、端口或电脑前先导出。
- **仿真范围**。Linux 内核、用户程序、ROS 节点和固件会执行编译或解释后的代码。电气连接、外设寄存器、传感器、运动和碰撞有简化。四足步态与机械臂抓放用于运动学实验，未接入宇树真机 SDK。实机部署前需复核引脚、供电、时序、受力、制动和保护逻辑。
- **本机数据**。仓库提供源码、安装脚本、示例生成器、文档和截图。虚拟磁盘、密钥、工具链及个人模型留在本机。客机用户 `pi` 可免密使用 sudo，只运行可信工程。请勿分享会话链接、`.state` 或向局域网开放控制端口。[第三方软件与许可说明](THIRD_PARTY.md)
- **结束实验**。先保存项目，停止控制器和编译任务，再运行 `npm.cmd stop` 或双击 [安全关机.cmd](安全关机.cmd)。关闭浏览器后，虚拟机仍会继续运行。

[安装与排障](setup/README.md) · [机器人工作台](机器人工作台.md) · [固件与电路](固件与电路.md) · [Linux 工程](projects/README.md) · [ROS 2](projects/ros/README.md) · [测试指南](test/README.md)
