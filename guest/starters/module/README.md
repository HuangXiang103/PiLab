# @NAME@

Build the module and overlay with `make test`. The test inspects both
outputs without loading code into the kernel. On the PiLab development
guest only, review your source and run each command in the project folder.

```sh
sudo insmod ./@NAME@.ko
overlay=/sys/kernel/config/device-tree/overlays/@NAME@
sudo mkdir "$overlay"
sudo tee "$overlay/dtbo" < sample.dtbo >/dev/null
cat /sys/bus/platform/drivers/@NAME@/@NODE@/value
sudo rmdir "$overlay"
sudo rmmod @NAME@
```

Expected value is `2048`. Change `pilab,value` in the overlay and rebuild.
The driver accepts an unsigned 12-bit sample.
