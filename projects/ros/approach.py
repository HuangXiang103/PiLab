#!/usr/bin/env python3
"""PiLab simulation only. Stop the rover with the forward laser ray near 0.60 m."""
import math
import time

import rclpy
from geometry_msgs.msg import PoseStamped, Twist
from nav_msgs.msg import Odometry
from sensor_msgs.msg import LaserScan


def main():
    rclpy.init()
    node = rclpy.create_node('pilab_approach')
    pub = node.create_publisher(Twist, '/cmd_vel', 1)
    samples = {}

    def observe(key, msg):
        samples[key] = (time.monotonic(), msg)

    for cls, name in ((Odometry, '/odom'), (LaserScan, '/scan'),
                      (PoseStamped, '/pilab/laser_pose')):
        node.create_subscription(cls, name, lambda msg, key=name: observe(key, msg), 1)

    def stop():
        if rclpy.ok():
            pub.publish(Twist())

    goal = 0.60
    deadline = time.monotonic() + 20.0
    start = None
    next_print = 0.0
    try:
        print(f'PiLab laser approach, goal={goal:.2f} m. Ctrl+C to stop.', flush=True)
        while rclpy.ok() and time.monotonic() < deadline:
            # Let all three feedback streams progress even on a slow emulated CPU.
            until = time.monotonic() + 0.07
            while time.monotonic() < until:
                rclpy.spin_once(node, timeout_sec=0.02)
            now = time.monotonic()
            if len(samples) != 3 or now - min(t for t, _ in samples.values()) > 0.65:
                stop()
                if start is not None:
                    raise SystemExit('Stopped: feedback timeout.')
                continue
            p = samples['/odom'][1].pose.pose.position
            if start is None:
                start = (p.x, p.y)
                deadline = now + 25.0
            q = samples['/pilab/laser_pose'][1].pose.orientation
            angle = 2 * math.atan2(q.z, q.w)
            scan = samples['/scan'][1]
            if not scan.ranges or scan.angle_increment <= 0:
                raise SystemExit('Stopped: invalid laser configuration.')
            index = round((-angle - scan.angle_min) / scan.angle_increment) % len(scan.ranges)
            distance = scan.ranges[index]
            if not math.isfinite(distance):
                raise SystemExit('Stopped: no forward laser return.')
            travel = math.hypot(p.x - start[0], p.y - start[1])
            if distance <= goal + 0.012:
                stop()
                print(f'STOP laser={distance:.3f} m, travel={travel:.3f} m', flush=True)
                return
            if travel >= 4.0:
                raise SystemExit('Stopped: 4 m travel limit.')
            msg = Twist()
            msg.linear.x = min(0.28, max(0.035, (distance - goal) * 0.85))
            pub.publish(msg)
            if now >= next_print:
                print(f'laser={distance:.3f} m  v={msg.linear.x:.3f} m/s  travel={travel:.3f} m',
                      flush=True)
                next_print = now + 0.45
        raise SystemExit('Stopped: timeout. Connect a rover with a laser and place a crate ahead.')
    except KeyboardInterrupt:
        pass
    finally:
        stop()
        time.sleep(0.15)
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
