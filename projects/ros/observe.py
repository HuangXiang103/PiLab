#!/usr/bin/env python3
"""Observe a PiLab simulation from ROS 2 without sending motion commands."""
import math
import time

import rclpy
from nav_msgs.msg import Odometry
from sensor_msgs.msg import JointState, LaserScan, Range
from std_msgs.msg import Float32MultiArray


def main():
    rclpy.init()
    node = rclpy.create_node('pilab_observe')
    received = {}

    def record(key, text):
        received[key] = (time.monotonic(), text)

    def odom(msg):
        p = msg.pose.pose.position
        record('odom', f'pos=({p.x:+.2f}, {p.y:+.2f}, {p.z:+.2f}) m')

    def joints(msg):
        values = '  '.join(f'{k}={v:+.2f}' for k, v in zip(msg.name[:3], msg.position))
        record('axes', f'{len(msg.name)} axes  {values}')

    def scan(msg):
        valid = [r for r in msg.ranges if math.isfinite(r)]
        if valid:
            record('lidar', f'{len(msg.ranges)} rays, nearest={min(valid):.2f} m')

    def target(msg):
        if len(msg.data) == 4:
            x, y, w, h = msg.data
            record('target', f'target=({x:.2f},{y:.2f}) size=({w:.2f},{h:.2f})')

    node.create_subscription(Odometry, '/odom', odom, 2)
    node.create_subscription(JointState, '/joint_states', joints, 2)
    node.create_subscription(LaserScan, '/scan', scan, 2)
    node.create_subscription(Float32MultiArray, '/pilab/target', target, 2)
    node.create_subscription(Range, '/pilab/sonar',
                             lambda m: record('sonar', f'sonar={m.range:.2f} m'), 2)
    try:
        last = 0
        print('PiLab ROS 2 | Ctrl+C to stop', flush=True)
        while rclpy.ok():
            rclpy.spin_once(node, timeout_sec=0.10)
            now = time.monotonic()
            if now - last < 1.0:
                continue
            last = now
            recent = [text for stamp, text in received.values() if now - stamp < 1.2]
            if recent:
                print('  |  '.join(recent), flush=True)
            else:
                print('Waiting for the simulation. Click Connect ROS 2.', flush=True)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
