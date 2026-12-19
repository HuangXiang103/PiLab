# PiLab · Embedded Linux and robotics workbench

[简体中文](README.md) · [Setup](setup/README.md) · [Robot Studio](机器人工作台.md) · [Firmware and circuits](固件与电路.md) · [Linux projects](projects/README.md) · [Kernel experiments](projects/pilab_peripherals/README.md) · [ROS 2](projects/ros/README.md) · [Tests](test/README.md)

Assemble a robot, import CAD geometry, compile firmware, and run your own drivers and ROS 2 programs in an ARM64 Linux guest. Use **EN** in the upper right to switch the workbench to English. You can change languages while keeping your project open. The editor preserves your code, names, terminal output, and serial logs.

![Robot Studio with the Explorer 4WD rover](preview/studio-en.png)

## Start on Windows

Use Node.js 22.13+ with npm. In a fresh checkout, open PowerShell at the repository root. For assembly, electronics and motion experiments, run the following and visit [the local preview](http://127.0.0.1:8787/). Press Ctrl+C to stop the preview server.

```powershell
npm ci
npm run preview
```

For the full platform, use Windows x64, Python 3.12+, OpenSSH Client, a short local NTFS path and a current browser with WebGL 2. Allow about 35 GiB of free space for the initial setup and builds. The installer downloads pinned dependencies, creates a fresh disk and SSH key, then builds the examples. Allow time for the ARM guest to boot and provision its packages.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\setup.ps1 -Profile Full
npm run doctor -- --guest --full --en
npm start
```

- Choose `-Profile Pi` for Raspberry Pi OS, kernel development, the desktop and ROS 2. Use `npm start` afterward.
- Choose `-Profile MCU` for firmware work alone. Start with `npm run mcu`. Leave that console open.
- If Python is outside PATH, add `-PythonExe 'C:\path\to\python.exe'`. The default SSH port is 2222. Use `-SshPort 2223` during initial setup to choose another port.
- Re-run setup to resume. Back up projects before changing an existing installation. Save and close tasks before `npm stop`. Closing the browser leaves the Pi running.

## Try a complete experiment

For a ready-to-edit starting point, run `npm run samples` with Chrome installed, or set `$env:PILAB_BROWSER='msedge'` for Edge. The generator creates [six example projects](samples/README.md), their individual ROS description packages, the plate STEP and DXF, pose files and a reusable scene under `samples/output`. Use `npm run samples -- --verify` to replay them in a temporary browser.

1. In **Robot Studio**, choose **New → Explorer · 4WD**. Click a component, press G to move it and R to rotate it. Press M and click two surfaces to measure clearance. Drag empty space to orbit.
2. Choose **Simulate → Program**. Drive 400 mm, turn left 90° and drive 300 mm. In [Edit scene](preview/field-custom-en.png), click the ground or enter a position in meters. X points forward and Y points left. Rotate by 90° with R. Export a `.field.json` to test another robot on the same course. Record a run and export the telemetry as CSV.
3. Use **Connect ROS 2 → Linux terminal** and run `pilab-ros python3 /projects/ros/vision.py` to process the camera feed. Keep the simulator visible. Stop the node with Ctrl+C and disconnect ROS before testing another controller.
4. In **MCU**, choose STM32F103 or ESP32-S3-WROOM. Start the example and send `3000`, `2400` and `2200` on separate lines. Inspect the LED and UART responses. Stop the chip, then use **Edit code** to change and rebuild the firmware.
5. In **Terminal → Linux projects**, open `pilab_alarm` or use one of eight starter projects. They cover C, kernel modules with device tree, C++ with CMake, IIO, SocketCAN, Modbus RTU over a PTY, Python and ROS 2. Ctrl+S saves your changes. Ctrl+Enter starts a build. **Linux peripherals** runs the module and bus experiments.
6. In the assembly editor, Ctrl+S downloads an editable `.robot.json`. When the source models total more than 64 MiB, the editor creates a `.robot.zip` instead. Both retain programs, poses and scene layouts. A project archive supports up to 256 MiB of model data and 90 MiB per source file. Automatic saves are scoped to one browser and origin. Export a copy before switching ports, browsers or computers.

## What's included

| Area | Capabilities |
| --- | --- |
| [Plate designer](preview/plate-plan-en.png) | Use the Plate button below the parts list to set thickness, corner radius and up to six hole patterns. Fit a [Pi 4B](preview/plate-pi.png) to the first 58 × 49 mm pattern with spacers. Generate checked STEP solids, a DXF profile and CSV drill table locally. Reopen the plate in Properties before splitting solids. |
| 3D assembly | 16 robot kits and 8 environments. Import STEP/STP, STL, OBJ, GLB, URDF or a ZIP with meshes. Separate STEP solids, edit joint axes, export a robot package. Native SOLIDWORKS conversion requires the [Windows helper](solidworks/README.md) and a licensed local installation. |
| Unitree Go2 | Select **New → Unitree Go2 → Download and open** to fetch the [pinned upstream model](https://github.com/unitreerobotics/unitree_ros/tree/37e8cf528f1e2bded0cd615b63b7b66b6881b3cc/robots/go2_description). Or run `npm run go2` and drop the resulting Unitree-Go2.zip in Robot Studio. Simulate walking with W/A/S/D. Under Joints, edit and replay the five poses, locally or with ROS 2. |
| Parts and circuits | 426 parts in 17 categories. Browse by name, interface, function and capabilities. 304 parts have circuit contacts, 120 have firmware signal adapters. Explore 31 circuit templates. These subsets overlap. |
| Firmware | [8 STM32](stm32/README.md), [4 ESP32](esp32/README.md), [3 AVR](avr/README.md) and [2 RP2040](pico/README.md) build profiles. Run the compiled firmware on QEMU, Renode or rp2040js and inspect serial traffic. |
| Raspberry Pi OS | 4 emulated cores, 2 GiB RAM, a **20 GiB root partition** on a 32 GiB sparse SD image. Use the browser editor, `npm run shell`, the Linux desktop or `npm run vscode` with VS Code Remote SSH. |
| Windows editing with guest builds | Open [PiLab.code-workspace](PiLab.code-workspace) in VS Code. Use **Tasks → Run Task → PiLab · 新建工程 / New project** or open an existing C file under `projects/pilab_alarm`. Save and press Ctrl+Shift+B. The guest builds in a temporary folder and returns the ARM64 artifacts under `.state/builds`. Commands and limits are in the [project guide](projects/README.md). |
| Linux development | Build device tree overlays and kernel modules, exercise IIO, I²C, SPI, GPIO and SocketCAN, and test a [C telemetry service](projects/telemetry/README.md). Windows and guest projects are separate copies. Use `node projects.mjs list` to compare them. |
| ROS 2 Jazzy | Run Python nodes inside the ARM64 Ubuntu environment in the guest. Drive a base, command joints and read odometry, scans, range and RGB frames. Use [gripper positioning](preview/teach-arm.png), teach up to 24 multi-joint poses and [play them back via ROS](preview/ros-teach-dog.png). |

## Fidelity and data

The Linux kernel and firmware execute compiled code. The board shapes, peripheral registers, breadboard connections, sensor readings and robot motion are simplified experimental models. Both the generic quadruped and optional Go2 model use local kinematics. There is no Unitree hardware SDK integration. Check the exact board revision, pinout, power, timing, load and safety requirements on the intended hardware before deployment.

The guest user `pi` has passwordless sudo inside the VM. Run only trusted projects. Keep session links, `.state` directories, private keys, images and personal CAD files local. Shut the guest down before making a disk backup. The repository contains source, examples, tests and screenshots. [Third-party software](THIRD_PARTY.md) is installed separately.
