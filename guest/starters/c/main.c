#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>

/* Replace the sample with a hardware I/O read in your application. */
static unsigned millivolts(unsigned raw)
{
    return (raw * 3300u + 2047u) / 4095u;
}

int main(int argc, char **argv)
{
    char *end;
    const char *value = argc > 1 ? argv[1] : "2048";
    errno = 0;
    unsigned long raw = strtoul(value, &end, 10);
    if (errno || end == value || *end || raw > 4095u) {
        fprintf(stderr, "usage: %s [0..4095]\n", argv[0]);
        return EXIT_FAILURE;
    }
    printf("raw=%lu voltage=%u mV\n", raw, millivolts(raw));
    return EXIT_SUCCESS;
}
