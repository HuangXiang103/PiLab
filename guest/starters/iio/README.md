# @NAME@

Use `make test` to check scaling, invalid readings and an invalid scale against temporary files. To read the virtual I²C sensor through the guest kernel, leave the following command running in a separate PiLab terminal.

```sh
cd ~/projects/pilab_peripherals
sudo bash test.sh hold
```

Run `make run` in this project. Change the reading from a second terminal and sample again.

```sh
echo 3151 | sudo tee /sys/bus/platform/devices/pilab-io/adc_raw
./read_iio
```

Return to the first terminal and press Enter to unload the test devices.
