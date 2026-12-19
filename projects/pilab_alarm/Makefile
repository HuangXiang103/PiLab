# SPDX-License-Identifier: GPL-2.0-only
ifneq ($(KERNELRELEASE),)
obj-m := pilab_alarm.o
else
KDIR ?= /lib/modules/$(shell uname -r)/build
DTC ?= dtc

.PHONY: all modules check dtbo clean
all: modules

# GNU make forwards ARCH, CROSS_COMPILE and W from the command line.
modules:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" modules

check:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" W=1 modules

dtbo: pilab-alarm.dtbo

pilab-alarm.dtbo: pilab-alarm-overlay.dts
	$(DTC) -@ -I dts -O dtb -o $@ $<

clean:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" clean
	$(RM) pilab-alarm.dtbo
endif
