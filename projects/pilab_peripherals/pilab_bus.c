// SPDX-License-Identifier: GPL-2.0-only
/*
 * PiLab teaching board. The only bus devices here are children of our own OF
 * node. All state, including serial flash and EEPROM, is temporary kernel RAM.
 */
#include <linux/bcd.h>
#include <linux/i2c.h>
#include <linux/module.h>
#include <linux/of.h>
#include <linux/platform_device.h>
#include <linux/spi/spi.h>
#include <linux/time64.h>
#include <linux/unaligned.h>

struct pilab {
    struct i2c_adapter adap;
    struct spi_controller *ctlr;
    u8 regs[128];
    u8 eeprom[256], display[1024], flash[4096];
    u8 expander;
    bool write_enable;
    u16 cursor;
    unsigned int adc_raw;
};

static ssize_t adc_raw_show(struct device *dev, struct device_attribute *attr, char *buf)
{
    struct pilab *lab = dev_get_drvdata(dev);

    return sysfs_emit(buf, "%u\n", READ_ONCE(lab->adc_raw));
}

static ssize_t adc_raw_store(struct device *dev, struct device_attribute *attr,
                             const char *buf, size_t count)
{
    struct pilab *lab = dev_get_drvdata(dev);
    unsigned int n;

    if (kstrtouint(buf, 10, &n) || n > 4095)
        return -EINVAL;
    WRITE_ONCE(lab->adc_raw, n);
    return count;
}
static DEVICE_ATTR_RW(adc_raw);

static ssize_t pixels_show(struct device *dev, struct device_attribute *attr, char *buf)
{
    struct pilab *lab = dev_get_drvdata(dev);
    unsigned int i, count = 0;

    i2c_lock_bus(&lab->adap, I2C_LOCK_ROOT_ADAPTER);
    for (i = 0; i < sizeof(lab->display); ++i)
        count += hweight8(lab->display[i]);
    i2c_unlock_bus(&lab->adap, I2C_LOCK_ROOT_ADAPTER);
    return sysfs_emit(buf, "%u\n", count);
}
static DEVICE_ATTR_RO(pixels);

static ssize_t buses_show(struct device *dev, struct device_attribute *attr, char *buf)
{
    struct pilab *lab = dev_get_drvdata(dev);

    return sysfs_emit(buf, "%d %d\n", lab->adap.nr, lab->ctlr->bus_num);
}
static DEVICE_ATTR_RO(buses);

static struct attribute *pilab_attrs[] = {
    &dev_attr_adc_raw.attr, &dev_attr_pixels.attr, &dev_attr_buses.attr, NULL
};
ATTRIBUTE_GROUPS(pilab);

/* Minimal demo registers. No claim of full vendor protocol coverage. */
static u8 read_register(struct pilab *lab, u8 addr, u8 reg, unsigned int adc,
                        const struct tm *tm)
{
    u8 data[7] = {0};

    switch (addr) {
    case 0x50:
        return lab->eeprom[reg];
    case 0x69:
        if (reg == 0x75)
            return 0x68;
        put_unaligned_be16(((int)adc - 2048) * 8, data);
        put_unaligned_be16(0, data + 2);
        put_unaligned_be16(16384, data + 4);
        return reg >= 0x3b && reg <= 0x40 ? data[reg - 0x3b] : 0;
    case 0x76:
        if (reg == 0xd0)
            return 0x60;
        /* Teaching format: unsigned Pa followed by centidegrees Celsius. */
        put_unaligned_be32(96000u + adc * 3u, data);
        put_unaligned_be16(2000u + adc / 4u, data + 4);
        return reg >= 0xf7 && reg <= 0xfc ? data[reg - 0xf7] : 0;
    case 0x68:
        data[0] = bin2bcd(tm->tm_sec);
        data[1] = bin2bcd(tm->tm_min);
        data[2] = bin2bcd(tm->tm_hour);
        data[3] = bin2bcd(tm->tm_wday + 1);
        data[4] = bin2bcd(tm->tm_mday);
        data[5] = bin2bcd(tm->tm_mon + 1);
        data[6] = bin2bcd((tm->tm_year + 1900) % 100);
        return reg < 7 ? data[reg] : 0;
    default:
        return 0;
    }
}

