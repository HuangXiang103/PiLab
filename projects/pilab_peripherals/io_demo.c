// SPDX-License-Identifier: GPL-2.0-only
// Userspace exercises for PiLab's private, dynamically numbered virtual buses.
#define _XOPEN_SOURCE 700
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <linux/i2c-dev.h>
#include <linux/i2c.h>
#include <linux/spi/spidev.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <unistd.h>

static void check(int test, const char *label)
{
    if (!test) {
        fprintf(stderr, "FAIL  %s\n", label);
        exit(EXIT_FAILURE);
    }
}
static int open_bus(int spi, unsigned int bus, unsigned int cs)
{
    char path[128], name[64], target[PATH_MAX];
    const char *prefix = "/sys/devices/platform/pilab-io/";
    int fd;

    if (spi)
        snprintf(name, sizeof(name), "spidev%u.%u", bus, cs);
    else
        snprintf(name, sizeof(name), "i2c-%u", bus);
    snprintf(path, sizeof(path), "/sys/class/%s/%s", spi ? "spidev" : "i2c-dev", name);
    check(realpath(path, target) && !strncmp(target, prefix, strlen(prefix)), "expected PiLab bus owner");
    snprintf(path, sizeof(path), "/dev/%s", name);
    fd = open(path, O_RDWR | O_CLOEXEC);
    if (fd < 0) { perror(path); exit(EXIT_FAILURE); }
    return fd;
}
static void exchange(int fd, uint8_t addr, uint8_t *tx, int n, uint8_t *rx, int m)
{
    struct i2c_msg parts[] = {
        { .addr=addr, .len=n, .buf=tx },
        { .addr=addr, .flags=I2C_M_RD, .len=m, .buf=rx },
    };
    struct i2c_rdwr_ioctl_data req = { .msgs=parts, .nmsgs=m ? 2u : 1u };
    int r = ioctl(fd, I2C_RDWR, &req);
    if (r < 0) { perror("I2C_RDWR"); exit(EXIT_FAILURE); }
    check(r == (int)req.nmsgs, "partial I2C transfer");
}
static void spi_io(int fd, const uint8_t *tx, uint8_t *rx, uint32_t n)
{
    struct spi_ioc_transfer packet = {
        .tx_buf = (uintptr_t)tx, .rx_buf = (uintptr_t)rx,
        .len = n, .speed_hz = 500000, .bits_per_word = 8,
    };
    const int r = ioctl(fd, SPI_IOC_MESSAGE(1), &packet);
    if (r < 0) { perror("SPI_IOC_MESSAGE"); exit(EXIT_FAILURE); }
    check(r == (int)n, "partial SPI transfer");
}
static void i2c_run(const char *mode, unsigned int bus)
{
    int fd = open_bus(0, bus, 0);
    uint8_t tx[129] = {0}, rx[16] = {0};
    if (!strcmp(mode, "rtc")) {
        exchange(fd, 0x68, tx, 1, rx, 7);
        check(rx[0] < 0x60 && rx[1] < 0x60 && rx[2] < 0x24 && rx[5] >= 1 && rx[5] <= 0x12, "RTC BCD");
        printf("PASS  RTC 0x68 UTC  20%02x-%02x-%02x %02x:%02x:%02x\n",
               rx[6], rx[5], rx[4], rx[2], rx[1], rx[0]);
    } else if (!strcmp(mode, "expander")) {
        tx[0] = 0xa5;
        exchange(fd, 0x20, tx, 1, rx, 1);
        check(rx[0] == 0xa5, "port latch");
        printf("PASS  I2C port 0x20  W 0xa5 -> R 0x%02x\n", rx[0]);
    } else if (!strcmp(mode, "oled")) {
        exchange(fd, 0x3c, tx, 1, NULL, 0);
        tx[0] = 0x40;
        for (int i = 0; i < 128; i++) tx[i+1] = (i & 1) ? 0xaa : 0x55;
        for (int page = 0; page < 8; page++)
            exchange(fd, 0x3c, tx, 129, NULL, 0);
        puts("PASS  OLED virtual frame 128 x 64, 8 pages, 1024 data bytes");
    } else {
        check(0, "unknown I2C test");
    }
    close(fd);
}
static void spi_run(const char *mode, unsigned int bus, unsigned int raw)
{
    const int flash = !strcmp(mode, "flash");
    int fd = open_bus(1, bus, flash);
    uint8_t rx[16] = {0};
    if (!flash) {
        const uint8_t tx[] = {1, 0x80, 0};
        spi_io(fd, tx, rx, sizeof(tx));
        unsigned int result = ((rx[1] & 3u) << 8) | rx[2];
        check(result == (raw >> 2), "MCP3008-like channel 0");
        printf("PASS  SPI ADC CH0  tx=01 80 00   rx=%02x %02x %02x   raw=%u\n", rx[0], rx[1], rx[2], result);
    } else {
        const uint8_t id[] = {0x9f,0,0,0}, enable = 6;
        const uint8_t program[] = {2,0,0,32,0x50,0x69,0x4c,0x61,0x62};
        const uint8_t readback[] = {3,0,0,32,0,0,0,0,0};
        spi_io(fd, id, rx, sizeof(id));
        check(rx[1] == 0xef && rx[2] == 0x40 && rx[3] == 0x17, "demo flash ID");
        spi_io(fd, &enable, rx, 1);
        spi_io(fd, program, rx, sizeof(program));
        spi_io(fd, readback, rx, sizeof(readback));
        check(!memcmp(program+4, rx+4, 5), "demo flash program & readback");
        printf("PASS  virtual SPI NOR  ID ef4017  offset=32  bytes=%.5s\n", (char *)rx+4);
    }
    close(fd);
}
int main(int argc, char **argv)
{
    unsigned int i2c, spi, raw;
    FILE *f;
    check(argc == 2, "io_demo rtc | expander | oled | spi | flash");
    f = fopen("/sys/bus/platform/devices/pilab-io/buses", "r");
    check(f && fscanf(f, "%u %u", &i2c, &spi) == 2, "load pilab_bus first");
    fclose(f);
    f = fopen("/sys/bus/platform/devices/pilab-io/adc_raw", "r");
    check(f && fscanf(f, "%u", &raw) == 1, "read adc_raw");
    fclose(f);
    if (!strcmp(argv[1], "spi") || !strcmp(argv[1], "flash"))
        spi_run(argv[1], spi, raw);
    else
        i2c_run(argv[1], i2c);
    return 0;
}
