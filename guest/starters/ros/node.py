"""Publish a small velocity command in PiLab's local ROS domain."""
import rclpy
from geometry_msgs.msg import Twist
from rclpy.node import Node


class Example(Node):
    def __init__(self):
        super().__init__('@NAME@')
        self.publisher = self.create_publisher(Twist, '/cmd_vel', 10)
        self.ticks = 0
        self.create_timer(0.1, self.update)

    def update(self):
        msg = Twist()
        if self.ticks < 15:
            msg.linear.x = 0.15
        self.publisher.publish(msg)
        self.ticks += 1


def main():
    rclpy.init()
    node = Example()
    try:
        while rclpy.ok() and node.ticks < 19:
            rclpy.spin_once(node)
    finally:
        if rclpy.ok():
            node.publisher.publish(Twist())
        node.destroy_node()
        if rclpy.ok():
            rclpy.shutdown()


if __name__ == '__main__':
    main()
