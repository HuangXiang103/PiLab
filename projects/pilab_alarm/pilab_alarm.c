// SPDX-License-Identifier: GPL-2.0-only
/* Device Tree platform driver for a simulated 12-bit ADC and alarm LED. */
#include <linux/device.h>
#include <linux/errno.h>
#include <linux/kstrtox.h>
#include <linux/math.h>
#include <linux/module.h>
#include <linux/mutex.h>
#include <linux/of.h>
#include <linux/platform_device.h>
#include <linux/property.h>
#include <linux/slab.h>
#include <linux/string.h>
#include <linux/sysfs.h>

#define PILAB_COMPATIBLE "pilab,alarm-v1"
#define PILAB_ADC_MAX 4095U
#define PILAB_VREF_MV 3300U

struct pilab_alarm {
	struct mutex lock;
	u32 high;
	u32 low;
	unsigned int raw;
	bool led;
};

static ssize_t sample_show(struct device *dev, struct device_attribute *attr,
			   char *buf)
{
	struct pilab_alarm *alarm = dev_get_drvdata(dev);
	unsigned int raw;

	mutex_lock(&alarm->lock);
	raw = alarm->raw;
	mutex_unlock(&alarm->lock);

	return sysfs_emit(buf, "%u\n", raw);
}

static ssize_t sample_store(struct device *dev, struct device_attribute *attr,
			    const char *buf, size_t count)
{
	struct pilab_alarm *alarm = dev_get_drvdata(dev);
	unsigned int raw;
	int ret;

	if (memchr(buf, '\0', count))
		return -EINVAL;

	ret = kstrtouint(buf, 10, &raw);
	if (ret)
		return ret;
	if (raw > PILAB_ADC_MAX)
		return -ERANGE;

	/* Publish the reading and its hysteresis decision as one update. */
	mutex_lock(&alarm->lock);
	alarm->raw = raw;
	if (raw >= alarm->high)
		alarm->led = true;
	else if (raw <= alarm->low)
		alarm->led = false;
	mutex_unlock(&alarm->lock);

	return count;
}
static DEVICE_ATTR_RW(sample);

static ssize_t state_show(struct device *dev, struct device_attribute *attr,
			  char *buf)
{
	struct pilab_alarm *alarm = dev_get_drvdata(dev);
	unsigned int raw, mv, led;

	mutex_lock(&alarm->lock);
	raw = alarm->raw;
	led = alarm->led;
	mutex_unlock(&alarm->lock);

	/* Thresholds are immutable after probe. */
	mv = DIV_ROUND_CLOSEST(raw * PILAB_VREF_MV, PILAB_ADC_MAX);
	return sysfs_emit(buf, "%u %u %u %u %u\n",
			  raw, mv, led, alarm->high, alarm->low);
}
static DEVICE_ATTR_RO(state);

static struct attribute *pilab_alarm_attrs[] = {
	&dev_attr_sample.attr,
	&dev_attr_state.attr,
	NULL
};

static const struct attribute_group pilab_alarm_group = {
	.attrs = pilab_alarm_attrs,
};

static int pilab_read_threshold(struct device *dev, const char *name, u32 *value)
{
	int ret;

	ret = device_property_count_u32(dev, name);
	if (ret != 1)
		return dev_err_probe(dev, ret < 0 ? ret : -EINVAL,
				     "%s must contain exactly one u32\n", name);

	ret = device_property_read_u32(dev, name, value);
	if (ret)
		return dev_err_probe(dev, ret, "cannot read %s\n", name);
	if (*value > PILAB_ADC_MAX)
		return dev_err_probe(dev, -ERANGE, "%s exceeds 12 bits\n", name);

	return 0;
}

static int pilab_alarm_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct pilab_alarm *alarm;
	int ret;

	if (!of_device_is_compatible(dev->of_node, PILAB_COMPATIBLE))
		return -ENODEV;

	alarm = devm_kzalloc(dev, sizeof(*alarm), GFP_KERNEL);
	if (!alarm)
		return -ENOMEM;

	ret = pilab_read_threshold(dev, "threshold-high", &alarm->high);
	if (ret)
		return ret;
	ret = pilab_read_threshold(dev, "threshold-low", &alarm->low);
	if (ret)
		return ret;
	if (alarm->low >= alarm->high)
		return dev_err_probe(dev, -EINVAL,
				     "threshold-low must be below threshold-high\n");

	ret = devm_mutex_init(dev, &alarm->lock);
	if (ret)
		return ret;
	platform_set_drvdata(pdev, alarm);

	/* Registered last, so sysfs access ends before devres frees the state. */
	ret = devm_device_add_group(dev, &pilab_alarm_group);
	if (ret)
		return dev_err_probe(dev, ret, "cannot register sysfs attributes\n");

	dev_info(dev, "simulated ADC ready (high=%u low=%u)\n",
		 alarm->high, alarm->low);
	return 0;
}

static const struct of_device_id pilab_alarm_of_match[] = {
	{ .compatible = PILAB_COMPATIBLE },
	{ }
};
MODULE_DEVICE_TABLE(of, pilab_alarm_of_match);

static struct platform_driver pilab_alarm_driver = {
	.probe = pilab_alarm_probe,
	.driver = {
		.name = "pilab-alarm",
		.of_match_table = pilab_alarm_of_match,
	},
};
module_platform_driver(pilab_alarm_driver);

MODULE_AUTHOR("PiLab");
MODULE_DESCRIPTION("Device Tree simulated ADC and hysteresis alarm LED");
MODULE_LICENSE("GPL");
