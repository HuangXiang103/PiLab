# PiLab 可编辑示例 · Editable projects

[小车停车实验](#小车停车实验) · [English](#english) · [LiDAR experiment](#lidar-experiment)

在源码目录运行 `npm.cmd ci` 和 `npm.cmd run samples`。生成器使用本机 Chrome，也可以先在 PowerShell 设置 `$env:PILAB_BROWSER='msedge'` 使用 Edge。它在 `samples/output` 新建目录，使用独立浏览器会话，不需要树莓派虚拟机。加上 `-- --verify` 可以在生成后自动导入并检查六个工程。

如果已经拿到 `PiLab-Demos.zip`，先解压。打开「机器人工作台」→「导入」，选择一个 `.robot.json`，也可直接把文件拖入工作台。每次导入都会创建独立项目。仿真时保持页面可见。

| 打开的文件 | 先做什么 | 可以改什么 |
| --- | --- | --- |
| `01-mount.robot.json` | 选中底板，查看四根支柱与树莓派 4B 的安装孔。 | 调整板长、孔距或支柱高度。对照随附的 STEP、DXF 和孔位 CSV。 |
| `02-rover.robot.json` | 打开「运行仿真」→「编程」，让四驱车靠近货箱、等待、倒车。 | 移动雷达，用下方实验比较三次停车位置。 |
| `03-omni.robot.json` | 在「编程」运行直行、横移、左转和倒车。 | 把横移量从 300 mm 改成 150 mm，观察转弯后的终点。 |
| `04-arm.robot.json` | 打开「关节」→「姿态示教」，回放 7 帧夹爪定位与开合动作。 | 修改一个过渡时间，比较末端轨迹和各轴速度。 |
| `05-quadruped.robot.json` | 在「姿态示教」观察通用四足模型的 12 个关节屈伸。 | 改一帧膝关节角度。这个文件使用通用四足的关节名称和行程。 |
| `06-drone.robot.json` | 在「编程」运行起飞、横移、返航和降落。 | 将第一步的 800 mm 改为另一高度，确认最后高度回到 0。 |

## 小车停车实验

**问题**　控制程序按雷达读数停车。如果把雷达向车头移动 50 mm，怎样让底盘仍然停在原来的位置？

1. 导入 `02-rover.robot.json`。保留仓储中心、货箱和初始朝向。打开「运行仿真」→「编程」，确认三步依次是「激光靠近」600 mm、「等待」1 s 和「直行」−250 mm。全程使用本地程序，断开其他控制器。
2. 点「回到原点」→「记录轨迹」→「运行程序」。等三步执行完成，点「停止记录」→「回看」。右图选择「正前方激光」，把时间轴拖到曲线最低的水平段。此时小车在等候，左图右上角显示底盘的 X、Y。记录 X，再切到「前方余量」读出车头净距。下载这一轮的 CSV。
3. 「返回装配」，在装配树中选择「激光雷达」。只改右侧「位置」中的 **Z**，从 `-92` 改为 `-42`，按回车。装配坐标的正 Z 指向车头，以毫米为单位。重新进入仿真，从原点重复第 2 步。
4. 保持雷达在 `-42`。将第一步「激光靠近」改为 **550 mm**，其余两步不变。从原点再记录一次。比较三次停车时的 X 和车头净距。

| 本地仿真记录 | 安装 Z | 目标读数 | 停车 X | 正前方激光 | 车头净距 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 原始装配 | −92 mm | 600 mm | 0.723 m | 0.609 m | 0.359 m |
| 只移雷达 | −42 mm | 600 mm | 0.672 m | 0.610 m | 0.410 m |
| 再改目标 | −42 mm | 550 mm | 0.724 m | 0.558 m | 0.358 m |

在这条直线路线上，**货箱近端位置 ≈ 底盘 X ＋ 雷达安装 Z ÷ 1000 ＋ 正前方激光**，三次约为 1.24 m。雷达前移会更早达到同一读数。把目标读数减去相同的位移量，底盘就能接近原来的停车位置。时间步长和采样时刻会影响末位数字。这里只测试测距参考点，安装干涉、支架和实车安全距离要另外检查。

CSV 的 `x_m` 取**最大值所在行**，同一行的 `laser_forward_m` 是雷达读数，`front_clearance_m` 是车头净距。最后一行已经倒车，`travel_m` 还包含倒车路程。也可以将三份 CSV 存入单独的文件夹，在该文件夹打开 PowerShell 运行下面的命令。

```powershell
Get-ChildItem -File -Filter '*.csv' | ForEach-Object {
    $filename = $_.Name
    $stop = Import-Csv -LiteralPath $_.FullName |
        Sort-Object { [double]$_.x_m } -Descending |
        Select-Object -First 1
    $stop | Select-Object @{Name='file'; Expression={$filename}}, x_m, laser_forward_m, front_clearance_m
}
```

## 交换文件

- 在「布置场地」导入 `02-warehouse.field.json`，让另一台机器人跑相同的场地。
- `.poses.json` 用于「姿态示教」。目标模型的关节名称、单位和行程需要匹配。
- `.ros.zip` 包含近似 URDF 和网格，可拖到「模型送到Linux.cmd」。需要继续编辑时保留 `.robot.json` 原件。这些示例使用简化碰撞和运动学，缺少实测惯量和实机保护。

## English

Run `npm.cmd ci` and `npm.cmd run samples` at the repository root. The generator uses a fresh Chrome session and writes a new folder under `samples/output`. For Edge, set `$env:PILAB_BROWSER='msedge'` first. Use `npm.cmd run samples -- --verify` to import and check all six projects. No VM is required.

If you already have `PiLab-Demos.zip`, extract it. In **Robot Studio**, select **Import** or drop one `.robot.json` file to create a separate project. Keep the simulation visible.

| Project | First experiment |
| --- | --- |
| `01-mount` | Select the plate. Change the hole spacing or spacer height and compare the result with the supplied STEP, DXF and drill table. |
| `02-rover` | Open **Simulate → Program**. Approach the crate, wait a second and reverse. Use the experiment below to change the sensor position. |
| `03-omni` | Halve the 300 mm sideways move in **Program**. Check the final pose after the turn and reverse. |
| `04-arm` | In **Joints**, play the seven poses. Change a transition time and compare the motion of the gripper. |
| `05-quadruped` | Replay the 12 joints of the generic quadruped. Adjust a knee angle in one pose. |
| `06-drone` | Run the flight program. Change the initial 800 mm altitude and check that the drone returns to ground level. |

## LiDAR experiment

**How can the rover stop at the same spot after you move its LiDAR 50 mm forward?**

1. Import `02-rover.robot.json`. Keep the warehouse, crate and heading unchanged. Open **Simulate → Program**. Check that the rover will approach to 600 mm, wait 1 s and drive −250 mm. Use the local program with other controllers disconnected.
2. Select **Reset pose → Record → Run program**. When all three steps finish, stop recording and open **Replay**. Select **Forward LiDAR** and scrub to the flat bottom of the curve. Read X above the path plot. Check the front clearance at that same sample. Download the CSV before the next run.
3. Go **Back to studio**. Select the LiDAR and change only its position **Z** from `-92` to `-42`. Press Enter. Positive Z points forward in the assembly editor and uses millimetres. Repeat step 2 from the origin.
4. Keep Z at `-42` and change **LiDAR approach** to **550 mm**. Reset the pose and record once more.

| Local simulation | Mount Z | Target | X at stop | Forward LiDAR | Front clearance |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | −92 mm | 600 mm | 0.723 m | 0.609 m | 0.359 m |
| Move sensor | −42 mm | 600 mm | 0.672 m | 0.610 m | 0.410 m |
| Adjust target | −42 mm | 550 mm | 0.724 m | 0.558 m | 0.358 m |

For this straight approach, add base X in metres, mount Z divided by 1000 and forward range in metres. All three runs put the near face of the crate at about **1.24 m**. Moving the sensor forward makes it reach the target range sooner. Reducing the target by the same amount restores the original stopping position to within a few millimetres in this example. Sampling and simulation timing vary. Check mechanical clearance and braking margins independently on hardware.

In each CSV, find the row with the **largest `x_m`**. Read `laser_forward_m` and `front_clearance_m` on that row. The final row is after the reverse move and `travel_m` includes both directions. To compare files, place the three CSVs in a separate folder and run the PowerShell block above there.

Load `02-warehouse.field.json` under **Edit scene** to reuse the course. Pose files require matching joint names, units and travel limits. Each `.ros.zip` contains an approximate URDF and meshes. Keep the `.robot.json` file for editing. These examples use simulated motion without measured inertia or hardware safety controls.
