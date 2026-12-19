# 在 ARM64 Linux 上开发项目

[回到工作台](../README.md) · [平台驱动](pilab_alarm/README.md) · [总线与 IIO](pilab_peripherals/README.md) · [定时采集](telemetry/README.md) · [ROS 2](ros/README.md)

打开「开发终端」→「Linux 工程」。左侧的 `projects` 与 `work` 分别对应虚拟机的 `/home/pi/projects` 和 `/home/pi/work`。SSH 终端、网页编辑器、Linux 桌面和 VS Code 操作同一份 Linux 文件。

## 新建第一个驱动

1. 点击「新建工程」，选择「内核驱动与设备树」，输入 `lab_probe`。工程名为 2 至 40 个小写字母、数字或下划线，以字母开头。
2. 打开 `sample-overlay.dts`，查看 `pilab,value`。选择 `make test`，按 Ctrl+Enter 保存并构建。该目标检查 `lab_probe.ko` 与 `sample.dtbo`，构建结果显示在下方。
3. 打开工程内生成的 `README.md`。确认源代码和当前内核匹配后，在实验虚拟机终端逐条运行加载与卸载命令。默认的 `value` 为 `2048`。试着改成 `3151`，重新编译，再加载新的覆盖层。
4. 对照 [pilab_alarm](pilab_alarm/README.md) 学习 platform 驱动与 sysfs 读写、属性校验和 systemd 自动加载。对照 [pilab_peripherals](pilab_peripherals/README.md) 学习总线控制器、设备匹配和 IIO 通道。

## 八种工程起点

![工程模板](../preview/linux-templates.png)

