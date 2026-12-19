/* The virtual connectors send 12-bit samples over USART0, including on
 * boards whose physical ADC has a different resolution. */
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

void uart_write(char c);
int uart_read(void);
uint32_t millis(void);

static uint16_t raw;
static uint8_t step;
static bool led, automatic = true;
static uint32_t deadline;

static void send(const char *s)
{
    while (*s) uart_write(*s++);
}
static void field(int16_t n)
{
    char buf[8];
    send(itoa(n, buf, 10));
}
static void sample(void)
{
    static const uint16_t sequence[] = {1800, 2400, 2600, 3000, 2400, 2200};
    if (automatic) {
        raw = sequence[step];
        step = (step + 1) % 6;
    }
    if (raw >= 2600) led = true;
    if (raw <= 2200) led = false;
    send("PILAB raw="); field(raw);
    send(" mv="); field(((uint32_t)raw * 3300 + 2047) / 4095);
    send(" led="); field(led); send("\n");
}
static bool value(const char *s, int16_t low, int16_t high, int16_t *out)
{
    char *end;
    if (!s || !*s || *s == '+' || (*s == '-' && low == 0)) return false;
    long n = strtol(s, &end, 10);
    if (*end || n < low || n > high) return false;
    *out = (int16_t)n;
    return true;
}
static bool command(char *line)
{
    char *op = strtok(line, " ");
    if (!op) return false;
    char *a = strtok(NULL, " "), *b = strtok(NULL, " "), *c = strtok(NULL, " ");
    if (strtok(NULL, " ")) return false;
    if (!strcmp(op, "hello") && !a) {
        send("READY " BOARD_NAME " USART0\n");
        return true;
    }
    if (!strcmp(op, "auto") && !a) {
        automatic = true; step = 0; deadline = millis();
        return true;
    }
    int16_t x, y;
    bool guard = !strcmp(op, "guard");
    if (guard || !strcmp(op, "drive")) {
        int16_t gain = 100, mm = 0;
        if ((guard && !value(a, 0, 12000, &mm)) || (!guard && c) ||
            !value(guard ? b : a, -200, 200, &x) || !value(guard ? c : b, -200, 200, &y))
            return false;
        if (guard) {
            if (x + y > 0 && mm < 480) gain = mm <= 180 ? 0 : 30 + (mm - 180) * 70 / 300;
            send("GUARD "); field(mm); send(" "); field(gain); send(" ");
        } else send("MOTOR ");
        field(x * gain / 100); send(" "); field(y * gain / 100); send("\n");
        return true;
    }
    if (!strcmp(op, "io")) {
        if (c || !value(a, 0, 3, &x) || !value(b, 0, 4095, &y)) return false;
        uint16_t out = x == 1 ? 500 + y * 2000L / 4095 :
                       x == 2 ? (y * 100L + 2047) / 4095 : x == 3 ? y >= 2048 : y;
        send("IO "); field(x); send(" "); field(y); send(" "); field(out); send("\n");
    } else if (a || !value(op, 0, 4095, &y)) return false;
    raw = y; automatic = false; deadline = millis();
    return true;
}
void app(void)
{
    char line[80];
    bool bad = false;
    uint8_t used = 0;
    send("READY " BOARD_NAME " USART0\n");
    for (;;) {
        int c;
        while ((c = uart_read()) != -1) {
            if (c == '\r') continue;
            if (c == '\n') {
                line[used] = '\0';
                if (bad || (used && !command(line))) send("ERR invalid input\n");
                used = 0; bad = false;
            } else if (c >= 32 && c <= 126 && used < sizeof(line) - 1) line[used++] = c;
            else bad = true;
        }
        uint32_t now = millis();
        if ((int32_t)(now - deadline) >= 0) {
            sample(); deadline = now + 1000;
        }
        /* Keep executing. QEMU AVR does not wake reliably from SLEEP. */
        __asm__ volatile ("nop");
    }
}
