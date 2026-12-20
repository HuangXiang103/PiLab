# Third-party software and sources

[中文首页](README.md) · [English overview](README.en.md) · [Setup](setup/README.md)

PiLab installs dependencies into the local checkout. The Git repository omits the virtual disk, firmware builds, package archives, local credentials, user CAD models, generated editor bundle and tool binaries. Upstream software keeps its own terms. This inventory identifies the components used during setup and testing. License notices in original packages and source files apply to those components.

## Windows desktop distribution

The [Windows build](windows/build.ps1) includes the following runtime files. After first launch, open **Workspace** for the bundled licenses, source files, package versions and installation scripts. The Edge WebView2 Runtime is provided by the host. The optional VM and toolchains are installed separately.

| Package | Local notices |
| --- | --- |
| [Node.js 24.18.0 x64](https://nodejs.org/dist/v24.18.0/) | `runtime/node-license.txt` includes Node and upstream notices. |
| [CPython 3.14.11 embeddable x64](https://www.python.org/ftp/python/3.14.11/) | `runtime/python/LICENSE.txt`. The module search path includes PiLab's setup directory. |
| [Microsoft.Web.WebView2 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) | `runtime/WebView2-LICENSE.txt` and `runtime/WebView2-NOTICE.txt`. The app uses the WinForms, Core and x64 loader libraries. |

The desktop distribution also includes the JavaScript packages listed below. They remain in `node_modules`. For the OCCT WebAssembly components, see [occt-import-js sources](https://github.com/kovacsv/occt-import-js) and `node_modules/occt-wasm/SOURCE.txt` for upstream source revisions and rebuild instructions. This software uses facilities of the Open CASCADE Technology software.

## Optional robot description

**Unitree Go2** uses [unitreerobotics/unitree_ros at 37e8cf5](https://github.com/unitreerobotics/unitree_ros/tree/37e8cf528f1e2bded0cd615b63b7b66b6881b3cc/robots/go2_description), [BSD-3-Clause](https://github.com/unitreerobotics/unitree_ros/blob/37e8cf528f1e2bded0cd615b63b7b66b6881b3cc/LICENSE). The optional downloader fetches the upstream license, URDF and seven COLLADA mesh files on request. [go2-source.js](panel/studio/go2-source.js) pins sizes and digests. It adds a local initial pose. The offline ZIP includes the upstream license. ROS exports of that model append it to the package README. Preserve these notices on redistribution. Vendor files are excluded from this repository.

## JavaScript

Use [package.json](package.json) for direct versions and [package-lock.json](package-lock.json) for resolved packages and integrity values. The installed packages contain the original notices. See `node_modules/<package>/LICENSE*` for the installed version.

| Component | Use | License listed in package or installed notice |
| --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) | Rendering, controls, mesh loaders and the bundled fflate module | MIT. See individual add-on notices |
| [occt-wasm](https://github.com/andymai/occt-wasm) | Mounting plate generation and STEP round-trip checks. This software uses facilities of the Open CASCADE Technology software. | (MIT OR Apache-2.0) AND LGPL-2.1-only WITH OCCT-exception-1.0. See `node_modules/occt-wasm/SOURCE.txt` and the bundled notices |
| [occt-import-js](https://github.com/kovacsv/occt-import-js) | Open CASCADE STEP import in a worker and a local test fixture | LGPL-2.1 |
| [CodeMirror](https://codemirror.net/) with the @codemirror modules, [esbuild](https://esbuild.github.io/) | Editors and local build | MIT |
| [xterm.js](https://github.com/xtermjs/xterm.js) with addon-fit | Browser terminals | MIT |
| [noVNC](https://github.com/novnc/noVNC) | Raspberry Pi desktop client | MPL-2.0 |
| [ssh2](https://github.com/mscdex/ssh2), [ws](https://github.com/websockets/ws) | Local service connections | MIT |
| [rp2040js](https://github.com/wokwi/rp2040js) | RP2040 execution | MIT |
| [Playwright](https://github.com/microsoft/playwright) | Development tests | Apache-2.0 |

## Operating systems, tools and firmware

| Source | Local record |
| --- | --- |
| [QEMU](https://www.qemu.org/) from [MSYS2 UCRT64](https://packages.msys2.org/packages/mingw-w64-ucrt-x86_64-qemu) | [Windows package checksums](setup/qemu-win64.lock.json) and [download logic](setup/tools.py) |
| [Raspberry Pi OS Lite ARM64](https://downloads.raspberrypi.com/raspios_lite_arm64/images/) and [Raspberry Pi Linux](https://github.com/raspberrypi/linux) | [Image filename and checksum](setup/tools.py), [disk preparation](setup/prepare.py) |
| [Debian](https://www.debian.org/distrib/packages) development and desktop packages | [ARM64 package records](setup/debian-arm64.lock.json), package notices under `/usr/share/doc` inside the guest |
| [ROS 2 Jazzy](https://docs.ros.org/en/jazzy/) on Ubuntu ARM64 | [ROS official image](https://hub.docker.com/_/ros) layers pinned in [packages.py](setup/packages.py), [guest installation](guest/install-ros.sh) |
| [xPack Arm GNU toolchain](https://github.com/xpack-dev-tools/arm-none-eabi-gcc-xpack) and [Renode](https://github.com/renode/renode) | [Arm GCC installer](stm32/install.ps1), [Renode installer](stm32/install-renode.ps1) |
| [Arduino CLI](https://github.com/arduino/arduino-cli), [Arduino-ESP32](https://github.com/espressif/arduino-esp32) and [Espressif QEMU](https://github.com/espressif/qemu) | [ESP32 package records](setup/esp32-win64.lock.json), [installer](setup/esp.py) |
| [Arduino AVR tools](https://downloads.arduino.cc/tools/) | [AVR installer](setup/avr.py) |

The sample Linux kernel modules carry their own SPDX identifiers. The optional desktop integrations use an independently installed copy of Visual Studio Code with Remote SSH or SOLIDWORKS 2026 on Windows. No product licenses, extension packages, vendor SDKs or third-party robot assets are supplied by this checkout.
