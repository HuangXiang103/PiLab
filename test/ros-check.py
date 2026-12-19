import math
import time
import rclpy
from geometry_msgs.msg import PoseStamped, Twist
from nav_msgs.msg import Odometry
from sensor_msgs.msg import JointState, LaserScan, Range
from std_msgs.msg import Float32MultiArray

rclpy.init()
node = rclpy.create_node('pilab_diy_regression')
data = {}
for topic, cls in {'/odom': Odometry, '/scan': LaserScan, '/joint_states': JointState,
                   '/pilab/sonar': Range, '/pilab/target': Float32MultiArray,
                   '/pilab/laser_pose': PoseStamped}.items():
    node.create_subscription(cls, topic, lambda m, k=topic: data.update({k: m}), 2)
vel = node.create_publisher(Twist, '/cmd_vel', 2)
pose = node.create_publisher(JointState, '/pilab/joint_targets', 2)

try:
    deadline = time.monotonic()+40
    while len(data)<6 and time.monotonic()<deadline:
        rclpy.spin_once(node,timeout_sec=.08)
    print('Topics:', list(data))
    assert len(data)==6
    assert len(data['/scan'].ranges)==36
    offset = data['/pilab/laser_pose'].pose.position
    assert math.isclose(offset.y, .012, abs_tol=.0001), offset
    print('Laser mount m:', offset, 'sonar:', data['/pilab/sonar'].range)
    print('Target:', data['/pilab/target'].data)
    assert .4<data['/pilab/target'].data[0]<.6
    assert 'servo' in data['/joint_states'].name
    start = data['/odom'].pose.pose.position.x
    deadline = time.monotonic()+12
    while time.monotonic()<deadline:
        js = data['/joint_states']
        if abs(js.position[js.name.index('servo')]-.52)<.01 and data['/odom'].pose.pose.position.x>start+.12:
            break
        motion = Twist()
        if data['/odom'].pose.pose.position.x<start+.12:
            motion.linear.x=.15
        vel.publish(motion)
        pose.publish(JointState(name=['servo'],position=[.52]))
        for _ in range(8):
            rclpy.spin_once(node,timeout_sec=.01)
        time.sleep(.04)
    js=data['/joint_states']
    travel = data['/odom'].pose.pose.position.x-start
    assert travel>.06 and abs(js.position[js.name.index('servo')]-.52)<.01
    print('PASS named control, servo angle rad:',js.position[js.name.index('servo')],'travel m:',travel)
finally:
    vel.publish(Twist())
    time.sleep(.12)
    node.destroy_node()
    rclpy.try_shutdown()
