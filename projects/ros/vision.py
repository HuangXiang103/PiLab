#!/usr/bin/env python3
"""Find red pixels from ROS 2 RGB images. This does not use /pilab/target."""
import time

import numpy as np
import rclpy
from sensor_msgs.msg import CameraInfo, Image


def locate(image):
    if image.encoding != 'rgb8' or image.step < image.width * 3:
        raise ValueError('Expected a packed or row-padded RGB image')
    raw = np.frombuffer(image.data, dtype=np.uint8).reshape(image.height, image.step)
    rgb = raw[:, :image.width * 3].reshape(image.height, image.width, 3)
    r, g, b = np.moveaxis(rgb, 2, 0)
    mask = (r > 162) & (r > 2.15 * g) & (r > 1.7 * b)
    y, x = mask.nonzero()
    if len(x) < 5:
        return None
    return float(x.mean()), float(y.mean()), len(x)


def main():
    rclpy.init()
    node = rclpy.create_node('pilab_vision')
    state = {}

    def image(msg):
        point = locate(msg)
        text = 'no red target'
        if point:
            x, y, count = point
            fx = state.get('fx')
            text = f'red center=({x:.1f},{y:.1f}) px, {count} pixels'
            if fx:
                offset = np.degrees(np.arctan2(state['cx'] - x, fx))
                text += f', bearing={offset:+.1f} deg'
        print(f'{msg.width}x{msg.height} {msg.encoding} | {text}', flush=True)
        state['stamp'] = time.monotonic()

    node.create_subscription(Image, '/camera/image_raw', image, 1)
    node.create_subscription(CameraInfo, '/camera/camera_info',
                             lambda m: state.update(fx=m.k[0], cx=m.k[2]), 1)
    try:
        print('PiLab RGB camera | Ctrl+C to stop', flush=True)
        while rclpy.ok():
            rclpy.spin_once(node, timeout_sec=.2)
            if time.monotonic() - state.get('stamp', 0.) > 3.:
                print('Waiting for a mounted camera and ROS 2 connection...', flush=True)
                state['stamp'] = time.monotonic()
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