static int virtual_xfer(struct i2c_adapter *adap, struct i2c_msg *msgs, int count)
{
    struct pilab *lab = i2c_get_adapdata(adap);
    unsigned int adc = READ_ONCE(lab->adc_raw);
    struct tm tm;
    int i, j;

    time64_to_tm(ktime_get_real_seconds(), 0, &tm);
    for (i = 0; i < count; ++i) {
        struct i2c_msg *m = &msgs[i];
        bool read = m->flags & I2C_M_RD;
        u8 *p;

        if (m->flags & ~(I2C_M_RD | I2C_M_DMA_SAFE | I2C_M_STOP))
            return -EOPNOTSUPP;
        if (m->addr >= ARRAY_SIZE(lab->regs))
            return -ENXIO;
        p = &lab->regs[m->addr];
        switch (m->addr) {
        case 0x20: /* expander latch */
            if (m->len != 1)
                return -EINVAL;
            if (read)
                m->buf[0] = lab->expander;
            else
                lab->expander = m->buf[0];
            break;
        case 0x3c: /* 128 x 64 monochrome display, page-ordered bytes */
            if (read || !m->len)
                return -EOPNOTSUPP;
            if (m->buf[0] == 0x00) {
                lab->cursor = 0;
            } else if (m->buf[0] == 0x40) {
                for (j = 1; j < m->len; ++j) {
                    lab->display[lab->cursor] = m->buf[j];
                    lab->cursor = (lab->cursor + 1) % sizeof(lab->display);
                }
            } else {
                return -EINVAL;
            }
            break;
        case 0x4d: /* twelve-bit conversion */
            if (!read || m->len != 2)
                return -EINVAL;
            put_unaligned_be16(adc, m->buf);
            break;
        case 0x50:
        case 0x68:
        case 0x69:
        case 0x76:
            if (read) {
                for (j = 0; j < m->len; ++j)
                    m->buf[j] = read_register(lab, m->addr, (*p)++, adc, &tm);
            } else if (m->len) {
                if (m->addr != 0x50 && m->len > 1)
                    return -EOPNOTSUPP;
                *p = m->buf[0];
                for (j = 1; j < m->len; ++j)
                    lab->eeprom[(*p)++] = m->buf[j];
            }
            break;
        default:
            return -ENXIO;
        }
    }
    return count;
}

static u32 virtual_caps(struct i2c_adapter *adap)
{
    return I2C_FUNC_I2C | I2C_FUNC_SMBUS_BYTE | I2C_FUNC_SMBUS_BYTE_DATA |
           I2C_FUNC_SMBUS_WORD_DATA | I2C_FUNC_SMBUS_I2C_BLOCK;
}
static const struct i2c_algorithm algo = {
    .xfer = virtual_xfer,
    .functionality = virtual_caps,
};


static int virtual_spi(struct spi_controller *ctlr, struct spi_message *msg)
{
    struct pilab *lab = dev_get_drvdata(ctlr->dev.parent);
    struct spi_transfer *t;
    u8 cs = spi_get_chipselect(msg->spi, 0);
    u8 cmd = 0, channel = 0;
    unsigned int pos = 0, address = 0;
    unsigned int adc = READ_ONCE(lab->adc_raw) >> 2;
    static const u8 id[] = {0xef, 0x40, 0x17};
    const unsigned int mask = sizeof(lab->flash) - 1;

    msg->actual_length = 0;
    list_for_each_entry(t, &msg->transfers, transfer_list) {
        const u8 *tx = t->tx_buf;
        u8 *rx = t->rx_buf;
        unsigned int i;

        for (i = 0; i < t->len; ++i, ++pos) {
            u8 b = tx ? tx[i] : 0, result = 0;

            if (!pos)
                cmd = b;
            if (cs == 0 && cmd == 1) {
                if (pos == 1) {
                    channel = (b >> 4) & 7;
                    result = channel ? 0 : adc >> 8;
                } else if (pos == 2) {
                    result = channel ? 0 : adc & 255;
                }
            } else if (cs == 1) {
                if (cmd == 0x9f && pos && pos <= ARRAY_SIZE(id))
                    result = id[pos - 1];
                if (cmd == 0x06)
                    lab->write_enable = true;
                if (cmd == 0x05 && pos)
                    result = lab->write_enable ? 2 : 0;
                if (cmd == 0x03 || cmd == 0x02) {
                    if (pos && pos < 4)
                        address = (address << 8) | b;
                    if (pos >= 4) {
                        if (cmd == 0x02 && lab->write_enable)
                            lab->flash[address & mask] &= b;
                        else if (cmd == 0x03)
                            result = lab->flash[address & mask];
                        address++;
                    }
                }
            }
            if (rx)
                rx[i] = result;
        }
        msg->actual_length += t->len;
        if (t->cs_change && !list_is_last(&t->transfer_list, &msg->transfers)) {
            if (cs == 1 && cmd == 0x02)
                lab->write_enable = false;
            pos = address = 0;
        }
    }
    if (cs == 1 && cmd == 0x02)
        lab->write_enable = false;
    msg->status = 0;
    spi_finalize_current_message(ctlr);
    return 0;
}

