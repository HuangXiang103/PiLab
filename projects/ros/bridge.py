#!/usr/bin/env python3
"""Bridge one PiLab viewport to local ROS 2. Units are metres, seconds, radians."""
import array
import base64
import binascii
import json
import math
import os
import select
import sys
import time
import zlib
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import PoseStamped, Twist
from nav_msgs.msg import Odometry
from sensor_msgs.msg import CameraInfo, Image, JointState, LaserScan, Range
from std_msgs.msg import Float32MultiArray


def emit(data):
    print(json.dumps(data, allow_nan=False, separators=(',', ':')), flush=True)


def finite(values, bound=10000):
    return all(isinstance(n, (float, int)) and math.isfinite(n) and abs(n) <= bound
               for n in values)


class Simulator(Node):
    def __init__(self):
        super().__init__('pilab_sim_' + str(os.getpid()))
        self.create_subscription(Twist, '/cmd_vel', self.motion, 5)
        self.create_subscription(JointState, '/pilab/joint_targets', self.pose, 5)
        self.odom = self.create_publisher(Odometry, '/odom', 5)
        self.joints = self.create_publisher(JointState, '/joint_states', 5)
        self.laser = self.create_publisher(LaserScan, '/scan', 5)
        self.mount = self.create_publisher(PoseStamped, '/pilab/laser_pose', 5)
        self.sonar = self.create_publisher(Range, '/pilab/sonar', 5)
        self.target = self.create_publisher(Float32MultiArray, '/pilab/target', 5)
        self.image = self.create_publisher(Image, '/camera/image_raw', 1)
        self.info = self.create_publisher(CameraInfo, '/camera/camera_info', 1)
        self.eye = self.create_publisher(PoseStamped, '/pilab/camera_pose', 1)
        self.requested = False
        self.fragments = []
        self.frame_id = None
        self.last_poll = 0.

    def poll(self):
        now = time.monotonic()
        if now - self.last_poll < .45:
            return
        self.last_poll = now
        need = any(p.get_subscription_count() for p in (self.image, self.info, self.eye))
        if need != self.requested:
            self.requested = need
            self.fragments.clear()
            emit({'camera': need})

    def image_part(self, msg):
        """Join ordered pieces of one bounded 160x120 RGB frame from the viewport."""
        if not self.requested:
            return
        serial, i, n = (msg.get(k) for k in ('image', 'i', 'n'))
        data, pose = msg.get('data'), msg.get('pose')
        if not (all(type(v) is int for v in (serial, i, n)) and 0 <= i < n <= 7
                and isinstance(data, str) and 0 < len(data) <= 12000
                and isinstance(pose, list) and len(pose) == 7 and finite(pose)):
            return
        if i == 0:
            self.frame_id = serial
            self.fragments.clear()
        if serial != self.frame_id or i != len(self.fragments):
            return
        self.fragments.append(data)
        if i + 1 < n:
            return
        compressed = base64.b64decode(''.join(self.fragments), validate=True)
        self.fragments.clear()
        decoder = zlib.decompressobj()
        pixels = decoder.decompress(compressed, 57601)
        if len(pixels) != 57600 or not decoder.eof:
            return
        stamp = self.get_clock().now().to_msg()
        m = Image()
        m.header.stamp, m.header.frame_id = stamp, 'pilab_camera_optical'
        m.width, m.height, m.step, m.encoding = 160, 120, 480, 'rgb8'
        m.data = array.array('B', pixels)
        self.image.publish(m)
        ci = CameraInfo()
        ci.header, ci.width, ci.height = m.header, m.width, m.height
        ci.distortion_model, ci.d = 'plumb_bob', [0.] * 5
        f = 60. / math.tan(math.radians(34))
        ci.k = [f, 0., 79.5, 0., f, 59.5, 0., 0., 1.]
        ci.r = [1., 0., 0., 0., 1., 0., 0., 0., 1.]
        ci.p = [f, 0., 79.5, 0., 0., f, 59.5, 0., 0., 0., 1., 0.]
        self.info.publish(ci)
        p = PoseStamped()
        p.header.stamp, p.header.frame_id = stamp, 'base_link'
        p.pose.position.x, p.pose.position.y, p.pose.position.z = map(float, pose[:3])
        q = p.pose.orientation
        q.x, q.y, q.z, q.w = map(float, pose[3:])
        self.eye.publish(p)

    def motion(self, msg):
        if finite([msg.linear.x, msg.linear.y, msg.linear.z, msg.angular.z], 20):
            emit({'twist': dict(linear=msg.linear.x, lateral=msg.linear.y,
                                vertical=msg.linear.z, angular=msg.angular.z)})

    def pose(self, msg):
        if 0 < len(msg.position) <= 64 and finite(msg.position, 100):
            command = {'joints': list(msg.position)}
            if msg.name:
                if len(msg.name) != len(msg.position) or len(set(msg.name)) != len(msg.name):
                    return
                command['names'] = list(msg.name)
            emit(command)

    def feedback(self, data):
        if not isinstance(data, dict):
            return
        stamp = self.get_clock().now().to_msg()
        x, y, yaw, v, w = (data.get(k, 0.0) for k in ('x','y','yaw','v','w'))
        lateral = data.get('lateral', 0.0)
        height = data.get('height', 0.0)
        vertical = data.get('vertical', 0.0)
        if not finite([x, y, yaw, v, w, lateral, height, vertical]):
            return
        od = Odometry()
        od.header.stamp = stamp
        od.header.frame_id, od.child_frame_id = 'odom', 'base_link'
        od.pose.pose.position.x = float(x)
        od.pose.pose.position.y = float(y)
        od.pose.pose.position.z = float(height)
        od.pose.pose.orientation.z = math.sin(yaw / 2)
        od.pose.pose.orientation.w = math.cos(yaw / 2)
        od.twist.twist.linear.x = float(v)
        od.twist.twist.linear.y = float(lateral)
        od.twist.twist.linear.z = float(vertical)
        od.twist.twist.angular.z = float(w)
        self.odom.publish(od)
        js, names = data.get('joints', []), data.get('names', [])
        if isinstance(js,list) and 0 < len(js) <= 64 and finite(js):
            msg = JointState()
            msg.header.stamp = stamp
            if not isinstance(names,list) or len(names)!=len(js) or not all(isinstance(n,str) for n in names):
                names=['joint_'+str(i) for i in range(len(js))]
            msg.name = names
            msg.position = [float(p) for p in js]
            self.joints.publish(msg)
        scan = data.get('scan', [])
        pose = data.get('laserPose')
        mounted = isinstance(pose, list) and len(pose) == 4 and finite(pose)
        if mounted:
            m = PoseStamped()
            m.header.stamp, m.header.frame_id = stamp, 'base_link'
            m.pose.position.x, m.pose.position.y, m.pose.position.z = map(float, pose[:3])
            m.pose.orientation.z = math.sin(pose[3] / 2)
            m.pose.orientation.w = math.cos(pose[3] / 2)
            self.mount.publish(m)
        if isinstance(scan,list) and 1 < len(scan) <= 720 and finite(scan):
            msg = LaserScan()
            msg.header.stamp = stamp
            msg.header.frame_id = 'pilab_laser' if mounted else 'base_link'
            msg.angle_min = 0.0
            msg.angle_increment = 2*math.pi/len(scan)
            msg.angle_max = msg.angle_increment*(len(scan)-1)
            msg.range_min, msg.range_max = 0.02, 20.0
            msg.ranges = [float(d) if 0.02<=d<=20 else float('inf') for d in scan]
            self.laser.publish(msg)
        sonar = data.get('sonar')
        if finite([sonar]):
            m = Range()
            m.header.stamp, m.header.frame_id = stamp, 'pilab_sonar'
            m.radiation_type, m.field_of_view = Range.ULTRASOUND, 0.26
            m.min_range, m.max_range = 0.02, 4.0
            m.range = float(sonar) if 0.02 <= sonar <= 4.0 else float('inf')
            self.sonar.publish(m)
        vision = data.get('vision')
        if isinstance(vision, list) and len(vision) == 4 and finite(vision, 1):
            self.target.publish(Float32MultiArray(data=[float(n) for n in vision]))


def main():
    rclpy.init()
    node = Simulator()
    emit({'ready':True})
    buffer=b''
    try:
        while rclpy.ok():
            rclpy.spin_once(node,timeout_sec=0.025)
            node.poll()
            if select.select([0],[],[],0)[0]:
                data = os.read(0,65536)
                if not data:
                    break
                buffer += data
                *lines,buffer=buffer.split(b'\n')
                if len(buffer)>65536:
                    break
                latest = None
                for line in lines:
                    try:
                        msg = json.loads(line)
                        if not isinstance(msg, dict):
                            continue
                        if 'image' in msg:
                            node.image_part(msg)
                        else:
                            latest = msg
                    except (ValueError, TypeError, OverflowError, zlib.error, binascii.Error):
                        pass
                if latest is not None:
                    node.feedback(latest)
    except (KeyboardInterrupt, BrokenPipeError):
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__=='__main__':
    main()
