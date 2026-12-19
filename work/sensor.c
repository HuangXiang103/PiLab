#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <poll.h>
#include <stdbool.h>
#include <stdio.h>
#include <string.h>
#include <time.h>

enum { ADC_MAX = 4095, VREF_MV = 3300, LED_ON = 2600, LED_OFF = 2200 };
_Static_assert(0 < LED_OFF && LED_OFF < LED_ON && LED_ON < ADC_MAX,
               "Check LED thresholds");

// 中间区间保留上一次的状态，避免读数在阈值附近波动时反复开关。
static bool next_led(bool was_on, unsigned raw)
{
    if (raw >= LED_ON) return true;
    if (raw <= LED_OFF) return false;
    return was_on;
}

static bool read_adc(size_t index, unsigned *raw)
{
    static const unsigned samples[] = {
        1900, 2400, 2599, 2600, 2599, 2630, 2400, 2201, 2200, 2210, 2400
    };
    if (index >= sizeof samples / sizeof samples[0]) return false;
    *raw = samples[index];
    return true;
}

static void show_led(unsigned raw, bool on)
{
    unsigned mv = (raw * VREF_MV + ADC_MAX / 2) / ADC_MAX;
    printf("ADC %4u   %4u mV   LED [%c] %s\n", raw, mv,
           on ? '*' : ' ', on ? "ON" : "OFF");
    fflush(stdout);
}

static int self_test(void)
{
    const struct { unsigned raw; bool expected; } cases[] = {
        {0, false}, {LED_ON - 1, false}, {LED_ON, true},
        {LED_ON - 1, true}, {ADC_MAX, true}, {LED_OFF + 1, true},
        {LED_OFF, false}, {LED_OFF + 1, false}
    };
    bool on = false;
    size_t count = sizeof cases / sizeof cases[0];
    for (size_t i = 0; i < count; ++i) {
        on = next_led(on, cases[i].raw);
        if (on != cases[i].expected) {
            fprintf(stderr, "FAIL sample %zu: ADC=%u LED=%d expected=%d\n",
                    i + 1, cases[i].raw, on, cases[i].expected);
            return 1;
        }
    }
    printf("PASS: %zu hysteresis checks\n", count);
    return 0;
}

// The kernel owns the hysteresis state in this mode. Re-open attributes for
// every operation so the driver can be unbound safely while the UI is idle.
#define DEVICE "/sys/bus/platform/devices/pilab-alarm/"
static int driver_stream(void)
{
    struct pollfd input = { .fd = 0, .events = POLLIN };
    char previous[96] = "", line[96];
    setvbuf(stdin, NULL, _IONBF, 0);
    for (;;) {
        FILE *state = fopen(DEVICE "state", "r");
        if (!state) { perror("pilab-alarm/state"); return 1; }
        if (!fgets(line, sizeof line, state)) { fclose(state); return 1; }
        fclose(state);
        if (strcmp(previous, line)) {
            fputs(line, stdout);
            fflush(stdout);
            strcpy(previous, line);
        }
        int result = poll(&input, 1, 250);
        if (result < 0) { if (errno == EINTR) continue; return 1; }
        if (!result) continue;
        if (!(input.revents & POLLIN) || !fgets(line, sizeof line, stdin)) return 0;
        unsigned value;
        char tail;
        if (sscanf(line, "%u %c", &value, &tail) != 1 || value > ADC_MAX) return 2;
        FILE *sample = fopen(DEVICE "sample", "w");
        if (!sample) { perror("pilab-alarm/sample"); return 1; }
        int n = fprintf(sample, "%u\n", value);
        if (fclose(sample) != 0 || n < 0) { perror("write sample"); return 1; }
        previous[0] = 0;
    }
}

int main(int argc, char **argv)
{
    if (argc == 2 && strcmp(argv[1], "--test") == 0) return self_test();
    if (argc == 2 && strcmp(argv[1], "--driver") == 0) return driver_stream();
    if (argc == 2 && strcmp(argv[1], "--stream") == 0) {
        // 一行输入一个 ADC 码值，输出码值、毫伏、电平、开灯和关灯阈值。
        bool state = false;
        unsigned value;
        while (scanf("%u", &value) == 1) {
            if (value > ADC_MAX) return 2;
            state = next_led(state, value);
            printf("%u %u %d %u %u\n", value,
                   (value * VREF_MV + ADC_MAX / 2) / ADC_MAX,
                   state, LED_ON, LED_OFF);
            fflush(stdout);
        }
        return feof(stdin) ? 0 : 2;
    }
    if (argc != 1) {
        fprintf(stderr, "Usage: %s [--test|--stream|--driver]\n", argv[0]);
        return 2;
    }

    bool on = false;
    unsigned raw;
    for (size_t i = 0; read_adc(i, &raw); ++i) {
        on = next_led(on, raw);
        show_led(raw, on);
        struct timespec delay = { .tv_nsec = 200000000L };
        while (nanosleep(&delay, &delay) == -1) {
            if (errno == EINTR) continue;
            perror("nanosleep");
            return 1;
        }
    }
    return 0;
}
