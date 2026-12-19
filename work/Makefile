CC = gcc
CFLAGS ?= -std=c11 -O2 -g -Wall -Wextra -Wpedantic

.PHONY: all run test clean
all: build/sensor

build/sensor: sensor.c | build
	$(CC) $(CPPFLAGS) $(CFLAGS) $< -o $@ $(LDFLAGS) $(LDLIBS)

build:
	mkdir -p build

run: build/sensor
	./build/sensor

test: build/sensor
	./build/sensor --test

clean:
	rm -f build/sensor
