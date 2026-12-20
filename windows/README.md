# PiLab for Windows x64

[下载 PiLab 2.1.1](https://github.com/HuangXiang103/PiLab/releases/download/v2.1.1/PiLab-2.1.1-windows-x64.exe) · [校验文件](https://github.com/HuangXiang103/PiLab/releases/download/v2.1.1/PiLab-2.1.1-windows-x64.exe.sha256) · [English](#english) · [项目首页](../README.md)

## 第一次运行

1. 在 Windows 10 / 11 x64 上下载 `PiLab-2.1.1-windows-x64.exe`。使用普通用户账户运行。需要 .NET Framework 4.8 和支持 WebGL 2 的显卡或驱动。桌面窗口使用 Microsoft Edge WebView2 Runtime，缺少它时可在默认浏览器中打开。
2. 第一次运行会校验并解开工作区，默认位置为 `%LOCALAPPDATA%\PiLab\2.1.1`。后续双击同一个 EXE 会复用工作区。文件较多，第一次启动可能要稍等。内置 Node.js、Python、编辑器、三维和 CAD 依赖，启动预览无需安装 npm。
3. 点击底部「示例项目」，从打开的文件夹选择 `02-rover.robot.json`，用「导入」打开。选择「运行仿真」→「编程」→「运行程序」，完成一次激光停车。还可以试试[另外五个示例](../samples/README.md)。
4. 在装配页按 Ctrl+S 导出可编辑工程。底部「工作目录」中可以找到代码、示例、依赖和本机数据。「环境管理」→「开发 PowerShell」打开已配置好内置工具路径的临时终端，可运行 `node doctor.mjs`。

## 选择开发环境

程序默认进入本地预览。需要运行固件或 Linux 时，先保存当前工作，再点底部「环境管理」。安装会在当前工作区下载组件、校验并构建。请保持安装窗口打开。中断后可重新选择同一安装项。

| 安装项 | 安装内容 | 下一次打开程序 |
| --- | --- | --- |
| 单片机工具链 | ARM、AVR、ESP32 编译器，QEMU、Renode 与固件镜像 | 切换模式 → 单片机 |
| 树莓派与 ROS 2 | 新建 Raspberry Pi OS ARM64 系统盘，安装开发环境、桌面和 ROS 2 Jazzy | 切换模式 → 树莓派 + ROS 2 |
| 完整环境 | 上述两套工具，含 17 种板卡配置与 20 GiB 根分区 | 按实验方向切换模式 |

完整环境建议预留 35 GiB 本地 NTFS 可用空间。树莓派安装需要 Windows OpenSSH 客户端。预览和完整环境使用同一桌面浏览器配置。切换模式会重载页面，先结束采集和控制任务，保存尚未提交的修改。重新进入已安装的环境不需要再次执行安装。关闭应用后虚拟机可继续运行，停止它请用「安全关机」。

- 桌面工作台只在本机监听，默认端口为 `8789`。若被占用，可在启动之前在 PowerShell 设置 `$env:PILAB_DESKTOP_PORT='8791'`。浏览器存储按端口区分，切换前请先导出项目。树莓派默认 SSH 端口为 `2222`，多实例说明见[安装指南](../setup/README.md)。
- 若要预先指定存储盘，首次在 PowerShell 运行 `.\PiLab-2.1.1-windows-x64.exe --home "D:\PiLab-2.1.1"`。指定一个尚不存在的本地短路径。后续用相同的命令启动，或直接运行该目录下的 `PiLab.Desktop.exe`。不要在安装后搬动已经配置好的工具链。
- 若桌面图形驱动有兼容问题，可在命令末尾加 `--browser`。在浏览器中使用时保持控制窗口运行。独立浏览器和桌面窗口各自保存项目。
- 升级前导出装配和电路，使用 `node projects.mjs list` 和 `node projects.mjs pull 项目名` 取回需要的客机项目。退出应用并安全关闭树莓派后再备份。新版本使用独立目录。删除工作区将同时删除虚拟机、SSH 密钥、桌面项目和本地改动。
- 发布文件没有代码签名。可从同一版本的 GitHub Releases 下载 SHA-256 校验文件，执行下方命令比对。两份文件保存在同一目录中运行。

```powershell
$file = '.\PiLab-2.1.1-windows-x64.exe'
$expected = ((Get-Content -LiteralPath "$file.sha256" -Raw) -split '\s+')[0]
if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) {
    throw 'SHA-256 mismatch'
}
```

## English

Download [PiLab for Windows x64](https://github.com/HuangXiang103/PiLab/releases/download/v2.1.1/PiLab-2.1.1-windows-x64.exe) and its [SHA-256 file](https://github.com/HuangXiang103/PiLab/releases/download/v2.1.1/PiLab-2.1.1-windows-x64.exe.sha256). The executable is unsigned. Use the PowerShell block above in your download folder to verify the checksum.

- **Start** on Windows 10/11 x64 with .NET Framework 4.8 and WebGL 2. First launch unpacks a private workspace under `%LOCALAPPDATA%\PiLab\2.1.1`. The launcher reuses it on later runs. Select **EN** to switch languages. The app uses Edge WebView2 and falls back to a browser if unavailable. The preview works offline with the included Node.js, Python, editor, CAD dependencies and six projects.
- **Try it** by clicking **Examples**, then importing `02-rover.robot.json` into Robot Studio. Choose **Simulate → Program → Run program**. Follow the [LiDAR experiment](../samples/README.md#lidar-experiment) or open the arm and quadruped pose examples.
- **Install optional tools** using **Environments**. Choose the MCU tools, Pi and ROS 2, or both. Allow internet access, Windows OpenSSH Client for the Pi and about 35 GiB on a local NTFS drive for Full. The installer builds a fresh local system and toolchains. Repeat the same installation to resume. Use **Mode** to reopen an installed environment. Save files before switching. Choose **Shut down Pi** to power off the VM before backup or removal.
- **Manage files** from **Workspace**. **Developer PowerShell** adds the bundled Node.js and Python to the current shell. Use `node doctor.mjs --en` for diagnostics. Export browser projects and pull guest sources before changing versions. Removing the workspace deletes its disk, credentials and local edits.
- **Options** include `--home "D:\PiLab-2.1.1"` for a fresh local path and `--browser` for the system browser. Continue using the same path on each launch. The browser uses separate storage. The desktop port defaults to 8789 and can be changed with `PILAB_DESKTOP_PORT`. Changing ports changes the storage origin.

## Build and test

From a Windows x64 checkout with Git, Node.js 22.13+, npm, Windows PowerShell 5.1, .NET Framework 4.8 and Edge installed, run `npm.cmd run build:windows`. Use `$env:PILAB_BROWSER='chrome'` for Chrome. The builder uses the Git index. Stage only reviewed changes before a release. The [source audit](../test/source.cjs) runs before export.

The builder prepares a separate tree under `.state\exe-release`, downloads hash-pinned binaries, installs locked JavaScript dependencies, generates six projects, replays them and compiles the desktop and bootstrap executables. The output includes the EXE and its SHA-256 sidecar. See [runtime notices](../THIRD_PARTY.md).

Run the [Windows package test](test.ps1) against the newly built file from the repository root.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\test.ps1 -Package "path\to\PiLab-2.1.1-windows-x64.exe"
```

The test uses a fresh folder, a separate WebView2 profile and a minimal system PATH. It checks bundle integrity, a cold start, a second launch, retained files, language switching, rover rendering, simulation, the bundled Python installer and local service shutdown. Test workspaces remain under `.state\exe-test` for inspection. The `--extract-only` switch prepares a new workspace without launching the UI. The `--self-test` switch runs a local WebView2 check and writes `.state\desktop-test.log` inside that workspace.
