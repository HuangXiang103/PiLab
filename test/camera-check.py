import math
import sys
import time
import rclpy
from sensor_msgs.msg import Image, CameraInfo
from geometry_msgs.msg import PoseStamped, Twist

sys.path.insert(0, '/projects/ros')
from vision import locate

rclpy.init()
node = rclpy.create_node('pilab_lens_check')
data = dict()
for topic, cls in {'/camera/image_raw': Image, '/camera/camera_info': CameraInfo,
                   '/pilab/camera_pose': PoseStamped}.items():
    node.create_subscription(cls, topic, lambda m, k=topic: data.update({k: m}), 1)
drive = node.create_publisher(Twist, '/cmd_vel', 1)

try:
    deadline=time.monotonic()+32
    while len(data)<3 and time.monotonic()<deadline:
        rclpy.spin_once(node,timeout_sec=.1)
    print('camera channels',list(data),flush=True)
    assert len(data)==3
    image=data['/camera/image_raw']
    info=data['/camera/camera_info']
    pose=data['/pilab/camera_pose'].pose
    assert len(image.data)==57600 and image.encoding=='rgb8'
    assert math.isclose(info.k[0],60/math.tan(math.radians(34)),abs_tol=.001)
    assert pose.position.x>.12 and pose.position.z>.13
    p=locate(image)
    print('K',info.k, 'optical frame',pose, 'initial target',p,flush=True)
    assert p and 74<p[0]<86
    deadline=time.monotonic()+7
    cmd=Twist()
    cmd.angular.z=.30
    moved=False
    while time.monotonic()<deadline:
        drive.publish(cmd)
        end=time.monotonic()+.09
        while time.monotonic()<end:
            rclpy.spin_once(node,timeout_sec=.025)
        point=locate(data['/camera/image_raw'])
        if point and point[0]>p[0]+8:
            print('moved to',point,flush=True)
            moved=True
            break
    assert moved
    print('PASS RGB pixels changed after turning left via ROS 2',flush=True)
finally:
    drive.publish(Twist())
    time.sleep(.15)
    node.destroy_node()
    rclpy.try_shutdown()
