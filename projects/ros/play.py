#!/usr/bin/env python3
"""Run a small PiLab action list against the simulated ROS 2 topics.

Example: pilab-ros python3 /projects/ros/play.py drive=400 turn=90 drive=300
Only use in an isolated PiLab simulation. There is no hardware safety layer.
"""
import math
import re
import sys
import time

import rclpy
from geometry_msgs.msg import PoseStamped, Twist
from nav_msgs.msg import Odometry
from sensor_msgs.msg import JointState, LaserScan, Range


def parse(args):
    if not 1 <= len(args) <= 48:
        raise ValueError('Use 1 to 48 steps, e.g. drive=400 turn=-90 wait=0.5')
    limits = {'drive': (-10000, 10000), 'turn': (-720, 720), 'slide': (-10000, 10000),
              'arc': (-720, 720), 'height': (0, 3000), 'wait': (.1, 120),
              'angle': (-10000, 10000), 'linear': (-10000, 10000),
              'laser': (200, 10000), 'sonar': (200, 4000)}
    result = []
    for word in args:
        spec, sep, raw = word.partition('=')
        op, _, arg = spec.partition(':')
        if not sep or op not in limits:
            raise ValueError('Unsupported step ' + word)
        value = float(raw)
        low, high = limits[op]
        if not low <= value <= high:
            raise ValueError('Out of range ' + word)
        if op in ('angle', 'linear'):
            if not re.fullmatch(r'[A-Za-z0-9_]{1,90}', arg):
                raise ValueError('Invalid joint name')
        elif op == 'arc':
            arg = float(arg)
            if not 0.05 <= arg <= 20:
                raise ValueError('Invalid turn radius')
        elif arg:
            raise ValueError('Unexpected argument ' + word)
        result.append((op, arg, value))
    return result


