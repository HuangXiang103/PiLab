CC ?= cc
CFLAGS ?= -std=c11 -O2 -g -Wall -Wextra -Werror
.PHONY: all test run clean
all: app

app: main.c
	$(CC) $(CFLAGS) $< -o $@

test: app
	./app 0 | grep -Fx 'raw=0 voltage=0 mV'
	./app 4095 | grep -Fx 'raw=4095 voltage=3300 mV'
	! ./app 4096
	@echo 'PASS input range and scaling'

run: app
	./app 2048

clean:
	$(RM) app
