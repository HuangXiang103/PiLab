/* RP2040JS starts this test image directly in XIP flash at 125 MHz.
 * This skips the boot ROM and second-stage flash initialization. */
#include <stdint.h>

#define REG(a) (*(volatile uint32_t *)(a))
#define UART(offset) REG(0x40034000u + (offset))
#define TIMER(offset) REG(0x40054000u + (offset))

extern uint32_t _stack_top, _data_src, _data_start, _data_end, _bss_start, _bss_end;
static volatile uint32_t ticks;
static volatile uint8_t ring[128], head, tail;
void app(void);

uint32_t millis(void) { return ticks; }
void uart_write(char value)
{
    while (UART(0x18) & (1u << 5)) {}
    UART(0) = (uint8_t)value;
}
int uart_read(void)
{
    if (head == tail) return -1;
    int value = ring[tail];
    tail = (tail + 1) & 127;
    return value;
}
static void uart_rx(void)
{
    while (!(UART(0x18) & (1u << 4))) {
        uint8_t c = UART(0);
        uint8_t end = (head + 1) & 127;
        if (end != tail) {
            ring[head] = c;
            head = end;
        }
    }
    UART(0x44) = 1u << 4;
}
static void timer_irq(void)
{
    TIMER(0x34) = 1;
    TIMER(0x10) = TIMER(0x28) + 10000u;
    ticks += 10;
}
void Reset_Handler(void)
{
    uint32_t *src = &_data_src;
    for (uint32_t *p = &_data_start; p < &_data_end; ++p) *p = *src++;
    for (uint32_t *p = &_bss_start; p < &_bss_end; ++p) *p = 0;
    REG(0xe000ed08u) = 0x10000000u;
    UART(0x30) = 0;
    UART(0x24) = 67;
    UART(0x28) = 52;
    UART(0x2c) = (3u << 5) | (1u << 4);
    UART(0x38) = 1u << 4;
    UART(0x30) = 0x301u;
    TIMER(0x38) = 1;
    TIMER(0x10) = TIMER(0x28) + 10000u;
    REG(0xe000e100u) = (1u << 20) | 1u;
    __asm volatile("cpsie i");
    app();
    for (;;) __asm volatile("wfi");
}
__attribute__((section(".vectors"), used))
const uintptr_t vectors[48] = {
    [0] = (uintptr_t)&_stack_top,
    [1] = (uintptr_t)Reset_Handler,
    [16] = (uintptr_t)timer_irq,
    [16+20] = (uintptr_t)uart_rx
};
