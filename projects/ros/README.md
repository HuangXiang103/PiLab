# 让树莓派上的 ROS 2 程序控制三维机器人

在「机器人工作台」打开「探索者 · 四驱车」，点「运行仿真」→「回到原点」→「连接 ROS 2」。保持场景可见，打开仿真页上方的「Linux 终端」。页面上的快捷按钮会填入命令，核对后按回车执行。先用 Ctrl+C 结束上一个控制器。

```bash
# 仅读取传感器
pilab-ros python3 /projects/ros/observe.py

# 前进 400 mm，左转 90°，再前进 300 mm
pilab-ros python3 /projects/ros/play.py drive=400 turn=90 drive=300

# 处理机载相机的真实渲染像素
pilab-ros python3 /projects/ros/vision.py
```

## 可修改的实验

| 文件 | 建议操作 |
| --- | --- |
| [observe.py](observe.py) | 观察里程计、关节、激光和距离。可先调整激光雷达的位置再比较。 |
| [play.py](play.py) | 从「编程」面板生成动作命令。最多 48 步。原地转向和直行通过里程计闭环控制，停车后等待两次新的静止反馈。 |
| [teach.py](teach.py) | 「关节」→「姿态示教」→「ROS 2」。把多轴姿态传给 ARM64 上的节点，按名称发布关节位置并检查反馈。也可执行 `pilab-ros python3 /projects/ros/teach.py /projects/my_robot/arm.poses.json`。 |
| [curve.py](curve.py) | 发布曲线速度控制命令。请在空旷场景测试。 |
| [approach.py](approach.py) | 在车正前方放一个障碍，尝试让前向激光束测距接近 0.60 m。距离基准是激光雷达。 |
| [vision.py](vision.py) | 选择红色标靶场地，读取 RGB 图像，估算红色区域质心和水平角度。 |
| [smoke.py](smoke.py) | 在装有激光雷达的差速车上检查话题和运动反馈。 |
| [model.py](model.py) | 检查工作台导出的描述 ZIP。Windows 端可用 `node model.mjs 路径.zip --check` 只做验证。 |
| [bridge.py](bridge.py) | 连接场景与 ROS 2。修改后断开并重连。 |

## 话题约定

方向以浏览器仿真器为参照。位置采用米，转角采用弧度。`/odom` 使用 `odom` 和 `base_link`，x 轴向前，y 轴向左，z 轴向上。不同底盘支持的速度分量不同。

| 话题 | 类型 | 用途 |
| --- | --- | --- |
| `/cmd_vel` | geometry_msgs/Twist | 输入。linear.x 前进、linear.y 横移、linear.z 升降、angular.z 偏航。0.65 秒没有新速度时停止当前速度指令。 |
| `/pilab/joint_targets` | sensor_msgs/JointState | 输入。带名称时可单独更新关节。省略名称时按模型顺序提供完整 position 数组。最多 64 个关节。 |
| `/joint_states` | sensor_msgs/JointState | 输出。当前关节名称及位置。直线轴用米，旋转轴用弧度。 |
| `/odom` | nav_msgs/Odometry | 输出。位姿与车体速度。 |
| `/scan` | sensor_msgs/LaserScan | 输出。激光雷达平面上的 36 个方向。 |
| `/pilab/laser_pose` | geometry_msgs/PoseStamped | 输出。相对于底盘的雷达安装位姿。 |
| `/pilab/sonar` | sensor_msgs/Range | 输出。已装距离探头的模拟测距。 |
| `/pilab/target` | std_msgs/Float32MultiArray | 输出。打开目标识别后检测到的红色区域，依次为归一化质心 x、y 和包围框宽、高。 |
| `/camera/image_raw` | sensor_msgs/Image | 输出。按需生成 160 × 120 的 RGB8 图像，速率受渲染和虚拟机性能影响。 |
| `/camera/camera_info` | sensor_msgs/CameraInfo | 输出。虚拟相机的投影参数。 |
| `/pilab/camera_pose` | geometry_msgs/PoseStamped | 输出。相机光学坐标系相对底盘的位姿。 |

## 运行位置

`pilab-ros` 进入客机 `/opt/pilab-jazzy` 中的 Ubuntu ARM64 环境，运行 ROS 2 Jazzy ros-core 和 rclpy。`/projects` 与树莓派 `~/projects` 共享。在其中运行 `ros2 topic list`、`ros2 topic echo /odom --once`，用 `exit` 退出。ROS_DOMAIN_ID 设为 68，发现范围限制在本机。

一次仅运行一个仿真连接与一个运动控制器。页面隐藏时会暂停场景并断开控制连接。用「制动」中断动作。示例仅针对 PiLab 的局部实验环境。[宇树 Go2](../../机器人工作台.md#宇树-go2) 和内置四足都可以通过 `teach.py` 按名称控制关节。两套模型的几何尺寸和行程不同，步态使用本地运动学，未接入真机 SDK。切勿把这些演示节点直接连接到实物。
