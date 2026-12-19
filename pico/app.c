/* Raspberry Pi Pico, simulated UART0. Edit this firmware independently
 * of the STM32 examples. The onboard GP25 LED is only on the original Pico. */
#include <stdint.h>
#include <stdbool.h>

void uart_write(char c);
int uart_read(void);
uint32_t millis(void);

static unsigned raw, phase;
static const unsigned values[] = {1800,2400,2600,3000,2400,2200};
static bool led, automatic = true;
static uint32_t next_sample;

static void send(const char *s) {
    while (*s) uart_write(*s++);
}
static void number(int n) {
    if (n < 0) { uart_write('-'); n = -n; }
    if (n >= 10) number(n / 10);
    uart_write((char)('0' + (n % 10)));
}
static void report(void) {
    if (raw >= 2600) led = true;
    if (raw <= 2200) led = false;
#if !PICO_W
    *(volatile uint32_t *)0xd0000014u = led ? (1u << 25) : 0;
    *(volatile uint32_t *)0xd0000018u = led ? 0 : (1u << 25);
#endif
    send("PILAB raw="); number(raw);
    send(" mv="); number((raw * 3300u + 2047u) / 4095u);
    send(" led="); number(led); send("\n");
}
static bool prefix(const char **line, const char *word) {
    const char *p = *line;
    while (*word) if (*p++ != *word++) return false;
    *line = p;
    return true;
}
static bool integer(const char **line, int *value, int lo, int hi) {
    const char *p = *line;
    int n = 0, digits = 0, sign = 1;
    if (*p == '-' && lo < 0) { sign = -1; p++; }
    while (*p >= '0' && *p <= '9') {
        if (++digits > 5) return false;
        n = n * 10 + *p++ - '0';
    }
    n *= sign;
    if (digits == 0 || n < lo || n > hi) return false;
    *value = n; *line = p;
    return true;
}
static bool command(const char *p) {
    if (prefix(&p,"hello") && !*p) {
        send("READY " BOARD_NAME " UART0\n"); return true;
    }
    if (prefix(&p,"auto") && !*p) {
        automatic = true; phase = 0; next_sample = millis(); return true;
    }
    int a, b, mm = 0, gain = 100;
    bool guard = prefix(&p,"guard ");
    if (guard || prefix(&p,"drive ")) {
        if (guard && (!integer(&p,&mm,0,12000) || !prefix(&p," "))) return false;
        if (!integer(&p,&a,-200,200) || !prefix(&p," ") || !integer(&p,&b,-200,200) || *p) return false;
        if (guard) {
            if (a + b > 0 && mm < 480) gain = mm <= 180 ? 0 : 30 + (mm - 180) * 70 / 300;
            send("GUARD "); number(mm); send(" "); number(gain); send(" ");
        } else send("MOTOR ");
        number(a * gain / 100); send(" "); number(b * gain / 100); send("\n");
        return true;
    }
    if (prefix(&p,"io ")) {
        if (!integer(&p,&a,0,3) || !prefix(&p," ") || !integer(&p,&b,0,4095) || *p) return false;
        int value = a == 1 ? 500 + b * 2000 / 4095 : a == 2 ? (b * 100 + 2047) / 4095 : a == 3 ? b >= 2048 : b;
        send("IO "); number(a); send(" "); number(b); send(" "); number(value); send("\n");
        raw = b;
    } else {
        if (!integer(&p,&a,0,4095) || *p) return false;
        raw = a;
    }
    automatic = false; next_sample = millis(); return true;
}
void app(void) {
    char line[80];
    unsigned used = 0;
    bool bad = false;
#if !PICO_W
    *(volatile uint32_t *)0x400140ccu = 5; /* IO_BANK0 GP25_CTRL, SIO */
    *(volatile uint32_t *)0xd0000024u = 1u << 25;
#endif
    send("READY " BOARD_NAME " UART0\n");
    for (;;) {
        int c;
        while ((c = uart_read()) != -1) {
            if (c == '\r') continue;
            if (c == '\n') {
                line[used] = 0;
                if (bad) send("ERR invalid or overlong line\n");
                else if (used && !command(line)) send("ERR expected 0..4095, auto, drive, guard or io\n");
                used = 0; bad = false;
            } else if (c >= 32 && c <= 126 && used < sizeof(line)-1) line[used++] = (char)c;
            else bad = true;
        }
        uint32_t now = millis();
        if ((int32_t)(now - next_sample) >= 0) {
            if (automatic) { raw = values[phase]; phase = (phase + 1) % 6; }
            report(); next_sample = now + 1000;
        }
        __asm volatile("wfi");
    }
}
