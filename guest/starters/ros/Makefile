.PHONY: all test run
all:
	python3 -m py_compile node.py

test: all
	pilab-ros python3 -c "import rclpy; from geometry_msgs.msg import Twist; print('PASS ROS 2 imports')"

run: all
	pilab-ros python3 /projects/@NAME@/node.py
