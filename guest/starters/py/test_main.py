import unittest
from main import alarm


class TestAlarm(unittest.TestCase):
    def test_bands(self):
        self.assertFalse(alarm(2400))
        self.assertTrue(alarm(2600))
        self.assertTrue(alarm(2400, True))
        self.assertFalse(alarm(2200, True))

    def test_limits(self):
        with self.assertRaises(ValueError):
            alarm(-1)


if __name__ == '__main__':
    unittest.main()
