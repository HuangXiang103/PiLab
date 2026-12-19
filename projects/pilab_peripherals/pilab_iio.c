// SPDX-License-Identifier: GPL-2.0-only
/* OF-matched I2C client with real Industrial I/O channels. */
#include <linux/i2c.h>
#include <linux/iio/iio.h>
#include <linux/module.h>
#include <linux/of.h>
#include <linux/unaligned.h>

struct sensor {
    const char *name;
    const struct iio_chan_spec *channels;
    int count;
    u8 id_register, identity;
};
struct state {
    struct i2c_client *client;
};

static int read_sample(struct iio_dev *indio, const struct iio_chan_spec *chan,
                       int *val, int *val2, long mask)
{
    struct state *data = iio_priv(indio);
    struct i2c_client *client = data->client;
    u8 buf[4];
    int n = chan->type == IIO_PRESSURE ? 4 : 2;
    int ret;

    if (mask == IIO_CHAN_INFO_SCALE) {
        switch (chan->type) {
        case IIO_VOLTAGE: /* mV */
            *val = 3300; *val2 = 4095;
            return IIO_VAL_FRACTIONAL;
        case IIO_ACCEL: /* m/s^2 */
            *val = 0; *val2 = 598550;
            return IIO_VAL_INT_PLUS_NANO;
        case IIO_PRESSURE: /* kPa */
            *val = 0; *val2 = 1000;
            return IIO_VAL_INT_PLUS_MICRO;
        case IIO_TEMP: /* milli-degrees */
            *val = 10;
            return IIO_VAL_INT;
        default:
            return -EINVAL;
        }
    }
    if (mask != IIO_CHAN_INFO_RAW)
        return -EINVAL;
    if (chan->type == IIO_VOLTAGE)
        ret = i2c_master_recv(client, buf, n);
    else
        ret = i2c_smbus_read_i2c_block_data(client, chan->address, n, buf);
    if (ret < 0)
        return ret;
    if (ret != n)
        return -EIO;
    if (chan->type == IIO_VOLTAGE)
        *val = get_unaligned_be16(buf) & 4095;
    else if (chan->type == IIO_PRESSURE)
        *val = get_unaligned_be32(buf);
    else
        *val = (s16)get_unaligned_be16(buf);
    return IIO_VAL_INT;
}
static const struct iio_info info = { .read_raw = read_sample };

#define SAMPLE_INFO (BIT(IIO_CHAN_INFO_RAW) | BIT(IIO_CHAN_INFO_SCALE))
#define AXIS(a, r) { .type = IIO_ACCEL, .modified = 1, .channel2 = IIO_MOD_ ## a, \
                     .address = (r), .info_mask_separate = SAMPLE_INFO }
static const struct iio_chan_spec imu_chans[] = {
    AXIS(X, 0x3b), AXIS(Y, 0x3d), AXIS(Z, 0x3f)
};
static const struct iio_chan_spec adc_chans[] = {
    { .type = IIO_VOLTAGE, .indexed = 1, .channel = 0, .info_mask_separate = SAMPLE_INFO }
};
static const struct iio_chan_spec climate_chans[] = {
    { .type = IIO_PRESSURE, .address = 0xf7, .info_mask_separate = SAMPLE_INFO },
    { .type = IIO_TEMP, .address = 0xfb, .info_mask_separate = SAMPLE_INFO }
};
static const struct sensor imu = {"pilab_imu", imu_chans, ARRAY_SIZE(imu_chans), 0x75, 0x68};
static const struct sensor adc = {"pilab_adc", adc_chans, ARRAY_SIZE(adc_chans), 0, 0};
static const struct sensor climate = {"pilab_climate", climate_chans, ARRAY_SIZE(climate_chans), 0xd0, 0x60};

static int sensor_probe(struct i2c_client *client)
{
    const struct sensor *spec = i2c_get_match_data(client);
    struct iio_dev *indio;
    struct state *data;
    int id;

    if (!spec)
        return -ENODEV;
    if (spec->identity) {
        id = i2c_smbus_read_byte_data(client, spec->id_register);
        if (id < 0)
            return dev_err_probe(&client->dev, id, "read identity\n");
        if (id != spec->identity)
            return -ENODEV;
    }
    indio = devm_iio_device_alloc(&client->dev, sizeof(*data));
    if (!indio)
        return -ENOMEM;
    data = iio_priv(indio);
    data->client = client;
    indio->name = spec->name;
    indio->info = &info;
    indio->modes = INDIO_DIRECT_MODE;
    indio->channels = spec->channels;
    indio->num_channels = spec->count;
    return devm_iio_device_register(&client->dev, indio);
}

static const struct of_device_id ids[] = {
    { .compatible = "pilab,imu-demo", .data = &imu },
    { .compatible = "pilab,adc12", .data = &adc },
    { .compatible = "pilab,climate", .data = &climate },
    {}
};
MODULE_DEVICE_TABLE(of, ids);
static struct i2c_driver sensor_driver = {
    .driver = { .name = "pilab-iio", .of_match_table = ids },
    .probe = sensor_probe,
};
module_i2c_driver(sensor_driver);
MODULE_DESCRIPTION("PiLab I2C to IIO sample drivers");
MODULE_LICENSE("GPL");