| 模板 | `make test` 测试内容 | 运行方式 |
| --- | --- | --- |
| C 应用 | 数值换算、上下界和非法输入 | `make run` 或 `./app 2048` |
| 内核驱动与设备树 | 与运行中内核对应的模块、覆盖层和导出名称 | `make dtbo` 单独编译覆盖层。加载流程见生成的项目说明。 |
| C++ 差速底盘 | CMake、Ninja 和 CTest，覆盖直行、转向、倒车、限幅和异常 | `make run`，或 `./build/drive 0.35 0.8`，输入单位为 m/s 和 rad/s |
| IIO 电压采集 | 临时文件中的通道值、比例和非法量程 | 先在另一个终端运行 `cd ~/projects/pilab_peripherals && sudo bash test.sh hold`，再执行 `make run`。结束时回到第一个终端按回车。 |
| CAN 轮速总线 | 创建临时 vcan，使用两个 CAN_RAW 套接字收发并核对帧，退出时移除网卡 | `make run`。仅创建设备、配置链路和清理使用客机 sudo。 |
| Modbus 电表 | Python 标准库创建 Linux 伪终端对，校验功能码 03、帧校验、异常回复和超时 | `make run`。默认读数 24.16 V、370 mA。示例未覆盖完整 RTU 协议和 RS-485 电气时序，参见 [Modbus 规范](https://www.modbus.org/modbus-specifications)。 |
| Python 脚本 | 滞回控制、边界和错误输入 | `make run` |
| ROS 2 节点 | Jazzy Python 依赖与消息导入 | 保持差速车仿真可见并连接 ROS 2，在仿真终端进入对应工程后执行 `make run`。 |

每个模板有自己的 Makefile。[模板源文件](../guest/starters/)随工作台提供。只有实现了对应构建目标的工程才能执行该操作。构建会执行项目中的命令，请先阅读外部项目的脚本。

[Modbus RTU 测试截图](../preview/linux-rtu.png) · [内核驱动编辑截图](../preview/linux-editor.png)

## 编辑和恢复

- 编辑器处理最大 512 KiB 的 UTF-8 源码、脚本、配置文件与文档。可用目录旁的导入按钮从 Windows 新建文件，重名时换一个文件名即可。Ctrl+S 保存，Ctrl+Enter 保存并构建。可在构建时查看输出并停止任务。按文件所在目录寻找 Makefile。
- 每次发生实际内容变更，旧版会保存在客机 `~/.pilab-history`。下拉框显示最近 30 个版本。载入备份后先检查草稿，再按 Ctrl+S 覆盖当前文件。
- 同一个文件在 VS Code 或终端被修改后，网页保存会检查版本。请先下载自己的草稿，再重新读取和合并。编辑器只显示工程目录下的普通文件，重命名和其他文件操作可在终端完成。
- 在 Windows 安装 VS Code 和 Remote - SSH 扩展，确保 `code.cmd` 可从命令行调用。双击 [VSCode开发.cmd](../VSCode开发.cmd) 会打开独立的本机配置并连接 `pilab`。首次连接可能下载 VS Code Server。若出现信任提示，先核对主机和项目路径，再决定是否信任。超时后可重试。

## 用 VS Code 在本机编辑并在树莓派编译

用 VS Code 打开 [PiLab.code-workspace](../PiLab.code-workspace)。在「终端」菜单选择「运行任务」，搜索 `PiLab`。如果有工作区信任提示，请先核对项目来源与路径。构建会运行所选目录的 Makefile，仅使用可信源码。

1. 选择「新建工程 / New project」，从八种模板中选 `module`，输入 `lab_probe`。项目名使用 2 到 40 个小写字母、数字或下划线，首字符为字母。已有同名项目会停止创建。
2. 打开 `projects/lab_probe/lab_probe.c` 或 `sample-overlay.dts`。保存后按 Ctrl+Shift+B，任务会启动或复用树莓派并构建。选「测试当前工程 / Test active project」可运行 `make test`。可用的目标由 Makefile 决定。
3. 从任务输出复制本次的 `.state/builds/lab_probe-…` 路径。里面有 `lab_probe.ko`、`sample.dtbo` 和带有内核版本的 `build.json`。两套预装驱动另有「检查报警驱动」与「检查总线驱动」任务。
4. 若要在树莓派的 `~/projects` 保留源码，再按下节显式同步。上传后可在网页编辑器或 Remote SSH 中继续开发。需要加载模块和设备树时，先阅读工程生成的 README，并确认内核版本。

工作区使用 [VS Code 任务](https://code.visualstudio.com/docs/debugtest/tasks)，启动命令也可直接在仓库根目录运行。以下示例会创建一个新项目。

```powershell
node lab.mjs ready
node build.mjs new module lab_probe
node build.mjs test projects/lab_probe
node build.mjs check projects/pilab_peripherals
node build.mjs test work/sensor.c
```

**构建边界**　Windows 源码在 `work` 或 `projects/<项目名>`。保存到磁盘后，[本地命令](../build.mjs)会收集该工程的 UTF-8 代码、Makefile、设备树和配置文件，行尾统一为 LF。忽略隐藏项、build、out、dist 和依赖目录，拒绝链接。每次最多 2048 个文件和 16 MiB 源码。源文件种类见 `snapshot`。工程依赖其他文件或外部目录时可以直接在 Linux 工作区构建。

[客机脚本](../guest/build.py)通过本机 SSH 执行，在独立的临时目录运行 make。正常结束后回收临时目录，保留 Windows 本地源码和虚拟机内同名工程。只取回符合格式的可执行文件、内核模块、库与设备树产物，合计最多 64 MiB。构建器不会自动安装模块。项目自带的脚本会以客机用户身份运行，含 sudo 的测试可能修改虚拟设备。

## 在 Windows 和客机间同步

两边的 `projects` 是独立目录。在 Windows 的仓库根目录运行下列命令。请先用 `list` 检查名称并关闭正在编辑或构建该项目的进程。

```powershell
node projects.mjs list
node projects.mjs pull telemetry
node projects.mjs push telemetry
```

- `pull` 下载一份虚拟机项目。若本机已有同名目录，下载到 `projects/.downloads/` 下的新目录。
- `push` 用 Windows 源码更新虚拟机同名文件，保留客机独有文件，并将旧目录备份为 `~/projects/.backup-…`。不要将 `pull` 后的原目录误认为刚下载的副本。
- 仅同步可信的普通文件，不要放入符号链接、凭据、系统镜像和私有模型。仓库更新和客机同步彼此独立。
