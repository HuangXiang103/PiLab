/* STM32 emulator lab target, no semihosting, HAL or physical peripheral access. */
#include <stdint.h>

#define REG(address) (*(volatile uint32_t *)(address))
#if FAMILY == 1 || FAMILY == 5
#define UART 0x40013800u
#else
#define UART 0x40011000u
#endif

#if FAMILY == 5 || FAMILY == 7
#define STATUS REG(UART + 0x1cu)
#define RX REG(UART + 0x24u)
#define TX REG(UART + 0x28u)
#else
#define STATUS REG(UART)
#define RX REG(UART + 4u)
#define TX RX
#endif

extern uint32_t _stack_top, _data_start, _data_end, _data_src, _bss_start, _bss_end;
void Reset_Handler(void);
void app(void);

static volatile uint32_t ticks;
static volatile uint8_t fifo[256], in_pos, out_pos, overflow;
static void trap(void) { for (;;) __asm volatile("wfi"); }
static void systick(void) { ticks++; }
static void usart1(void) {
    if (STATUS & (1u << 5)) {
        uint8_t value = (uint8_t)RX, next = in_pos + 1;
        if (next != out_pos) { fifo[in_pos] = value; in_pos = next; }
        else overflow = 1;
    }
}
__attribute__((used,section(".vectors")))
const uintptr_t vectors[16 + 38] = {
    [0] = (uintptr_t)&_stack_top,
    [1] = (uintptr_t)Reset_Handler,
    [2 ... 14] = (uintptr_t)trap,
    [15] = (uintptr_t)systick,
    [16 + 37] = (uintptr_t)usart1
};

void uart_write(char c) {
    while (!(STATUS & (1u << 7))) {}
    TX = (uint8_t)c;
}
int uart_read(void) {
    if (overflow) { overflow = 0; return -2; }
    if (in_pos == out_pos) return -1;
    uint8_t c = fifo[out_pos]; out_pos++;
    return c;
}
uint32_t millis(void) { return ticks * 10u; }
void Reset_Handler(void) {
    uint32_t *src = &_data_src;
    for (uint32_t *p = &_data_start; p < &_data_end; p++) *p = *src++;
    for (uint32_t *p = &_bss_start; p < &_bss_end; p++) *p = 0;
    REG(0xe000ed08u) = (uintptr_t)vectors;
#if FAMILY == 5 || FAMILY == 7
#if FAMILY == 7
    REG(0x580244f0u) |= (1u << 4);  /* APB2ENR.USART1EN */
#else
    REG(0x40021060u) |= (1u << 14);
#endif
    REG(UART + 12u) = (CPU_HZ + 57600u) / 115200u;
    REG(UART) = 1u | (1u << 2) | (1u << 3) | (1u << 5);
#else
#if FAMILY == 4
    REG(0x40023844u) |= (1u << 4);
#endif
    REG(UART + 8u) = (CPU_HZ + 57600u) / 115200u;
    REG(UART + 12u) = (1u << 13) | (1u << 2) | (1u << 3) | (1u << 5);
#endif
    REG(0xe000e104u) = 1u << (37 - 32); /* NVIC USART1 */
    REG(0xe000e014u) = CPU_HZ / 100u - 1u;
    REG(0xe000e018u) = 0;
    REG(0xe000e010u) = 7;
    app();
    trap();
}
