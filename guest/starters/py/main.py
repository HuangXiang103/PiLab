"""Two-threshold alarm with a reproducible test."""

def alarm(raw, previous=False):
    if not 0 <= raw <= 4095:
        raise ValueError('expected a 12-bit sample')
    return raw > 2200 if previous else raw >= 2600


if __name__ == '__main__':
    state = False
    for sample in (2000, 2600, 2400, 2200):
        state = alarm(sample, state)
        print(sample, int(state))
