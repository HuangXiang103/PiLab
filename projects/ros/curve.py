#!/usr/bin/env python3
"""Local ROS 2 velocity publisher, intended only for PiLab simulation."""
import math
import time
import rclpy
from geometry_msgs.msg import Twist

rclpy.init()
node = rclpy.create_node('pilab_curve')
pub = node.create_publisher(Twist, '/cmd_vel', 5)
try:
    deadline = time.monotonic()+15
    while pub.get_subscription_count() == 0:
        if time.monotonic() > deadline:
            raise SystemExit('Connect the robot viewport to ROS 2 first.')
        rclpy.spin_once(node,timeout_sec=0.1)
    start=time.monotonic()
    while (t:=time.monotonic()-start)<12:
        m=Twist()
        m.linear.x=0.18
        m.angular.z=0.52*math.cos(t*math.pi/4)
        pub.publish(m)
        time.sleep(0.1)
finally:
    if rclpy.ok():
        pub.publish(Twist())
        time.sleep(0.15)
    node.destroy_node()
    rclpy.try_shutdown()
