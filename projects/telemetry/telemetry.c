#define _GNU_SOURCE
#include <errno.h>
#include <inttypes.h>
#include <limits.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/signalfd.h>
#include <sys/timerfd.h>
#include <time.h>
#include <unistd.h>

static const char header[] = "unix_ms,uptime_s,load_1m,temp_c,expirations\n";

static int usage(const char *name, int status)
{
    fprintf(status ? stderr : stdout,
            "Usage: %s [--output FILE] [--interval-ms 1..3600000] [--count N]\n"
            "Defaults: telemetry.csv, 1000 ms, run until SIGINT or SIGTERM.\n", name);
    return status;
}

static unsigned number(const char *s, unsigned max)
{
    if (!*s || s[strspn(s, "0123456789")]) return 0;
    errno = 0;
    unsigned long n = strtoul(s, NULL, 10);
    return errno || n > max ? 0 : (unsigned)n;
}

// 写入已有文件时先校验表头，避免把记录追加到其他格式的文件中。
static int prepare_csv(FILE *out)
{
    if (flock(fileno(out), LOCK_EX | LOCK_NB) < 0) return -1;
    char line[sizeof header + 1];
    if (fgets(line, sizeof line, out)) {
        if (strcmp(line, header) != 0) { errno = EINVAL; return -1; }
        return fseek(out, 0, SEEK_END);
    }
    if (ferror(out) || fputs(header, out) == EOF) return -1;
    return fflush(out);
}

static int first_number(const char *path, double *value)
{
    FILE *in = fopen(path, "r");
    if (!in) return -1;
    int ok = fscanf(in, "%lf", value);
    fclose(in);
    if (ok != 1) { errno = EIO; return -1; }
    return 0;
}

static int sample(FILE *out, uint64_t ticks)
{
    double uptime, load, milli_c;
    struct timespec now;
    if (clock_gettime(CLOCK_REALTIME, &now) < 0 ||
        first_number("/proc/uptime", &uptime) < 0 ||
        first_number("/proc/loadavg", &load) < 0) return -1;

    // 部分虚拟机没有温度节点。空字段与实际测得 0 摄氏度的含义不同。
    char temp[24] = "";
    if (first_number("/sys/class/thermal/thermal_zone0/temp", &milli_c) == 0)
        snprintf(temp, sizeof temp, "%.3f", milli_c / 1000.0);

    int64_t ms = (int64_t)now.tv_sec * 1000 + now.tv_nsec / 1000000;
    if (fprintf(out, "%" PRId64 ",%.2f,%.2f,%s,%" PRIu64 "\n",
                ms, uptime, load, temp, ticks) < 0) return -1;
    return fflush(out);
}

static int run(FILE *out, int timer, int stop, unsigned interval, unsigned count)
{
    struct timespec period = { interval / 1000, (interval % 1000) * 1000000L };
    struct itimerspec spec = { .it_value = period, .it_interval = period };
    if (timerfd_settime(timer, 0, &spec, NULL) < 0) return -1;
    struct pollfd fds[] = {
        { .fd = timer, .events = POLLIN },
        { .fd = stop, .events = POLLIN }
    };
    for (unsigned n = 0; count == 0 || n < count; ) {
        if (poll(fds, 2, -1) < 0) {
            if (errno == EINTR) continue;
            return -1;
        }
        if (fds[1].revents & POLLIN) {
            struct signalfd_siginfo info;
            if (read(stop, &info, sizeof info) != sizeof info) return -1;
            break;
        }
        if (!(fds[0].revents & POLLIN)) { errno = EIO; return -1; }
        // 若进程被延迟调度，记录错过的周期数，只采一次当前值。
        uint64_t ticks;
        if (read(timer, &ticks, sizeof ticks) != sizeof ticks ||
            sample(out, ticks) < 0) return -1;
        ++n;
    }
    return 0;
}

int main(int argc, char **argv)
{
    unsigned count = 0, interval = 1000;
    const char *path = "telemetry.csv";
    for (int i = 1; i < argc; ++i) {
        const char *opt = argv[i];
        if (!strcmp(opt, "--help")) return usage(argv[0], 0);
        if (++i == argc) return usage(argv[0], 2);
        if (!strcmp(opt, "--output")) path = argv[i];
        else if (!strcmp(opt, "--count")) count = number(argv[i], UINT_MAX);
        else if (!strcmp(opt, "--interval-ms")) interval = number(argv[i], 3600000);
        else return usage(argv[0], 2);
        if (!*path || !interval || (!strcmp(opt, "--count") && !count)) return usage(argv[0], 2);
    }

    // 先阻塞这两个信号，再通过 signalfd 和定时器一起等待，避免检查与睡眠之间漏掉信号。
    sigset_t mask;
    sigemptyset(&mask);
    sigaddset(&mask, SIGINT);
    sigaddset(&mask, SIGTERM);
    if (sigprocmask(SIG_BLOCK, &mask, NULL) < 0) { perror("sigprocmask"); return 1; }
    int stop = signalfd(-1, &mask, SFD_CLOEXEC);
    if (stop < 0) { perror("signalfd"); return 1; }
    int timer = timerfd_create(CLOCK_MONOTONIC, TFD_CLOEXEC);
    if (timer < 0) { perror("timerfd_create"); close(stop); return 1; }

    int status = 1;
    FILE *out = fopen(path, "a+");
    if (!out || prepare_csv(out) < 0) perror(path);
    else if (run(out, timer, stop, interval, count) < 0) perror("telemetry");
    else status = 0;
    if (out && fclose(out) != 0) { perror(path); status = 1; }
    close(timer);
    close(stop);
    return status;
}
