"""Check that ROS 2 receives a live simulated scan and can command the viewport."""
import time
import rclpy
from nav_msgs.msg import Odometry
from sensor_msgs.msg import LaserScan
from geometry_msgs.msg import Twist

rclpy.init()
node = rclpy.create_node("pilab_smoke_test")
pub = node.create_publisher(Twist, "/cmd_vel", 5)
feedback = {}
node.create_subscription(Odometry,"/odom",lambda m: feedback.update(x=m.pose.pose.position.x),5)
node.create_subscription(LaserScan,"/scan",lambda m: feedback.update(rays=len(m.ranges)),5)
try:
    until=time.monotonic()+35
    while time.monotonic()<until and (pub.get_subscription_count()==0 or len(feedback)<2):
        rclpy.spin_once(node,timeout_sec=0.1)
    assert feedback.get("rays")==36, "Connect the simulator to ROS 2 before testing"
    start=feedback["x"]
    print("Scan from simulator:",feedback,flush=True)
    until=time.monotonic()+5
    while time.monotonic()<until and feedback["x"]<start+0.12:
        cmd=Twist()
        cmd.linear.x=0.22
        pub.publish(cmd)
        rclpy.spin_once(node,timeout_sec=0.1)
        time.sleep(0.05)
    assert feedback["x"]>start+0.05, "Choose the differential car and reset it to the origin"
    print("PASS /scan, /cmd_vel, /odom. Travel (m):",round(feedback["x"]-start,3),flush=True)
finally:
    if rclpy.ok():
        pub.publish(Twist())
        time.sleep(.2)
    node.destroy_node()
    rclpy.try_shutdown()
