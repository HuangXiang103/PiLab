# SPDX-License-Identifier: GPL-2.0-only
ifneq ($(KERNELRELEASE),)
obj-m := pilab_bus.o pilab_iio.o
else
KDIR ?= /lib/modules/$(shell uname -r)/build
DTC ?= dtc
CFLAGS ?= -O2 -Wall -Wextra -Werror -std=c11
.PHONY: all modules check test clean
all: modules pilab-io.dtbo io_demo

modules:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" W=1 modules

pilab-io.dtbo: pilab-io-overlay.dts
	$(DTC) -@ -I dts -O dtb -o $@ $<

io_demo: io_demo.c
	$(CC) $(CFLAGS) $< -o $@

check: all
	/usr/sbin/modinfo -F name ./pilab_bus.ko | grep -x pilab_bus
	/usr/sbin/modinfo -F name ./pilab_iio.ko | grep -x pilab_iio

test: all
	sudo bash test.sh

clean:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" clean
	$(RM) pilab-io.dtbo io_demo
endif
