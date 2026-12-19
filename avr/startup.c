/* ATmega328P / ATmega2560 at 16 MHz. USART0, Timer1 and the real AVR vector table. */
#include <avr/interrupt.h>
#include <avr/io.h>
#include <util/atomic.h>
#include <stdint.h>

static volatile uint32_t ticks;
static volatile uint8_t head, tail, data[128];

ISR(TIMER1_COMPA_vect)
{
    ticks += 10;
}
#if !defined(USART_RX_vect)
#define USART_RX_vect USART0_RX_vect
#endif
ISR(USART_RX_vect)
{
    uint8_t value = UDR0;
    uint8_t end = (head + 1u) & 127u;
    if (end != tail) {
        data[head] = value;
        head = end;
    }
}
uint32_t millis(void)
{
    uint32_t value;
    ATOMIC_BLOCK(ATOMIC_RESTORESTATE) { value = ticks; }
    return value;
}
int uart_read(void)
{
    if (head == tail) return -1;
    uint8_t value = data[tail];
    tail = (tail + 1u) & 127u;
    return value;
}
void uart_write(char c)
{
    while (!(UCSR0A & _BV(UDRE0))) {}
    UDR0 = c;
}
void app(void);
int main(void)
{
    /* Nominal 115200 baud with double-speed USART. */
    UCSR0A = _BV(U2X0);
    UBRR0 = 16;
    UCSR0C = _BV(UCSZ01) | _BV(UCSZ00);
    UCSR0B = _BV(RXEN0) | _BV(TXEN0) | _BV(RXCIE0);
    TCCR1A = 0;
    OCR1A = 2499;
    TIMSK1 = _BV(OCIE1A);
    TCCR1B = _BV(WGM12) | _BV(CS11) | _BV(CS10);
    sei();
    app();
    return 0;
}
