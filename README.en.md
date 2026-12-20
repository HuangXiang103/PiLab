# PiLab · Embedded Linux and robotics workbench

[简体中文](README.md) · [Quick start](#quick-start) · [First experiment](#how-does-the-lidar-mount-affect-stopping-distance) · [Linux drivers](#develop-linux-drivers-on-the-pi) · [Firmware](#build-firmware-and-test-circuits) · [Robot design](#build-a-robot-from-your-own-model) · [ROS 2](#control-the-robot-with-ros-2) · [Tests](#verify-the-environment)

**[Download PiLab 2.1.1 for Windows x64](https://github.com/HuangXiang103/PiLab/releases/download/v2.1.1/PiLab-2.1.1-windows-x64.exe)** · [Desktop guide](windows/README.md#english) · [Release notes and SHA-256](https://github.com/HuangXiang103/PiLab/releases/tag/v2.1.1)

PiLab brings robot assembly, firmware builds and embedded Linux development to a Windows PC. Import a chassis you designed, mount a Raspberry Pi, wheels, LiDAR and a camera, then write a ROS 2 node on ARM64 Linux to drive the rover. Record the run to see how a change in mounting position or control logic affects where the robot stops.

**You can start without a physical board.** The browser runs the 3D scene and circuit experiments. Raspberry Pi OS in QEMU builds programs and loads kernel modules. Separate processor emulators execute your MCU firmware. Install the parts you need and select **EN** in the top right to switch languages. Your code, project names, terminal output and serial logs stay intact.

![Robot Studio with the parts library, a 4WD rover and its assembly tree](preview/studio-en.png)

## What can you build?

| Engineering question | Experiment | What to inspect |
| --- | --- | --- |
| Did the driver pick up my device tree properties? | Edit the thresholds, build a kernel module and overlay, and check device binding in the guest. | [Platform driver](projects/pilab_alarm/pilab_alarm.c), sysfs and kernel logs |
| How will my data collector handle a sensor bus? | Read IIO channels on virtual I²C and SPI buses or send frames over SocketCAN. | [Live samples](preview/linux-iio.png), CSV and [bus tests](projects/pilab_peripherals/README.md) |
| How should firmware handle a forward command near an obstacle? | Send clearance and wheel targets to an ESP32 or STM32 program on a differential or tracked base. | [Serial traffic](preview/esp32-new.png), wheel commands and the recorded path |
| Will the board fit my new plate? | Import a STEP assembly, separate solids, adjust spacers and measure clearances. | [Measurements](preview/ruler.png), STEP, DXF and drill coordinates |
| Can the arm reach a target, or the quadruped lift a paw? | Set a gripper position or teach several joints, replay locally, then command them from ROS 2. | [Gripper pose](preview/teach-arm.png), [joint feedback](preview/ros-teach-dog.png) and saved keyframes |
| Does camera placement affect the estimated bearing? | Place a red target and process rendered RGB frames in Python. | [Pixel count, centroid and horizontal bearing](preview/linux-vision.png) |

## Quick start

**Using the Windows executable?** Launch the EXE, select **EN**, open **Examples** and import `02-rover.robot.json`. The offline preview includes six projects and the required runtimes. Use **Environments** to install Pi, ROS 2 or MCU tools online. The commands below are for a source checkout.

### Try assembly and motion

Use Windows x64, Node.js 22.13 or later and a browser with WebGL 2. Open PowerShell in a short local NTFS path.

```powershell
git clone https://github.com/HuangXiang103/PiLab.git
cd PiLab
npm.cmd ci
npm.cmd run preview
```

Open [the local preview](http://127.0.0.1:8787/). In **Robot Studio**, choose **New → Explorer · 4WD**. Drag empty space to orbit, scroll to zoom and double-click a component to focus. Choose **Simulate**, drive with W/A/S/D and press Space to brake. Ctrl+C stops the preview server.

For a working project, open another PowerShell window at the repository root and run `npm.cmd run samples`. The generator uses Chrome by default. For Edge, set `$env:PILAB_BROWSER='msedge'` first.

Each run creates a new directory under `samples/output` with [six editable projects](samples/README.md#english), supporting files and `PiLab-Demos.zip`. Drop a `.robot.json` file into Robot Studio. The mounting plate, rover, omni base, arm, quadruped and drone all work in preview mode.

### Choose an installation

| Profile | Use it for | Start with |
| --- | --- | --- |
| `Preview` | Assembly, scenes, motion, poses and circuits. The commands above are sufficient. | `npm.cmd run preview` |
| `MCU` | Firmware editors, compilers, virtual serial ports and 17 board profiles. | `npm.cmd run mcu` |
| `Pi` | Raspberry Pi OS, kernel builds, Linux desktop, remote development and ROS 2. | `npm.cmd start` |
| `Full` | Both the Pi and MCU toolchains. | `npm.cmd start` |

For a full install, allow **35 GiB of free host disk space**. Install Python 3.12+ and Windows OpenSSH Client. Make sure `curl.exe`, `tar.exe` and `fsutil.exe` are available. Initial setup downloads pinned dependencies, prepares a fresh system disk and builds examples. Choose `Pi` or `MCU` in place of `Full` to install just one toolchain.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\setup.ps1 -Profile Full
```

Start the selected profile with the command in the table. For Linux work, use the page opened by the launcher and wait for the Pi to connect. To select Python explicitly, append `-PythonExe 'C:\Tools\Python312\python.exe'` with your path. SSH defaults to local port 2222. Choose a different port with `-SshPort 2223` on first setup. Re-run the same setup command to resume an interrupted download. See [installation and recovery](setup/README.md) for details.

## How does the LiDAR mount affect stopping distance?

A rover approaches a crate until its LiDAR reads about **600 mm**. If you move the sensor **50 mm forward** and leave the program alone, where will the chassis stop?

| Three steps in the warehouse | Replay at the first stop |
| --- | --- |
| ![The rover after approaching, waiting and reversing](preview/lidar-program-en.png) | ![The orange sample marks X 0.723 m and a forward range of 0.609 m before reversing](preview/lidar-review-en.png) |

1. Import `02-rover.robot.json`. Open **Simulate → Program**. Choose **Reset pose → Record → Run program**. The rover approaches the crate, waits one second and reverses 250 mm.
2. Stop recording, open **Replay** and choose **Forward LiDAR**. Read X on the flat section at the bottom of the range curve. This is the position **before the reverse move**.
3. Go **Back to studio**. Select the LiDAR and change its Z position from `-92` to `-42` mm. Repeat from the origin. For the third run, leave the new mount in place and set **LiDAR approach** to `550` mm.

| Local simulation | Mount Z | Target | Base X at stop | LiDAR range | Front clearance |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | −92 mm | 600 mm | 0.723 m | 0.609 m | 0.359 m |
| Move sensor | −42 mm | 600 mm | 0.672 m | 0.610 m | 0.410 m |
| Adjust target | −42 mm | 550 mm | 0.724 m | 0.558 m | 0.358 m |

**Range starts at the sensor.** The first two readings differ by only 1 mm, yet the chassis stopped about 51 mm earlier. Reducing the target by 50 mm brought the base back close to the original spot. The editor uses Z forward in millimetres. Recorded poses and ROS use X forward in metres. Simulation and sampling intervals affect the last few digits.

[Reproduce the experiment and compare CSVs](samples/README.md#lidar-experiment) · [Motion program](panel/studio/sequence.js) · [Telemetry fields](panel/studio/recorder.js)

## Develop Linux drivers on the Pi

The **Pi** and **Full** profiles run Raspberry Pi OS Lite ARM64 on a QEMU Raspberry Pi 4B with four emulated cores and 2 GiB of RAM. A 32 GiB sparse SD image contains a **20 GiB root partition**. Run `uname -m`, `lsblk` and `df -h /` in the Linux terminal to inspect the architecture, partitions and free space.

### Follow a value from the device tree to sysfs

Find `compatible = "pilab,alarm-v1"` in the [device tree overlay](projects/pilab_alarm/pilab-alarm-overlay.dts). Linux matches this device to the [platform driver](projects/pilab_alarm/pilab_alarm.c). The driver reads two thresholds, accepts a 12-bit sample through sysfs and reports the alarm state.

Pause other experiments writing to this device. In the **Pi terminal**, try the preinstalled driver with its default thresholds.

```bash
dev=/sys/bus/platform/devices/pilab-alarm
for raw in 0 2400 2600 2400 2200 2400; do
    echo "$raw" > "$dev/sample"
    cat "$dev/state"
done
```

Look at the third column for each occurrence of `2400`. The results are `0`, `1` and `0`. The LED turns on at 2600, turns off at 2200 and keeps its previous state in between. Continue with the [binding and reload tests](projects/pilab_alarm/README.md) or open **Terminal → Linux peripherals** to test I²C, SPI, IIO, GPIO and SocketCAN.

### Create a project

- **Edit inside the guest** under **Terminal → Linux projects**. The [eight templates](projects/README.md#八种工程起点) cover C, a kernel module with a device tree overlay, C++ differential drive, IIO voltage acquisition, SocketCAN, Modbus RTU over a pseudo-terminal, Python and ROS 2. Ctrl+S saves a file. Ctrl+Enter starts a build.
- **Edit on Windows** in [PiLab.code-workspace](PiLab.code-workspace). Open a project source file, save and press Ctrl+Shift+B. The guest builds in a temporary folder and returns artifacts to `.state/builds` on Windows. The following PowerShell commands create and test a new module.

```powershell
node lab.mjs ready
node build.mjs new module lab_probe
node build.mjs test projects/lab_probe
```

The build produces `lab_probe.ko` and `sample.dtbo`. Loading them is a separate step. The Windows tree and the guest’s `~/projects` are separate copies. Run `node projects.mjs list` to compare them. To edit guest files directly, install VS Code and Remote - SSH and run `npm.cmd run vscode`. You can also use `npm.cmd run shell`, the browser terminal or the Linux desktop.

[Guest builds and file transfer](projects/README.md) · [Sensor and bus drivers](projects/pilab_peripherals/README.md) · [C telemetry service](projects/telemetry/README.md) · [Modbus lab](preview/linux-rtu.png) · [C examples](work/README.md)

## Build firmware and test circuits

Browse **426 parts in 17 categories** by name, interface or capability. The collection includes controllers, motors, encoders, sensors, displays, drivers and communications modules. Of these, 304 have circuit contacts and 120 have adapters for sending experimental signals to firmware. The two sets overlap. Try one of [31 circuit templates](固件与电路.md) or wire your own circuit on the [breadboard](preview/electronic.png).

| Family | 17 build profiles | Entry point and runtime |
| --- | --- | --- |
| [STM32](stm32/README.md) | F100, F205, F405, L475, F103 Blue Pill, F411 Black Pill, F407, H743 | [app.c](stm32/app.c) · QEMU or Renode |
| [ESP32](esp32/README.md) | ESP32-S3-WROOM, S3 SuperMini, C3 Mini, WEMOS LOLIN32 | [pilab.ino](esp32/pilab/pilab.ino) · Arduino CLI and Espressif QEMU |
| [AVR](avr/README.md) | Arduino Uno, Nano, Mega | [app.c](avr/app.c) · AVR-GCC and QEMU |
| [RP2040](pico/README.md) | Raspberry Pi Pico, Pico W | [app.c](pico/app.c) · single-core rp2040js |

**Test the alarm over UART.** In **MCU**, choose STM32F103 or ESP32-S3-WROOM. Build and start the firmware. After `READY`, send `3000`, `2400` and `2200` on separate lines. Expect the LED to stay on for the first two values and turn off for the third. Compare this with the Linux driver's hysteresis. Stop the firmware and choose **Edit code**. Ctrl+S saves. Ctrl+Enter saves and builds. Profiles in a family share source files, so rebuild each target you use.

**Let firmware command the wheels.** Mount a supported controller on a differential or tracked base and place a crate ahead of it. Start firmware in the simulator’s **MCU** pane. Hold W to inspect wheel targets. The example reduces forward commands below 480 mm of clearance and stops forward motion at 180 mm or less. Send `guard 120 140 140` in the serial lab to see what happens when both wheels request forward motion with 120 mm of clearance.

[Parts catalog](preview/catalog-controllers.png) · [Firmware editor](preview/firmware-editor.png) · [STM32 servo signal](preview/stm32-servo.png)

## Build a robot from your own model

Start with an empty frame or modify one of [16 kits](preview/preset.png). They include differential, omni, Ackermann and tracked bases, four- and six-legged robots, a six-axis arm, mobile manipulator, SCARA cell, gantry, forklift, camera gimbal and quadrotor. An assembly supports up to 180 parts.

| Set hole spacing and spacers | Reuse a course across designs |
| --- | --- |
| ![Plate dimensions, corner radius and hole patterns](preview/plate-plan-en.png) | ![Warehouse layout with obstacles placed in world coordinates](preview/field-custom-en.png) |

1. **Import geometry.** Open STEP/STP, STL, OBJ, a self-contained GLB or URDF. For a URDF with meshes, zip the file and its STL, OBJ or static DAE assets together, preserving relative paths. Export STEP from SOLIDWORKS or use the [Windows converter](solidworks/README.md) on a machine with a licensed copy of SOLIDWORKS 2026.
2. **Assemble and measure.** [Separate STEP solids](preview/split.png) and assign parent links, joint axes, home positions and limits. Recreate CAD mates and control logic in the editor. G moves, R rotates, M measures two surface points and E toggles the exploded view. Design a plate with up to six hole patterns and 24 spacers. Fit a [Pi 4B](preview/plate-pi.png) to a 58 × 49 mm pattern.
3. **Change the experiment.** Switch between eight scenes including a warehouse, factory, orchard and test track. Place up to 48 objects per scene, including racks, cones, pallets and red targets. Save a `.field.json` for another robot.
4. **Plan motion.** Program up to 48 steps, set a gripper position or adjust groups of leg joints. Teach up to 24 poses across 64 axes. Export `.poses.json` to replay them on a compatible model.

**Unitree Go2 is an optional download.** Choose **New → Unitree Go2 → Download and open** or run `npm.cmd run go2` to create `Unitree-Go2.zip`. The importer fetches the URDF, seven meshes and license from a [pinned upstream revision](https://github.com/unitreerobotics/unitree_ros/tree/37e8cf528f1e2bded0cd615b63b7b66b6881b3cc/robots/go2_description). Inspect 42 links, adjust 12 joints, replay five paw-lift poses and switch to the front camera or planar scan. The built-in generic quadruped and the Go2 use different poses and joint limits.

## Control the robot with ROS 2

ROS 2 Jazzy runs in an Ubuntu ARM64 environment inside the Pi guest. The `pilab-ros` wrapper enters this environment with `~/projects` mapped to `/projects`. The browser receives velocity and joint commands and returns odometry, scans, joint feedback and camera frames.

On **Explorer · 4WD**, select **Simulate → Reset pose → Connect ROS 2**. Keep the scene visible and open **Linux terminal** in the simulation view. Try one command at a time. Stop a running node with Ctrl+C before starting the next, and use just one motion controller.

```bash
pilab-ros python3 /projects/ros/observe.py
pilab-ros python3 /projects/ros/play.py drive=400 turn=90 drive=300
pilab-ros python3 /projects/ros/vision.py
```

| Experiment | Code and topics | What to look for |
| --- | --- | --- |
| Closed-loop driving | [play.py](projects/ros/play.py) publishes `/cmd_vel` and reads `/odom`. | In a clear area, drive 400 mm, turn left 90° and drive 300 mm. Expect X near 0.40 m and Y near 0.30 m. |
| LiDAR approach | [approach.py](projects/ros/approach.py) reads `/scan`. | Put a crate ahead of the robot. Inspect the 36 rays and compare them with the mount pose in `/pilab/laser_pose`. |
| Machine vision | [vision.py](projects/ros/vision.py) reads `/camera/image_raw` and `/camera/camera_info`. | Place a red target. Estimate its centroid and bearing from 160 × 120 RGB8 frames, then turn the rover and compare. |
| Multi-axis playback | [teach.py](projects/ros/teach.py) sends `/pilab/joint_targets` and reads `/joint_states`. | Use ROS 2 from the arm or quadruped pose panel and compare commanded angles with feedback. |

Export a ROS description ZIP with the URDF and meshes. From PowerShell, run `node model.mjs "path\to\02-rover.ros.zip" --check` with the actual path. Drop the ZIP onto [模型送到Linux.cmd](模型送到Linux.cmd) to validate and transfer it. See the [topic and node reference](projects/ros/README.md).

## Verify the environment

PiLab 2.1.0 passed [40 test groups](test/README.md) on the local full setup, covering 24 browser and model groups, five MCU groups and 11 connected groups. One ARM64 ROS 2 test of the route above finished at X 0.398 m, Y 0.297 m and yaw 89.67°. These figures describe a simulation run. Hardware performance requires separate measurements.

| Check | Run from the repository root |
| --- | --- |
| Preview and editable projects | `npm.cmd test` and `npm.cmd run samples -- --verify` |
| Full installation | Start the guest, then run `npm.cmd run doctor -- --guest --full --en`. |
| Windows source and guest builds | `npm.cmd run test:build` |
| All regression groups | Save your work. In a separate full test checkout, follow the [startup instructions](test/README.md#完整环境) and run `npm.cmd run test:all`. |

## Files and simulation limits

- **Moving projects.** Ctrl+S in Robot Studio downloads a `.robot.json`. The editor switches to `.robot.zip` above 64 MiB of model data. The archive supports 256 MiB of models, with up to 90 MiB per imported model. Both formats retain original assets, programs, poses and scenes. Save circuits separately as `.circuit.json`. Automatic saves belong to a browser and origin. Export before switching browser, port or computer.
- **Fidelity.** The guest kernel, applications, ROS nodes and firmware execute code. Peripheral registers, electrical connections, sensors, motion and collision use simplified models. Walking and grasping demonstrations use kinematics. There is no Unitree hardware SDK integration. Verify pinouts, power, timing, forces, braking and safeguards on the intended hardware.
- **Local data.** This repository contains source, installers, example generators, guides and screenshots. Disk images, keys, toolchains and personal CAD assets stay local. Guest user `pi` has passwordless sudo. Run trusted projects only. Keep session URLs and `.state` private and control ports on loopback. See [third-party software and licenses](THIRD_PARTY.md).
- **Shutdown.** Save projects, stop controllers and builds, then run `npm.cmd stop`. Closing the browser leaves the VM running.

[Setup](setup/README.md) · [Robot Studio](机器人工作台.md) · [Circuits and firmware](固件与电路.md) · [Linux projects](projects/README.md) · [ROS 2](projects/ros/README.md) · [Test guide](test/README.md)
