CC ?= cc
CFLAGS ?= -std=c11 -Wall -Wextra -Werror -Og -g
.PHONY: all test run clean
all: read_iio
read_iio: read_iio.c
	$(CC) $(CFLAGS) $< -o $@

test: all
	@set -eu; d=$$(mktemp -d); \
	trap 'rm -f "$$d/in_voltage0_raw" "$$d/in_voltage0_scale"; rmdir "$$d"' EXIT; \
	echo 2048 >"$$d/in_voltage0_raw"; echo 0.805860805 >"$$d/in_voltage0_scale"; \
	./read_iio "$$d" | grep -Fx 'raw=2048 voltage=1650.403 mV'; \
	echo 4096 >"$$d/in_voltage0_raw"; if ./read_iio "$$d"; then exit 1; fi; \
	echo 500 >"$$d/in_voltage0_raw"; echo nan >"$$d/in_voltage0_scale"; \
	if ./read_iio "$$d"; then exit 1; fi; echo 'PASS IIO conversion'

run: all
	./read_iio
clean:
	$(RM) read_iio
