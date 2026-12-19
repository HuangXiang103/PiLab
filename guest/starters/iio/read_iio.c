#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <glob.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int read_line(const char *dir, const char *key, char *out, size_t size)
{
    char path[4096];
    int n = snprintf(path, sizeof path, "%s/%s", dir, key);
    if (n < 0 || (size_t)n >= sizeof path) return -1;
    FILE *f = fopen(path, "r");
    if (!f) return -1;
    char *line = fgets(out, (int)size, f);
    int ok = line && (strchr(line, '\n') || feof(f));
    fclose(f);
    if (!ok) return -1;
    out[strcspn(out, "\r\n")] = '\0';
    return 0;
}

static int sample(const char *dir)
{
    char raw[80], scale[80], *end;
    if (read_line(dir, "in_voltage0_raw", raw, sizeof raw) ||
        read_line(dir, "in_voltage0_scale", scale, sizeof scale)) return -1;
    errno = 0;
    long n = strtol(raw, &end, 10);
    if (errno || end == raw || *end || n < 0 || n > 4095) return -1;
    double factor = strtod(scale, &end);
    if (errno || end == scale || *end || !isfinite(factor) || factor <= 0 ||
        !isfinite(n * factor)) return -1;
    printf("raw=%ld voltage=%.3f mV\n", n, n * factor);
    return 0;
}

int main(int argc, char **argv)
{
    // A fixture path is accepted for unit tests. Production reads the
    // specific PiLab device by name as IIO indices can change on a reboot.
    if (argc == 2) return sample(argv[1]) < 0 ? EXIT_FAILURE : EXIT_SUCCESS;
    if (argc != 1) return EXIT_FAILURE;
    glob_t devices = {0};
    int result = EXIT_FAILURE;
    if (!glob("/sys/bus/iio/devices/iio:device*", 0, NULL, &devices)) {
        for (size_t i = 0; i < devices.gl_pathc; ++i) {
            char name[80];
            const char *dir = devices.gl_pathv[i];
            if (read_line(dir, "name", name, sizeof name) || strcmp(name, "pilab_adc")) continue;
            printf("device=%s\n", dir);
            if (!sample(dir)) result = EXIT_SUCCESS;
            break;
        }
    }
    globfree(&devices);
    if (result) fputs("No valid pilab_adc sample. Run the bus in hold mode first.\n", stderr);
    return result;
}
