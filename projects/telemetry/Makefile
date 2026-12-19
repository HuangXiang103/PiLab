CC = gcc
CFLAGS ?= -std=c11 -Og -g -Wall -Wextra -Wpedantic

.PHONY: all test run clean
all: build/telemetry

build/telemetry: telemetry.c | build
	$(CC) $(CPPFLAGS) $(CFLAGS) $< -o $@ $(LDFLAGS) $(LDLIBS)

build:
	mkdir -p build

test: build/telemetry
	sh test.sh

run: build/telemetry
	./build/telemetry --interval-ms 500 --count 5 --output telemetry.csv
	tail -n 5 telemetry.csv

clean:
	rm -f build/telemetry
