CC ?= cc
CFLAGS ?= -std=c11 -Wall -Wextra -Werror -Og -g
.PHONY: all run test clean
all: can
can: can.c
	$(CC) $(CFLAGS) $< -o $@
test run: all
	bash loopback.sh
clean:
	$(RM) can
