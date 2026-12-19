# PiLab 可编辑示例 · Editable projects

拿到示例包后，先解压 `PiLab-Demos.zip`。在机器人工作台点击「导入」，或将单个 `.robot.json` 文件拖进工作台。每次导入都会创建一个独立的本地项目。运行仿真时，保持窗口可见。

| 工程 | 实验 |
| --- | --- |
| `01-mount` | 安装底板、四根支柱和树莓派 4B。选中底板可改尺寸和孔位。另附 STEP、DXF 和孔位表。 |
| `02-rover` | 仓储中心。小车用激光靠近前方货箱，在 600 mm 左右等待 1 秒，再后退 250 mm。通过「编程」运行。 |
| `03-omni` | 全向底盘。通过「编程」运行直行、横移、旋转和退车。 |
| `04-arm` | 打开「关节」→「姿态示教」，运行 7 帧夹爪定位和开合动作。只演示运动学。 |
| `05-quadruped` | 姿态示教同时调整 12 个关节，观察屈腿和恢复。运动序列适用于工作台的通用四足模型。 |
| `06-drone` | 通过「编程」运行起飞、横移和返航降落。以高度 800 mm 为目标。 |

在仿真中用「布置场地」导入 `.field.json`，可以跨项目复用场地。`.poses.json` 可在关节名称、单位和行程一致的项目上通过「姿态示教」导入。`.ros.zip` 是 ROS 描述和网格包，可拖到「模型送到Linux.cmd」。请在模拟环境中使用这些实验。模型没有实测惯量，动作没有真机安全约束。

源码仓库中用 `npm ci` 和 `npm run samples` 生成新的样例目录。需本机 Chrome，或先设置 `$env:PILAB_BROWSER='msedge'`。生成过程使用新的临时网页会话，不读取已有的浏览器项目，不需要虚拟机。

## English

Unzip `PiLab-Demos.zip`. Import one `.robot.json` in Robot Studio to create a new editable project. Open **Simulate → Program** for the lidar rover, the omni base and the drone. Use the pose controls in **Joints** for the arm and quadruped. Select the base in the mounting plate project to edit dimensions, hole patterns and spacers.

Load the warehouse layout in **Edit scene**. The separate pose files require matching joint names, units and limits. Each `.ros.zip` contains an approximate URDF and its meshes. Run these motion examples only in simulation. In a source checkout, `npm run samples` generates a fresh pack in `samples/output` using Chrome or Edge.
