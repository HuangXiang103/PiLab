"""One Modbus RTU device and a polling client on a local Linux PTY pair.

This exercise supports function 03 only and uses a fixed virtual meter.
The PTY exercises Linux byte I/O, without modelling RS-485 direction or timing.
"""
import os
import pty
import select
import struct
import time
import tty


def crc16(data):
    crc = 0xffff
    for byte in data:
        crc ^= byte
        for _ in range(8):
            crc = (crc >> 1) ^ (0xa001 if crc & 1 else 0)
    return crc


def frame(payload):
    return payload + struct.pack('<H', crc16(payload))


def payload(data):
    if len(data) < 4 or data[-2:] != struct.pack('<H', crc16(data[:-2])):
        raise ValueError('Invalid or truncated RTU frame')
    return data[:-2]


def reply(request, registers):
    try:
        body = payload(request)
    except ValueError:
        return None
    if len(body) != 6 or body[0] != 1:
        return None
    unit, fn, offset, count = struct.unpack('>BBHH', body)
    if fn != 3:
        return frame(bytes([unit, fn | 0x80, 1]))
    if not 1 <= count <= 125:
        return frame(bytes([unit, 0x83, 3]))
    if offset + count > len(registers):
        return frame(bytes([unit, 0x83, 2]))
    values = registers[offset:offset + count]
    return frame(bytes([unit, fn, 2 * count]) + struct.pack(f'>{count}H', *values))


def read_exact(fd, size, timeout=1.0):
    end = time.monotonic() + timeout
    buf = bytearray()
    while len(buf) < size:
        left = end - time.monotonic()
        if left <= 0 or not select.select([fd], [], [], left)[0]:
            raise TimeoutError('Meter did not send the complete frame')
        chunk = os.read(fd, size - len(buf))
        if not chunk:
            raise EOFError('Serial link closed')
        buf.extend(chunk)
    return bytes(buf)


def poll(registers):
    device, client = pty.openpty()
    try:
        tty.setraw(client)
        request = frame(struct.pack('>BBHH', 1, 3, 0, 2))
        if os.write(client, request) != len(request):
            raise OSError('Incomplete request')
        result = reply(read_exact(device, 8), registers)
        if not result or os.write(device, result) != len(result):
            raise OSError('No complete reply')
        header = read_exact(client, 3)
        if header[1] & 0x80:
            error = payload(header + read_exact(client, 2))
            raise ValueError(f'Meter exception {error[2]}')
        if header != bytes([1, 3, 4]):
            raise ValueError('Unexpected response header')
        response = header + read_exact(client, 6)
        print('TX', request.hex(' '), 'RX', response.hex(' '))
        return struct.unpack('>HH', payload(response)[3:])
    finally:
        os.close(client)
        os.close(device)


if __name__ == '__main__':
    voltage, current = poll([2416, 370])
    print(f'{voltage / 100:.2f} V  {current} mA  {voltage * current / 100000:.2f} W')
