# SPDX-License-Identifier: GPL-2.0-only
ifneq ($(KERNELRELEASE),)
obj-m := @NAME@.o
else
KDIR ?= /lib/modules/$(shell uname -r)/build
.PHONY: all module test check dtbo clean
all: module sample.dtbo

module:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" W=1 modules

sample.dtbo: sample-overlay.dts
	dtc -@ -I dts -O dtb -o $@ $<

dtbo: sample.dtbo

check: test

test: all
	/usr/sbin/modinfo -F name ./@NAME@.ko | grep -Fx @NAME@
	dtc -I dtb -O dts sample.dtbo | grep -F 'pilab,@NODE@'
	@echo 'PASS kernel module and device tree overlay'

clean:
	$(MAKE) -C "$(KDIR)" M="$(CURDIR)" clean
	$(RM) sample.dtbo
endif
