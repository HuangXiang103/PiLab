# PiLab 回归测试

[首页](../README.md) · [环境安装](../setup/README.md) · [测试入口](run.cjs)

测试分为网页、单片机、完整工作台三部分。建议在单独的测试副本上运行，使用未修改的固件和示例工程。测试会操作虚拟串口、装卸虚拟驱动、改变模拟输入、运行 ROS 2 节点和发送运动指令。请先保存工作并结束其他实验，不要连接真机。

## 快速检查

使用 Windows x64、Node.js 22.13+ 和桌面版 Google Chrome。测试会启动无界面浏览器，使用独立的浏览器上下文和软件 WebGL。Playwright 版本由 lock 文件固定。若使用 Microsoft Edge，运行测试前设置 `$env:PILAB_BROWSER='msedge'`。在仓库根目录执行以下命令。

```powershell
npm ci
npm test
```

这会自动选择临时回环端口，启动和结束预览服务器。无需 QEMU。测试所用的多实体 STEP 文件来自 `occt-import-js` 的 npm 包。截图、下载与临时文件置于被 Git 忽略的 `.state` 中。

## 完整环境

按[安装说明](../setup/README.md)完成 Full 配置，包含 17 个编译配置。安装器已经安装 npm 依赖。在同一份工作区中运行以下命令。

```powershell
node lab.mjs ready
node lab.mjs start
npm run doctor -- --guest --full
npm run test:all
```

若单独使用新副本，首次安装设置独立的 SSH 端口，并在启动工作台和运行测试的同一个终端中设置 `$env:PILAB_PORT='8775'` 等空闲端口。装有其他虚拟机的主机，建议一次只跑一份完整测试。需要保留虚拟机时可让它继续运行。若是专用测试副本，确认其他任务已退出后再用 `npm stop` 关机。

| 命令 | 分组 | 验证范围 |
| --- | ---: | --- |
| `npm test` | 24 | 零件定义、运动学、布局与语言、器件及电路、文件导入、装配和测距、CAD、项目包、URDF、静态 DAE、场地、编程、示教、轨迹与整机 |
| `npm run test:mcu` | 5 | STM32、AVR、RP2040、ESP32 的启动与串口，独立工作目录里的固件编辑、编译、运行与恢复 |
| `npm run test:live` | 11 | 已连接界面语言、Linux 编辑与编译、外设驱动、桌面和终端、17 个板卡配置、制动、ROS 2 控制、图像和终端联调。需要完整环境 |
| `npm run test:all` | 40 | 按上表顺序执行。分组失败时继续收集其他结果，最终返回非零退出码 |

测试输出中的 `PASS` 只代表对应的断言通过。示例程序使用虚拟输入、仿真器计时和浏览器场景，实际硬件的时序与电气性能需要单独验证。

## 定位失败

- [browser.cjs](browser.cjs) 管理视口、语言切换后的页面、下载和浏览器错误。[host.cjs](host.cjs) 只管理测试自己启动的临时服务器。请勿打印或分享带有会话信息的完整地址。
- [linux-editor.cjs](linux-editor.cjs) 在客机 `/tmp` 创建独立 HOME，验证八个工程模板，再以只读方式查看预装工程。[firmware-edit.cjs](firmware-edit.cjs) 复制源码至独立目录编译，检查版本冲突和备份恢复。
- [plate.cjs](plate.cjs) 独立回读 STEP 的外形尺寸和体积，对照偏置支柱的位置，覆盖 24 个支柱、二维加工图、参数修改、对孔和拆分。
- [terrain.cjs](terrain.cjs) 检查米制坐标、移动、旋转、撤销、独立项目、场地交换与激光碰撞边界。[archive.cjs](archive.cjs) 检查模型原始字节、文件复用和损坏处理。
- [play.cjs](play.cjs)、[teach.cjs](teach.cjs) 和 [camera.cjs](camera.cjs) 使用客机上的 ROS 2。等待冷启动完成，先确认 `systemctl is-active pilab-ros`，并避免另有节点占用控制话题。
- 测试日志可能带有本机路径、工程名称与串口输出。对外分享前请先筛选。

## 示例验收

运行 `npm run samples -- --verify` 可创建并重新导入[六个示例](../samples/README.md)，验证板材参数、激光停车、全向移动、机械臂和四足示教，以及飞行器降落。已有示例可以用 `node samples/verify.cjs 样例目录` 单独验证。完整环境下，用 `node model.mjs 文件.ros.zip --check` 在 ARM64 客机上检查机器人描述。以上独立验证不计入 40 组回归。

## VS Code 工作区和本机构建

运行 `node test/local-build.mjs` 检查 VS Code 任务、八种工程创建、模板替换、重名保护和项目边界。树莓派启动后运行 `npm run test:build`，会在独立目录生成八套 Windows 源码，逐个交给客机编译并测试，核对 ELF 架构、内核 vermagic、DTBO 标识、Windows 换行及源文件保留。此专项验证命令行构建，不操作 VS Code 信任窗口。

## 宇树 Go2 专项

默认的 [collada.cjs](collada.cjs) 离线检查坐标轴、比例和项目恢复，并模拟上游不可用与校验失败。日志中会出现预期的 HTTP 503。另有[官方模型检查](go2.cjs)，使用 `npm run go2` 生成的模型包，按实际输出路径执行以下命令。

```powershell
npm run test:go2 -- .\samples\output\Go2-xxxxxx\Unitree-Go2.zip
```

测试包含 42 个连杆的导入、4 脚落地位置、步态、传感器坐标、12 轴示教、刷新恢复、项目导出重开和模型许可保留。完整工作台运行时可在命令末尾加 `--live` 测试树莓派 ROS 2 回放。完成后运行 `node model.mjs .state/go2-ros.zip --check`，在 ARM64 Linux 中再次检查导出的机器人描述。

## 发布检查

在独立 Git 仓库运行 `npm run test:source`。脚本只读取 Git 索引，检查相对链接、二进制文件、意外纳入的运行数据、部分常见凭据格式和个人主目录路径。它不访问远端，也不会暂存文件。仍需人工检查截图与实际提交清单。没有 Git 元数据的源码包可以直接运行上面的功能测试。