class Player:
    def __init__(self, node):
        self.node = node
        self.seen = {}
        self.pub = node.create_publisher(Twist, '/cmd_vel', 1)
        self.targets = node.create_publisher(JointState, '/pilab/joint_targets', 1)
        for cls, name in ((Odometry, '/odom'), (LaserScan, '/scan'),
                          (PoseStamped, '/pilab/laser_pose'), (Range, '/pilab/sonar'),
                          (JointState, '/joint_states')):
            node.create_subscription(cls, name,
                                     lambda msg, key=name: self.record(key, msg), 1)

    def record(self, name, msg):
        self.seen[name] = time.monotonic(), msg

    def spin(self, seconds=0.07):
        end = time.monotonic() + seconds
        while rclpy.ok() and time.monotonic() < end:
            rclpy.spin_once(self.node, timeout_sec=0.02)

    def get(self, topic):
        stamp, value = self.seen.get(topic, (0, None))
        if value is None or time.monotonic() - stamp > .85:
            raise RuntimeError('Missing or stale feedback from ' + topic)
        return value

    def pose(self):
        p = self.get('/odom').pose.pose
        return (p.position.x, p.position.y, p.position.z,
                2 * math.atan2(p.orientation.z, p.orientation.w))

    def send(self, forward=0., lateral=0., vertical=0., angular=0.):
        msg = Twist()
        msg.linear.x, msg.linear.y, msg.linear.z = forward, lateral, vertical
        msg.angular.z = angular
        self.pub.publish(msg)

    def connect(self):
        until = time.monotonic() + 20
        while time.monotonic() < until:
            self.spin()
            if '/odom' in self.seen and self.pub.get_subscription_count():
                self.spin(.25)
                return
        raise RuntimeError('Connect the PiLab simulator to ROS 2 first')

    def distance(self, op):
        if op == 'sonar':
            d = self.get('/pilab/sonar').range
        else:
            q = self.get('/pilab/laser_pose').pose.orientation
            angle = 2 * math.atan2(q.z, q.w)
            scan = self.get('/scan')
            if scan.angle_increment <= 0 or not scan.ranges:
                raise RuntimeError('Invalid laser configuration')
            i = round((-angle - scan.angle_min) / scan.angle_increment)
            d = scan.ranges[i % len(scan.ranges)]
        if not math.isfinite(d):
            raise RuntimeError('No forward range reading')
        return d

    def joint(self, name, target, linear):
        def position():
            msg = self.get('/joint_states')
            if name not in msg.name:
                raise RuntimeError('Joint not installed: ' + name)
            return msg.position[msg.name.index(name)]

        initial = position()
        start = time.monotonic()
        duration = max(0.35, abs(target - initial) / (0.090 if linear else 1.0))
        msg = JointState()
        msg.name = [name]
        while rclpy.ok():
            elapsed = time.monotonic() - start
            fraction = min(1., elapsed / duration)
            q = initial + (target - initial) * fraction ** 2 * (3 - 2 * fraction)
            msg.header.stamp = self.node.get_clock().now().to_msg()
            msg.position = [q]
            self.targets.publish(msg)
            self.spin()
            if elapsed >= duration and abs(position() - target) < (.0006 if linear else .004):
                return
            if elapsed > duration + 3:
                raise RuntimeError('Joint did not reach its target: ' + name)

    def step(self, op, arg, raw):
        if op == 'wait':
            self.send()
            end = time.monotonic() + raw
            while time.monotonic() < end:
                self.spin()
                self.pose()
            return
        if op in ('angle', 'linear'):
            target = math.radians(raw) if op == 'angle' else raw * .001
            self.joint(arg, target, op == 'linear')
            return
        turning = op in ('turn', 'arc')
        sensing = op in ('laser', 'sonar')
        target = math.radians(raw) if turning else raw * .001
        tolerance = .014 if sensing else .007 if turning else .004
        x0, y0, _, a0 = self.pose()
        last_a, turned = a0, 0.
        start = changed = time.monotonic()
        best = math.inf
        stopped = 0
        last_feedback = None
        while rclpy.ok():
            self.spin()
            now = time.monotonic()
            x, y, h, a = self.pose()
            turned += math.atan2(math.sin(a - last_a), math.cos(a - last_a))
            last_a = a
            if turning:
                err = target - turned
            elif op == 'height':
                err = target - h
            elif sensing:
                err = self.distance(op) - target
            else:
                heading = a0 + (math.pi / 2 if op == 'slide' else 0.)
                err = target - ((x - x0) * math.cos(heading) + (y - y0) * math.sin(heading))
            if now - start > 240:
                raise RuntimeError('Action timed out')
            if abs(err) <= tolerance or (sensing and err < 0) or (op == 'arc' and err * target < 0):
                # The browser can still be moving when an in-tolerance sample
                # arrives. Confirm rest on two newer odometry messages. If we
                # coast past the target, the next iteration corrects the error.
                self.send()
                stamp, odom = self.seen['/odom']
                if last_feedback is not None and stamp != last_feedback:
                    twist = odom.twist.twist
                    velocity = (twist.linear.x, twist.linear.y, twist.linear.z, twist.angular.z)
                    stopped = stopped + 1 if max(map(abs, velocity)) < .0001 else 0
                    if stopped >= 2:
                        return
                last_feedback = stamp
                changed = now
                continue
            stopped, last_feedback = 0, None
            if abs(err) < best - .0003:
                changed, best = now, abs(err)
            if now - changed > 2.5:
                raise RuntimeError('No progress. Check obstacles and installed hardware.')
            cap = min(.8, .26 / arg) if op == 'arc' else .80 if turning else .27
            # Reduce gain near the goal to accommodate serial and DDS latency.
            near = abs(err) < (.12 if turning else .05)
            gain = 1.05 if near else 1.48
            rate = math.copysign(min(cap, max(.014 if turning else .009, gain * abs(err))), err)
            if turning:
                self.send(forward=abs(rate) * arg if op == 'arc' else 0., angular=rate)
            elif op == 'height':
                self.send(vertical=rate)
            elif op == 'slide':
                self.send(lateral=rate)
            else:
                self.send(forward=rate)


def main():
    try:
        steps = parse(sys.argv[1:])
    except ValueError as exc:
        raise SystemExit(str(exc)) from exc
    rclpy.init(args=[])
    node = rclpy.create_node('pilab_action_player')
    player = Player(node)
    try:
        player.connect()
        for i, step in enumerate(steps, 1):
            print(f'[{i}/{len(steps)}] {sys.argv[i]}', flush=True)
            player.step(*step)
        x, y, h, a = player.pose()
        print(f'DONE x={x:.3f} y={y:.3f} h={h:.3f} yaw={math.degrees(a):.2f}', flush=True)
    except KeyboardInterrupt:
        pass
    except RuntimeError as exc:
        raise SystemExit('STOP ' + str(exc)) from exc
    finally:
        if rclpy.ok():
            player.send()
            time.sleep(.16)
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