static void drop_node(void *node)
{
    of_node_put(node);
}

static int pilab_probe(struct platform_device *pdev)
{
    struct device *dev = &pdev->dev;
    struct device_node *i2c, *spi;
    struct pilab *lab;
    int ret;

    lab = devm_kzalloc(dev, sizeof(*lab), GFP_KERNEL);
    if (!lab)
        return -ENOMEM;
    platform_set_drvdata(pdev, lab);
    lab->adc_raw = 2048;
    lab->expander = 0xff;
    memset(lab->eeprom, 0xff, sizeof(lab->eeprom));
    memset(lab->flash, 0xff, sizeof(lab->flash));
    i2c = of_get_child_by_name(dev->of_node, "i2c");
    if (!i2c)
        return -ENODEV;
    ret = devm_add_action_or_reset(dev, drop_node, i2c);
    if (ret)
        return ret;
    lab->adap.owner = THIS_MODULE;
    lab->adap.dev.parent = dev;
    lab->adap.dev.of_node = i2c;
    lab->adap.algo = &algo;
    strscpy(lab->adap.name, "PiLab virtual I2C", sizeof(lab->adap.name));
    i2c_set_adapdata(&lab->adap, lab);
    ret = devm_i2c_add_adapter(dev, &lab->adap);
    if (ret)
        return dev_err_probe(dev, ret, "cannot register I2C adapter\n");

    spi = of_get_child_by_name(dev->of_node, "spi");
    if (!spi)
        return -ENODEV;
    ret = devm_add_action_or_reset(dev, drop_node, spi);
    if (ret)
        return ret;
    lab->ctlr = devm_spi_alloc_host(dev, 0);
    if (!lab->ctlr)
        return -ENOMEM;
    lab->ctlr->bus_num = -1;
    lab->ctlr->dev.of_node = spi;
    lab->ctlr->num_chipselect = 2;
    lab->ctlr->max_speed_hz = 2000000;
    lab->ctlr->bits_per_word_mask = SPI_BPW_MASK(8);
    lab->ctlr->mode_bits = SPI_CPOL | SPI_CPHA;
    lab->ctlr->transfer_one_message = virtual_spi;
    ret = devm_spi_register_controller(dev, lab->ctlr);
    if (ret)
        return dev_err_probe(dev, ret, "cannot register SPI controller\n");
    dev_info(dev, "virtual buses: i2c-%d spi%d\n", lab->adap.nr, lab->ctlr->bus_num);
    return 0;
}

static const struct of_device_id pilab_ids[] = {
    { .compatible = "pilab,virtual-io-v1" }, {}
};
MODULE_DEVICE_TABLE(of, pilab_ids);
static struct platform_driver pilab_driver = {
    .driver = {
        .name = "pilab-bus",
        .of_match_table = pilab_ids,
        .dev_groups = pilab_groups,
    },
    .probe = pilab_probe,
};
module_platform_driver(pilab_driver);
MODULE_DESCRIPTION("PiLab memory-backed I2C and SPI teaching buses");
MODULE_LICENSE("GPL");
