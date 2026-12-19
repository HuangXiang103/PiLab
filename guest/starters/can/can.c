#define _DEFAULT_SOURCE
#include <errno.h>
#include <linux/can.h>
#include <linux/can/raw.h>
#include <net/if.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>

static int attach(unsigned index)
{
    struct sockaddr_can addr = { .can_family = AF_CAN, .can_ifindex = (int)index };
    struct timeval timeout = { .tv_sec = 2 };
    int fd = socket(AF_CAN, SOCK_RAW, CAN_RAW);
    if (fd < 0) return -1;
    if (setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof timeout) ||
        bind(fd, (struct sockaddr *)&addr, sizeof addr)) {
        close(fd);
        return -1;
    }
    return fd;
}

static void store_le(uint8_t *out, int16_t speed)
{
    uint16_t value = (uint16_t)speed;
    out[0] = value & 0xff;
    out[1] = value >> 8;
}

static int load_le(const uint8_t *data)
{
    int value = data[0] | ((int)data[1] << 8);
    return value < 32768 ? value : value - 65536;
}

static int verify(int tx, int rx, canid_t id, int16_t left, int16_t right)
{
    struct can_frame cmd = { .can_id = id, .can_dlc = 4 }, echo = {0};
    store_le(cmd.data, left);
    store_le(cmd.data + 2, right);
    if (write(tx, &cmd, sizeof cmd) != sizeof cmd || read(rx, &echo, sizeof echo) != sizeof echo) {
        perror("CAN transfer");
        return 1;
    }
    if (echo.can_id != id || echo.can_dlc != 4 ||
        load_le(echo.data) != left || load_le(echo.data + 2) != right) {
        fputs("Frame or wheel speed mismatch\n", stderr);
        return 1;
    }
    printf("id=0x%03x left=%d right=%d mm/s\n", id, left, right);
    return 0;
}

int main(int argc, char **argv)
{
    if (argc != 2 || strncmp(argv[1], "pltest", 6) || !argv[1][6] ||
        strspn(argv[1] + 6, "0123456789") != strlen(argv[1] + 6)) {
        fputs("Use make test to create a temporary virtual CAN interface\n", stderr);
        return 2;
    }
    unsigned index = if_nametoindex(argv[1]);
    if (!index) { perror("if_nametoindex"); return 1; }
    int tx = attach(index), rx = attach(index);
    if (tx < 0 || rx < 0) { perror("CAN_RAW"); return 1; }
    int result = verify(tx, rx, 0x201, 120, -60) ||
                 verify(tx, rx, 0x201, -150, 150) ||
                 verify(tx, rx, 0x202, 0, 0);
    close(rx);
    close(tx);
    if (!result) puts("PASS SocketCAN loopback");
    return result;
}
