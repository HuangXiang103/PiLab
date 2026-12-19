// SPDX-License-Identifier: GPL-2.0-only
#include <linux/device.h>
#include <linux/module.h>
#include <linux/of.h>
#include <linux/platform_device.h>
#include <linux/property.h>

struct sample {
    u32 value;
};

static ssize_t value_show(struct device *dev,
                          struct device_attribute *attr, char *buf)
{
    const struct sample *data = dev_get_drvdata(dev);

    return sysfs_emit(buf, "%u\n", data->value);
}
static DEVICE_ATTR_RO(value);

static struct attribute *sample_attrs[] = {
    &dev_attr_value.attr,
    NULL,
};
ATTRIBUTE_GROUPS(sample);

static int sample_probe(struct platform_device *pdev)
{
    struct device *dev = &pdev->dev;
    struct sample *data;
    int ret;

    data = devm_kzalloc(dev, sizeof(*data), GFP_KERNEL);
    if (!data)
        return -ENOMEM;
    ret = device_property_read_u32(dev, "pilab,value", &data->value);
    if (ret)
        return dev_err_probe(dev, ret, "missing pilab,value\n");
    if (data->value > 4095)
        return -ERANGE;
    platform_set_drvdata(pdev, data);
    dev_info(dev, "sample=%u\n", data->value);
    return 0;
}

static const struct of_device_id sample_match[] = {
    { .compatible = "pilab,@NODE@" },
    {}
};
MODULE_DEVICE_TABLE(of, sample_match);

static struct platform_driver sample_driver = {
    .probe = sample_probe,
    .driver = {
        .name = "@NAME@",
        .of_match_table = sample_match,
        .dev_groups = sample_groups,
    },
};
module_platform_driver(sample_driver);

MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("PiLab device tree sample");
