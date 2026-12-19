#!/usr/bin/env python3
"""Differential drive demonstration. Output left and right wheel speeds in mm/s."""
import math
import sys
import time

TRACK_MM = 164.0
PERIOD_S = 0.1
LIMIT = 200


def wheels(forward, yaw):
    half = TRACK_MM * yaw / 2.0
    speed = (forward + half, forward - half)
    scale = max(1.0, max(abs(v) for v in speed) / LIMIT)
    return tuple(round(v / scale) for v in speed)


def command(t):
    # Smooth figure-eight. Steering direction reverses every four seconds.
    return wheels(62, 1.15 * math.sin(math.pi * t / 4.0))


if __name__ == "__main__":
    if "--test" in sys.argv:
        assert wheels(0, 0) == (0, 0)
        assert wheels(100, 1) == (182, 18)
        assert wheels(0, -1) == (-82, 82)
        assert max(map(abs, wheels(200, 2))) == LIMIT
        print("PASS: stop, curve, pivot, saturation")
    else:
        start = time.monotonic()
        try:
            for n in range(160):
                time.sleep(max(0, start + n * PERIOD_S - time.monotonic()))
                print(*command(n * PERIOD_S), flush=True)
            print(0, 0, flush=True)
        except (BrokenPipeError, KeyboardInterrupt):
            pass
