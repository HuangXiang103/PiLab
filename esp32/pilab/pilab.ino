// PiLab: UART0 controls a simulated sensor and two signed motor setpoints.
// No real ADC, LED or motor pins are accessed.
#include <Arduino.h>

static const uint16_t waveform[] = {1800, 2400, 2600, 3000, 2400, 2200};
static uint16_t raw;
static bool led;
static bool automatic = true;
static unsigned phase;
static uint32_t nextSample;
static int leftMotor, rightMotor;

static void report() {
  if (raw >= 2600) led = true;
  if (raw <= 2200) led = false;
  unsigned mv = (raw * 3300U + 2047U) / 4095U;
  Serial0.printf("PILAB raw=%u mv=%u led=%u\n", unsigned(raw), mv, unsigned(led));
}

static void command(const char *line) {
  if (strcmp(line, "auto") == 0) {
    automatic = true;
    phase = 0;
    nextSample = millis();
    return;
  }
  char tail;
  int l, r;
  // Normalized experiment adapters. 0 = sample, 1 = servo pulse,
  // 2 = duty cycle, 3 = logic output. Results stay on the virtual UART.
  if (strncmp(line, "io ", 3) == 0 &&
      sscanf(line + 3, "%2d %5d %c", &l, &r, &tail) == 2 &&
      l >= 0 && l <= 3 && r >= 0 && r <= 4095) {
    int value = l == 1 ? 500 + r * 2000 / 4095 : l == 2 ? (r * 100 + 2047) / 4095 : l == 3 ? r >= 2048 : r;
    Serial0.printf("IO %d %d %d\n", l, r, value);
    raw = r;
    automatic = false;
    nextSample = millis();
    return;
  }
  // PiLab virtual chassis. The scene reports forward clearance (mm) and desired
  // wheel speeds (mm/s). Decide in this MCU, so students can change the policy.
  int clearance;
  if (strncmp(line, "guard ", 6) == 0 &&
      sscanf(line + 6, "%5d %5d %5d %c", &clearance, &l, &r, &tail) == 3 &&
      clearance >= 0 && clearance <= 12000 &&
      l >= -200 && l <= 200 && r >= -200 && r <= 200) {
    int gain = 100;
    if (l + r > 0) {
      if (clearance <= 180) gain = 0;
      else if (clearance < 480) gain = 30 + (clearance - 180) * 70 / 300;
    }
    leftMotor = l * gain / 100;
    rightMotor = r * gain / 100;
    Serial0.printf("GUARD %d %d %d %d\n", clearance, gain, leftMotor, rightMotor);
    return;
  }
  if (strncmp(line, "drive ", 6) == 0 &&
      sscanf(line + 6, "%5d %5d %c", &l, &r, &tail) == 2 &&
      l >= -200 && l <= 200 && r >= -200 && r <= 200) {
    leftMotor = l;
    rightMotor = r;
    Serial0.printf("MOTOR %d %d\n", leftMotor, rightMotor);
    return;
  }
  if (*line && strlen(line) <= 4 && line[strspn(line, "0123456789")] == '\0') {
    unsigned value = atoi(line);
    if (value <= 4095) {
      raw = value;
      automatic = false;
      nextSample = millis();
      return;
    }
  }
  Serial0.println("ERR expected 0..4095, auto, drive L R, guard MM L R or io TYPE RAW");
}

void setup() {
  Serial0.begin(115200);
  Serial0.printf("READY %s UART0\n", ESP.getChipModel());
  nextSample = millis();
}

void loop() {
  static char line[48];
  static size_t used;
  static bool overflow;
  while (Serial0.available()) {
    int ch = Serial0.read();
    if (ch == '\r') continue;
    if (ch == '\n') {
      line[used] = '\0';
      if (overflow) Serial0.println("ERR line too long");
      else if (used) command(line);
      used = 0;
      overflow = false;
    } else if (used < sizeof(line) - 1 && ch >= 32 && ch <= 126) {
      line[used++] = char(ch);
    } else {
      overflow = true;
    }
  }
  uint32_t now = millis();
  if (int32_t(now - nextSample) >= 0) {
    if (automatic) {
      raw = waveform[phase];
      phase = (phase + 1) % (sizeof(waveform) / sizeof(waveform[0]));
    }
    report();
    nextSample = now + 1000;
  }
  delay(10);
}
