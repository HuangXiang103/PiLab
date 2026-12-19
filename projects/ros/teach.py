#!/usr/bin/env python3
"""Replay synchronized joint keyframes against PiLab's simulated ROS 2 bridge.

Use pilab-ros python3 /projects/ros/teach.py robot.poses.json. The dash form
reads one bounded JSON line, reports progress as JSON and stops on EOF.
This example has no hardware collision checks. Use only in PiLab.
"""
import json
import math
import os
import re
import select
import sys
import time

MAX_INPUT = 65536


def validate(plan):
    if not isinstance(plan, dict) or plan.get('format') != 'pilab-poses-v1':
        raise ValueError('format')
    names = plan.get('names')
    if (not isinstance(names, list) or not 1 <= len(names) <= 64 or
            not all(isinstance(n, str) and re.fullmatch(r'[A-Za-z0-9_-]{1,96}', n) for n in names)
            or len(set(names)) != len(names)):
        raise ValueError('names')
    units = plan.get('units')
    if (not isinstance(units, list) or len(units) != len(names)
            or any(unit not in ('m', 'rad') for unit in units)):
        raise ValueError('units')
    steps = plan.get('frames')
    if not isinstance(steps, list) or not 1 <= len(steps) <= 24:
        raise ValueError('frames')
    for step in steps:
        if not isinstance(step, dict):
            raise ValueError('frame')
        delay = step.get('time')
        q = step.get('q')
        if type(delay) not in (float, int) or not .2 <= delay <= 30:
            raise ValueError('duration')
        if (not isinstance(q, list) or len(q) != len(names)
                or not all(type(x) in (float, int) and -100 <= x <= 100 for x in q)):
            raise ValueError('positions')
    return names, units, steps


def blend(start, target, t):
    t = min(1.0, max(0.0, t))
    f = t * t * (3.0 - 2.0 * t)
    return [float(a + (b - a) * f) for a, b in zip(start, target)]


def emit(**data):
    print(json.dumps(data, separators=(',', ':')), flush=True)


def replay(plan, pipe):
    names, units, steps = validate(plan)
    import rclpy
    from sensor_msgs.msg import JointState

    rclpy.init(args=[])
    node = rclpy.create_node('pilab_teach_' + str(os.getpid()))
    feedback = None
    stamp = 0.0

    def update(msg):
        nonlocal feedback, stamp
        measured = dict(zip(msg.name, msg.position))
        if all(n in measured and math.isfinite(measured[n]) for n in names):
            feedback = [measured[n] for n in names]
            stamp = time.monotonic()

    def spin():
        if not rclpy.ok() or (pipe and select.select([sys.stdin], [], [], 0)[0]):
            raise InterruptedError()
        rclpy.spin_once(node, timeout_sec=.04)

    try:
        node.create_subscription(JointState, '/joint_states', update, 1)
        target = node.create_publisher(JointState, '/pilab/joint_targets', 1)
        deadline = time.monotonic() + 18.0
        while feedback is None or target.get_subscription_count() == 0:
            if time.monotonic() >= deadline:
                raise RuntimeError('feedback')
            spin()
        command = JointState()
        command.name = names
        tolerance = [.0005 if unit == 'm' else .003 for unit in units]
        for index, step in enumerate(steps):
            start, origin = time.monotonic(), feedback
            next_publish = start
            emit(step=index, count=len(steps))
            finished = None
            while True:
                spin()
                now = time.monotonic()
                if now - stamp > 1.2:
                    raise RuntimeError('feedback')
                if finished is not None and stamp > finished:
                    if all(abs(a - b) < tol for a, b, tol in zip(feedback, step['q'], tolerance)):
                        break
                    if now - finished > 4:
                        raise RuntimeError('limit')
                if now < next_publish:
                    continue
                fraction = (now - start) / step['time']
                command.header.stamp = node.get_clock().now().to_msg()
                command.position = blend(origin, step['q'], fraction)
                target.publish(command)
                if fraction >= 1 and finished is None:
                    finished = now
                next_publish = now + .04
        emit(done=True, count=len(steps))
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: pilab-ros python3 /projects/ros/teach.py robot.poses.json')
    pipe = sys.argv[1] == '-'
    try:
        if pipe:
            data = sys.stdin.buffer.readline(MAX_INPUT + 1)
        else:
            with open(sys.argv[1], 'rb') as source:
                data = source.read(MAX_INPUT + 1)
        if not data or len(data) > MAX_INPUT:
            raise ValueError('size')
        replay(json.loads(data), pipe)
    except (KeyboardInterrupt, InterruptedError, BrokenPipeError):
        return
    except (ValueError, UnicodeError, RecursionError, OverflowError):
        emit(error='format')
        raise SystemExit(2)
    except RuntimeError as exc:
        emit(error=str(exc) if str(exc) in ('feedback', 'limit') else 'process')
        raise SystemExit(1)


if __name__ == '__main__':
    main()
