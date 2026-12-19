import os
import pty
import unittest

from meter import frame, payload, poll, read_exact, reply


class MeterTest(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(frame(bytes.fromhex('01 03 00 00 00 0a')),
                         bytes.fromhex('01 03 00 00 00 0a c5 cd'))

    def test_uart(self):
        self.assertEqual(poll([2416, 370]), (2416, 370))
        with self.assertRaisesRegex(ValueError, 'exception 2'):
            poll([0])

    def test_bad_frame(self):
        self.assertIsNone(reply(bytes.fromhex('01 03 00 00 00 02 00 00'), [1, 2]))
        self.assertIsNone(reply(frame(bytes.fromhex('02 03 00 00 00 02')), [1, 2]))
        self.assertEqual(payload(reply(frame(bytes.fromhex('01 03 00 00 00 00')), [1])),
                         bytes.fromhex('01 83 03'))

    def test_timeout(self):
        device, client = pty.openpty()
        try:
            with self.assertRaises(TimeoutError):
                read_exact(device, 4, .025)
        finally:
            os.close(client)
            os.close(device)


if __name__ == '__main__':
    unittest.main()
