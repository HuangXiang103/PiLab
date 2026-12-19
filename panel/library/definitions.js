// Dimensions are editable design envelopes. Pin names describe the PiLab
// experiment adapters, not the physical pin order of a particular supplier.
export const sections=['全部','结构','动力','传感','主控','执行','环境','姿态','供电','驱动','通信','显示','输入','无源','分立','芯片','连接','工业'];
export const sectionTitles=['全部器件','结构与紧固','动力与传动','测距与视觉','主控与计算','执行机构','环境与检测','姿态与定位','电源与电池','驱动与开关','通信与存储','显示与声光','输入与操作','电阻电容电感','二极管与三极管','逻辑与转换','连接与原型','工业模块'];
export const interfaces={
 layout:['结构',''],ctrl:['主控',''],wheel:['车轮',''],motor:['电机','M+ M-'],servo:['PWM','GND VCC PWM'],
 step:['步进','A+ A- B+ B-'],gear:['传动',''],camera:['相机',''],scan:['激光',''],
 dc:['直流','+ -'],analog:['模拟量','VCC OUT GND'],digital:['开关量','VCC OUT GND'],
 aoDo:['模拟 / 数字','VCC OUT GND DO'],trig:['脉冲测距','VCC TRIG ECHO GND'],
 one:['单线','VCC DATA GND'],i2c:['I²C','VCC GND SDA SCL'],i2cInt:['I²C','VCC GND SDA SCL INT'],
 spi:['SPI','VCC GND SCK MOSI MISO CS'],serial:['UART','VCC GND TX RX'],pwm:['PWM','VCC GND PWM'],
 can:['CAN','VCC GND TX RX CANH CANL'],rs485:['RS-485','VCC GND DI RO DE A B'],
 led:['LED','K A'],rgb:['RGB','R K G B'],pixel:['单线','VCC DIN GND DOUT'],
 button:['触点','COM NO'],spdt:['转换触点','NC COM NO'],knob:['分压','VCC OUT GND'],
 res:['电阻','R1 R2'],cap:['电容','C1 C2'],ecap:['有极性电容','+ -'],coil:['电感','L1 L2'],
 diode:['二极管','A K'],bjt:['三极管','E B C'],mos:['MOSFET','G D S'],fet:['MOS 开关','VCC GND IN OUT'],
 power:['DC/DC','IN+ IN- OUT+ OUT-'],reg:['稳压','IN GND OUT'],charge:['充电','IN+ IN- B+ B- OUT+ OUT-'],
 relay:['继电器','VCC GND IN COM NO NC'],out:['数字输出','VCC GND IN'],drive:['双 H 桥','VM GND IN1 IN2 IN3 IN4 A+ A- B+ B-'],
 stepdrv:['脉冲方向','VM GND STEP DIR EN A+ A- B+ B-'],encoder:['正交编码','VCC GND A B SW'],
 logic:['逻辑','VCC GND A B Y'],port:['接插件','1 2'],ic:['集成电路','VCC GND IN OUT'],
 protect:['保护','IN OUT'],wire:['信号线','A B'],sensor:['干接点','1 2'],
 panel:['仪表',''],diff:['差分','VCC GND IN+ IN- OUT'],resSense:['阻值输入','R1 R2'],
 sound:['蜂鸣器','- +'],i2cout:['I²C','VCC GND SDA SCL'],display:['显示','VCC GND SCL SDA'],
 analogOut:['模拟输出','VCC GND SDA SCL OUT'], keypad:['矩阵','R1 R2 R3 R4 C1 C2 C3 C4']
};
export const devices=Object.create(null);
function section(cat,rows){
  for(const line of rows.trim().split('\n')){
    if(!line.trim())continue;
    const [kind,name,form,xy,port,extra='',words='',pinsOverride='']=line.trim().split('|');
    if(devices[kind]||!interfaces[port]||!xy)throw Error('Invalid module '+kind);
    const [w,d]=xy.split('x').map(Number),[bus,labels]=interfaces[port];
    const pins=(pinsOverride||labels).split(' ').filter(Boolean);
    devices[kind]={kind,name,cat,form,w,d,port,bus,pins,extra,
      words:[kind,sectionTitles[cat],name,bus,words,...pins].join(' ')};
  }
}
// key | display | enclosure | footprint | lab port | parameters | search aliases | optional header
section(1,`
profile2040|2040 铝型材|profile|40x200|layout|20|欧标 T 槽
plateL|L 型角码|angle|36x36|layout|36|连接件 90
gusset|三角加固板|gusset|58x54|layout||角撑
plateAcrylic|亚克力安装板|plate|165x98|layout|3|透明面板
carbon|碳纤维底盘|carbon|210x140|layout|3|无人机
roundbase|圆形底盘|roundplate|168x168|layout|4|小车
railMGN12|MGN12 导轨|linear|27x200|layout||直线滑轨 导轨滑块
lead8|T8 丝杆|lead|22x205|layout||螺杆 丝杠 螺母
shaft8|8 mm 光轴|shaft|8x200|layout||导杆
bearing608|608ZZ 轴承|bearing|22x22|layout|7|深沟球
bearingKP|KP08 带座轴承|pillow|55x15|layout||轴承座
coupler|弹性联轴器|coupler|20x20|layout|25|5转8
cornerMotor|电机支架|motorbracket|36x40|layout||直角固定 37GB
m3screw|M3 内六角螺钉|screw|5.6x5.6|layout|12|螺丝
m3nut|M3 六角螺母|nut|6.4x6.4|layout|2.4|紧固
m3washer|M3 平垫圈|washer|7x7|layout|0.6|垫片
damper|橡胶减震柱|damper|16x16|layout|14|缓冲脚
din35|DIN 35 导轨|din|35x180|layout||工控 电气柜
servoHorn|舵机摇臂|horn|36x8|layout||摆臂
hinge|微型铰链|hinge|38x30|layout||合页
balljoint|球头拉杆|linkage|12x90|layout||转向
`);
section(2,`
tt65|TT 小车轮|tyre|26x65|wheel|65|黄轮 橡胶 65mm
n20wheel|N20 微型轮|tyre|12x34|wheel|34|小轮
raceWheel|公路胎 85|tyre|27x85|wheel|85|高速车轮
truckWheel|攀爬轮 110|tyre|43x110|wheel|110|越野轮
aluwheel|铝合金轮 58|tyre|16x58|wheel|58|编码器轮
swedish|全向轮 60|omniwheel|24x60|wheel|60|瑞典轮 全向
ttmotor|TT 减速电机|ttmotor|22x70|motor||小黄电机 马达
n20|N20 减速电机|gearmotor|12x36|motor|10|微型齿轮
jga25|JGA25-370|gearmotor|25x67|motor|25|金属减速电机
gb37|37GB 编码电机|gearmotor|37x85|motor|37|霍尔 编码器
dc130|130 直流电机|dc|16x33|motor|16|高速马达
dc775|775 直流电机|dc|42x83|motor|42|大扭矩
bldc2212|2212 无刷电机|bldc|28x28|motor|28|航模 外转子 三相|U V W
bldc5010|5010 云台电机|bldc|54x54|motor|54|无刷 三相|U V W
step28|28BYJ-48 步进|step28|36x31|step|28|减速 步进电机|COM A B C D
nema17|42 步进电机|stepper|42x42|step|48|NEMA17 3D打印
nema23|57 步进电机|stepper|57x57|step|64|NEMA23
gt20|GT2 同步轮|pulley|16x16|gear|20|20T 皮带轮
gtidler|GT2 惰轮|idler|18x18|gear|16|张紧轮
spur|直齿轮 32T|spur|34x34|gear|32|传动 齿轮
beltgt|GT2 同步带|beltloop|34x150|gear||传送皮带
`);
section(3,`
tof53|VL53L0X 测距|tof|16x24|i2c|range:2000|ToF 激光 距离 GY530
tof1|VL53L1X 长距|tof|18x25|i2cInt|range:4000|ToF 距离 红外
tfmini|TFmini-S 测距|tfmini|42x16|serial|range:12000|单点激光
sharp|GP2Y0A21 红外|sharp|44x17|analog|range:800|夏普 距离
iravoid|红外避障模块|irpair|16x42|digital|range:300|FC-51 反射
tcrt|TCRT5000 循迹|irpair|14x32|aoDo|line:1|灰度 红外 黑线
qtr8|八路循迹阵列|qtr|78x15|analog|line:8|QTR 红外 地面|VCC GND A1 A2 A3 A4 A5 A6 A7 A8
e18|E18 光电开关|proximity|18x60|digital|range:800|漫反射 近接
us100|US-100 超声波|sonar|45x20|trig|range:4000|测距
jsn|防水超声探头|sonarprobe|24x27|trig|range:4500|JSN SR04T
rplidar|RPLIDAR A1|lidar|97x97|serial|lidar|二维 激光雷达 SLAM
ld06|LD06 激光雷达|lidar|48x48|serial|lidar|360 点云
piCam|树莓派 CSI 相机|cam|25x24|camera|camera|OV5647 IMX219 模组
hqCam|HQ 长焦相机|hqcam|38x38|camera|camera|IMX477 C口
uvcCam|USB 摄像头|uvc|53x28|camera|camera|UVC 单目
espCam|ESP32-CAM|cam|27x40|camera|camera|OV2640 视觉
ov7670|OV7670 模组|cam|34x33|camera|camera|并口摄像
openmv|OpenMV 视觉板|cam|35x45|camera|camera|机器视觉
depthCamera|RGB-D 相机外形|depth|92x26|camera|camera|深度相机 双目
pir|人体红外感应|pir|25x32|digital|presence|HC-SR501 PIR
laserPointer|红光发射模块|laser|15x24|out||激光管
`);
section(4,`
pi5|树莓派 5|sbc|85x56|ctrl|Pi 5|Raspberry Pi SBC
pizero|Zero 2 W|zero|65x30|ctrl|ZERO 2 W|树莓派 Raspberry Pi
cm4|树莓派 CM4|compute|55x40|ctrl|CM4|计算模块
pico|Pico RP2040|pico|21x51|ctrl|PICO|树莓派 微控制器
picoW|Pico W|pico|21x51|ctrl|PICO W|RP2040 无线
pico2|Pico 2|pico|21x51|ctrl|PICO 2|RP2350
uno|Arduino UNO R3|uno|68.6x53.4|ctrl|UNO|ATmega328
nano|Arduino Nano|pico|18x45|ctrl|NANO|ATmega328P
mega|Arduino Mega|uno|101.6x53.4|ctrl|MEGA|2560
promicro|Pro Micro|pico|18x33|ctrl|PRO MICRO|ATmega32U4
bluepill|STM32F103|pill|22.5x53|ctrl|F103C8|Blue Pill 蓝色药丸 最小系统
blackpill|STM32F411|pill|22x53|ctrl|F411CE|Black Pill 黑色药丸
f407|STM32F407|pill|52x74|ctrl|F407|核心板
h743|STM32H743|pill|50x72|ctrl|H743|核心板
gd32|GD32F303|pill|24x55|ctrl|GD32|兆易创新 最小系统
stc89|STC89C52|dipboard|40x70|ctrl|STC89C52|51单片机
esp01|ESP-01S|esp|14x25|ctrl|ESP-01|ESP8266
nodemcu|NodeMCU 8266|esp|26x49|ctrl|ESP8266|WiFi
esp32dev|ESP32 DevKit|esp|28x52|ctrl|WROOM-32|ESP32开发板
esp32c6|ESP32-C6|esp|25x49|ctrl|ESP32-C6|无线开发板
esp32s2|S2 Mini|esp|25x34|ctrl|S2 MINI|ESP32
xiao|XIAO ESP32S3|esp|18x21|ctrl|XIAO S3|Seeed
jetson|Jetson Nano|jetson|100x80|ctrl|NANO|英伟达 NVIDIA AI
orin|Orin Nano|jetson|103x90|ctrl|ORIN|英伟达 Jetson NVIDIA AI
k210|K210 核心板|compute|44x37|ctrl|K210|AI 视觉 RISC-V
`);
section(5,`
sg90|SG90 微型舵机|rcservo|23x13|servo|90|9g 180 PWM
mg90|MG90S 金属舵机|rcservo|23x13|servo|90|金属齿
mg996|MG996R 舵机|rcservo|41x20|servo|90|标准 大扭矩
ds3218|DS3218 舵机|rcservo|40x20|servo|135|270度 金属
busServo|总线舵机|busservo|40x20|serial|axis:150|串口 机械臂
servo360|连续旋转舵机|rcservo|38x19|servo|180|360 速度控制
joint80|一体化关节电机|joint|80x80|can|axis:180|机器狗 伺服
pusher|电动推杆|piston|34x105|motor|slide:80|伸缩杆 直线
aircyl|气动滑台|aircyl|38x96|layout|slide:55|气缸 伸缩
solenoid|推拉电磁铁|solenoid|27x45|dc|slide:12|电磁锁
vacuum|真空吸盘|suction|30x30|layout||机械臂 末端
jaw2|双指机械手|claw|64x40|servo|grip:22|舵机 夹爪
pump|微型水泵|pump|30x54|motor||直流水泵
valve|电磁阀|valve|40x30|dc||气阀 水阀
fan30|散热风扇 30|fan|30x30|pwm|7|无刷
fan40|散热风扇 40|fan|40x40|pwm|9|散热 轴流风机
fan80|散热风扇 80|fan|80x80|pwm|9|轴流 机柜
`);
section(6,`
dht11|DHT11 温湿度|dht|15x20|one|temp:50|温度 湿度
dht22|DHT22 温湿度|dht|18x27|one|temp:80|AM2302
aht20|AHT20 温湿度|env|15x20|i2c|temp:85|湿度
sht30|SHT30 温湿度|env|15x19|i2c|humidity:100|温度
ds18b20|DS18B20 温度|to92|5x4|one|temp:125|1Wire 单总线 温度计
bme280|BME280 气象|env|14x17|i2c|pressure:1100|温湿度 大气压
bmp280|BMP280 气压|env|13x17|i2c|pressure:1100|海拔气压计
bmp180|BMP180 气压|env|15x14|i2c|pressure:1100|高度计
mlx90614|红外测温|thermopile|18x20|i2c|temp:150|MLX90614 非接触
max6675|热电偶放大器|thermocouple|26x15|spi|temp:1000|MAX6675 K型|VCC GND SCK SO CS
max31865|PT100 采集板|thermocouple|26x23|spi|temp:400|MAX31865 热电阻
lm35|LM35 模拟温度|to92|5x4|analog|temp:100|模拟温度传感器
ntc10|NTC 10k 热敏|ntc|5x3|resSense|temp:100|热敏电阻 温度
ldr|光敏电阻|ldr|5x5|resSense|lux:1000|GL5528 光照
bh1750|数字光照度|lux|16x20|i2c|lux:65535|BH1750 光强
tcs34725|RGB 颜色检测|color|21x21|i2cInt|light:255|TCS34725 色彩
apds9960|手势与接近|color|21x17|i2cInt|light:255|APDS9960
mq2|MQ-2 烟雾模块|gas|20x32|aoDo|gas:100|可燃气
mq135|MQ135 空气检测|gas|20x33|aoDo|gas:100|空气质量
sgp30|SGP30 空气检测|env|14x19|i2c|gas:100|VOC
mhz19|MH-Z19 二氧化碳|co2|33x20|serial|co2:5000|CO2 NDIR
water|水位传感器|wet|20x60|analog|level:100|液位
soil|电容土壤湿度|soil|24x98|analog|humidity:100|植物
flame|火焰检测模块|flame|15x32|aoDo|light:255|光电管
soundMic|驻极体麦克风|mic|16x35|aoDo|sound:100|声音 KY-038
inmp|INMP441 麦克风|pdm|14x14|spi|sound:100|I2S 数字 MEMS|VCC GND WS SCK SD LR
fsr|薄膜压力传感器|film|19x57|resSense|force:100|FSR 触觉 机器人手指
loadcell|称重应变梁|strain|13x80|diff|force:5000|称重压力 电桥|E+ E- S+ S-
hx711|HX711 称重板|bridge|21x34|diff|force:5000|24位 传感器|VCC GND DAT CLK E+ E- A+ A-
`);
section(7,`
mpu6050|MPU6050 六轴|imu|16x21|i2cInt|imu|GY521 陀螺仪 加速度 IMU
mpu9250|MPU9250 九轴|imu|15x26|i2cInt|imu|磁力计 姿态 IMU
icm20948|ICM20948 九轴|imu|23x19|i2cInt|imu|IMU
bno055|BNO055 姿态|imu|27x20|i2cInt|imu|IMU 姿态融合
adxl345|ADXL345 加速度|imu|16x20|i2cInt|imu|振动
lis3dh|LIS3DH 加速度|imu|19x18|i2cInt|imu|姿态
qmc|QMC5883L 罗盘|imu|14x15|i2c|compass|电子罗盘 磁力计
gps6|NEO-6M 定位|gps|25x35|serial|gps|GPS 北斗 GNSS
gps10|M10 GNSS|gps|30x30|serial|gps|定位 GPS
uwb|UWB 定位模块|radio|25x32|serial|range:10000|DW1000 测距 标签
encoderDisk|光电码盘|disk|30x30|encoder|encoder|测速
slotSwitch|槽型光耦|slot|15x28|digital|encoder|计数 编码器
as5600|AS5600 磁编码器|magnet|23x23|i2c|encoder|角度
mt6701|MT6701 编码器|magnet|16x22|spi|encoder|磁旋转
a3144|A3144 霍尔|to92|5x4|digital|switch|磁开关
vibration|SW-420 震动|spring|14x33|digital|switch|振动
`);
section(8,`
cell18650|18650 电芯|cell|18.6x65|dc|1|锂电池
holder1|单节 18650 盒|holder|22x76|dc|1|电池座
holder2|双节 18650 盒|holder|41x77|dc|2|电池盒
holder3|三节 18650 盒|holder|62x78|dc|3|电池盒
lipo2|2S 软包电池|lipo|34x72|dc|2|锂聚合物
lipo4|4S 航模电池|lipo|38x105|dc|4|航模 动力
nineV|9V 方形电池|nine|26.5x17.5|dc||6F22
cr2032|CR2032 纽扣电池|coin|23x23|dc||RTC 电池座
solar|小型太阳能板|solar|90x70|dc||光伏
tp4056|TP4056 充电板|charger|18x28|charge||USB-C 锂电
bms3|3S 保护板|bms|45x55|charge||BMS 均衡
lm2596|LM2596 降压|buck|24x45|power||DC-DC 电源模块
mp1584|MP1584 迷你降压|buck|17x22|power||降压 DC
xl4015|XL4015 可调降压|buck|27x54|power||恒压 恒流
mt3608|MT3608 升压|boost|17x37|power||DC-DC
xl6009|XL6009 升压|boost|24x43|power||电源
ams1117|AMS1117 稳压板|ldo|12x23|reg||LDO 3.3V
lm7805|7805 稳压器|to220|10x5|reg||LDO TO220
mb102|面包板电源|mb102|54x35|power||MB102 3V3 5V
ina219|INA219 电流监测|current|26x20|i2c|current:3200|功耗 电压|VCC GND SDA SCL VIN+ VIN-
ina226|INA226 电流监测|current|23x23|i2cInt|current:5000|功率 采样|VCC GND SDA SCL ALERT VIN+ VIN-
acs712|ACS712 电流模块|current|14x31|analog|current:5000|霍尔|VCC OUT GND IP+ IP-
div25|电压采样模块|divider|13x28|analog|voltage:25|电阻分压|VCC OUT GND VIN
supercap|超级电容模块|supercap|20x45|dc||储能
`);
section(9,`
l298n|L298N 双 H 桥|hbridge|43x43|drive||直流电机驱动
tb6612|TB6612FNG|miniH|16x21|drive||双路电机驱动
drv8833|DRV8833|miniH|18x25|drive||低压电机 双H桥
mx1508|MX1508|miniH|18x24|drive||直流电机
l9110|L9110S|miniH|21x29|drive||小车驱动
bts7960|BTS7960|hbridge|50x50|drive||大电流驱动|VM GND RPWM LPWM REN LEN M+ M-
a4988|A4988 步进驱动|stepdrv|15x20|stepdrv||3D打印 步进
drv8825|DRV8825|stepdrv|15x20|stepdrv||步进电机驱动
tmc2209|TMC2209 静音驱动|stepdrv|15x20|stepdrv||UART 步进
uln2003|ULN2003 驱动板|uln|35x32|stepdrv||28BYJ|VCC GND IN1 IN2 IN3 IN4 A B C D
pca9685|PCA9685 舵机驱动|servobus|62x25|i2cout||16路 PWM|VCC GND SDA SCL OE V+
esc30|无刷电子调速器|esc|26x50|pwm||ESC 无人机
foc|SimpleFOC 驱动板|foc|46x36|drive||无刷电机 BLDC|VM GND IN1 IN2 IN3 EN U V W
relay1|单路继电器|relay|18x43|relay|1|开关
relay2|双路继电器|relay|39x49|relay|2|双路|VCC GND IN1 IN2 NO1 NC1 NO2 NC2 COM1 COM2
relay4|四路继电器|relay|74x50|relay|4|4通道|VCC GND IN1 IN2 IN3 IN4
ssr|固态继电器|solidrelay|45x58|relay|1|SSR 隔离|IN+ IN- OUT1 OUT2
mosdriver|MOSFET 开关板|mosboard|20x35|fet||MOS管 驱动 IRF520
opto4|光耦隔离板|isolate|30x42|out||4路 PC817|VCC GND IN1 IN2 IN3 IN4 OUT1 OUT2 OUT3 OUT4
`);
section(10,`
hc05|HC-05 蓝牙|radio|16x38|serial||Bluetooth
hm10|HM-10 BLE|radio|15x35|serial||低功耗蓝牙
nrf24|nRF24L01+|radio|15x29|spi||2.4G 射频|VCC GND SCK MOSI MISO CS CE IRQ
lora|LoRa SX1278|lora|25x36|spi||远距离无线
e22|E22 串口电台|lora|26x39|serial||LoRa 数传
sim800|SIM800L|lora|25x23|serial||GPRS GSM
ec20|EC20 4G 模组|modem|51x65|serial||LTE 蜂窝
w5500|W5500 以太网|lan|24x49|spi||RJ45 网络
enc28|ENC28J60 网卡|lan|34x55|spi||以太网
lan8720|LAN8720 PHY|lan|23x33|port||RMII 以太网|VCC GND TXD0 TXD1 RXD0 RXD1 CLK MDC MDIO
max485|MAX485 收发器|serialbus|14x44|rs485||Modbus RTU
sp3485|SP3485 转换板|serialbus|17x40|rs485||工业总线
mcp2515|MCP2515 CAN|serialbus|25x40|spi||CAN 总线|VCC GND SCK MOSI MISO CS INT CANH CANL
sn65|SN65HVD230|serialbus|16x24|can||CAN 收发器
tja1050|TJA1050 收发器|serialbus|18x30|can||CAN
ch340|CH340 USB 串口|uart|17x44|serial||TTL 调试 烧录
cp2102|CP2102 串口|uart|17x39|serial||USB TTL
ft232|FT232RL 下载器|uart|18x36|serial||FTDI UART
stlink|ST-Link V2|debug|22x54|port||STM32 SWD 调试器|VCC GND SWDIO SWCLK RST
dap|CMSIS-DAP|debug|22x48|port||SWD JTAG 下载|VCC GND SWDIO SWCLK RST TX RX
rc522|RC522 读卡器|rfid|40x60|spi||RFID MIFARE
pn532|PN532 NFC|rfid|43x40|i2c||RFID
microSD|microSD 模块|sd|24x42|spi||TF 存储卡
w25q|W25Q64 Flash|memory|16x25|spi||SPI NOR 存储
at24|AT24C02 EEPROM|memory|15x26|i2c||IIC 存储
ds3231|DS3231 时钟模块|rtc|22x38|i2c||RTC 实时时钟
ds1302|DS1302 时钟模块|rtc|23x44|port||RTC|VCC GND CLK DAT CE
tca9548|TCA9548A 扩展|mux|25x33|i2c||I2C 多路复用
max3232|MAX3232 串口|db9|32x47|serial||RS232 DB9
`);

section(11,`
led|红色 LED|led|5x5|led|dc2637|发光二极管
ledG|绿色 LED|led|5x5|led|20b779|发光二极管
ledB|蓝色 LED|led|5x5|led|2475ef|发光二极管
ledY|黄色 LED|led|5x5|led|f8b927|发光二极管
ledW|白色 LED|led|5x5|led|ececec|发光二极管
ledRgb|RGB 三色灯|rgb|6x6|rgb||共阴 发光二极管
ws2812|WS2812B 彩灯|pixel|10x10|pixel|1|可寻址
ring12|WS2812 灯环|ledring|37x37|pixel|12|RGB
strip8|WS2812 灯条|strip|65x11|pixel|8|RGB
ledbar|十段光柱|bar|26x10|out||LED 显示|GND IN1 IN2 IN3 IN4 IN5 IN6 IN7 IN8 IN9 IN10
oled96|OLED 0.96″|oled|27x27|display|128×64|SSD1306 I2C 屏幕
oled13|OLED 1.3″|oled|36x34|display|128×64|SH1106 OLED
oled091|OLED 0.91″|oled|38x12|display|128×32|SSD1306
lcd16|LCD1602 字符屏|lcd|80x36|display|16×2|I2C 液晶
lcd20|LCD2004 字符屏|lcd|98x60|display|20×4|I2C 液晶
tft18|TFT 1.8″|screen|34x57|spi|128×160|ST7735 彩屏|VCC GND SCK MOSI CS DC RST BL
tft24|TFT 2.4″|screen|43x68|spi|240×320|ILI9341 彩屏 触摸|VCC GND SCK MOSI MISO CS DC RST BL
tft13|IPS 1.3″|screen|28x35|spi|240×240|ST7789 液晶|VCC GND SCK MOSI CS DC RST BL
gc9|圆形屏 1.28″|roundscreen|39x40|spi|240×240|GC9A01|VCC GND SCK MOSI CS DC RST BL
epaper|电子纸 2.9″|epaper|89x38|spi|296×128|墨水屏 E Ink|VCC GND SCK MOSI CS DC RST BUSY
digit1|一位数码管|digits|13x19|out|1|共阴 七段|GND A B C D E F G DP
digit4|TM1637 数码管|digits|42x24|out|4|四位 七段|VCC GND CLK DIO
matrix8|MAX7219 点阵|matrix|32x50|spi|8|8x8 LED|VCC GND DIN CS CLK
buzzer|有源蜂鸣器|buzzer|12x12|sound|1|蜂鸣 声光
passiveBuzz|无源蜂鸣器|buzzer|10x10|sound|0|PWM 音调
speaker|微型扬声器|speaker|28x28|sound|8|喇叭 音频
pam8403|PAM8403 功放|amplifier|21x18|out||音频|VCC GND L R L+ L- R+ R-
max98357|I2S 数字功放|amplifier|19x22|port||MAX98357|VCC GND DIN BCLK LRCLK OUT+ OUT-
`);
section(12,`
button|轻触按键|tact|6x6|button||按钮 开关
push12|大号按键|key|12x12|button||按钮
switch|滑动开关|switch|13x6|spdt||拨动开关
rocker|船型开关|rocker|22x15|button||开关
toggle|钮子开关|toggle|13x8|spdt||开关
dip4|四位拨码开关|dip4|12x10|port||DIP 地址|1 2 3 4 5 6 7 8
limit|行程开关|limit|20x7|spdt||微动 限位 机械臂
reed|干簧管|reed|28x4|sensor||磁开关
tilt|滚珠倾斜开关|tilt|6x6|sensor||SW520D
pot|旋钮电位器|pot|14x15|knob|10k|可调电阻 分压
trimmer|3296 可调电阻|trimmer|10x5|knob|10k|精密电位器
fader|滑动电位器|fader|12x60|knob|10k|推子
ec11|EC11 旋转编码器|knob|15x15|encoder||带按压按键
ky040|KY-040 编码板|encoder|20x30|encoder||旋钮
joystick|双轴摇杆|joystick|26x34|analog|axis2|PS2 操纵杆|VCC OUT GND Y SW
keypad|4×4 矩阵键盘|keypad|70x78|keypad||16键
ttp223|触摸按键|touch|15x12|digital|switch|电容 TTP223
mpr121|触摸扩展板|toucharray|50x30|i2cInt||MPR121 12路触摸
irrecv|红外接收头|irrecv|7x6|digital|switch|VS1838B 遥控
xpt2046|电阻触摸控制|toucharray|24x20|spi||触屏 XPT2046
`);
section(13,`
r10|10 Ω 电阻|res|16x3|res|10|限流
r100|100 Ω 电阻|res|16x3|res|100|限流
r220|220 Ω 电阻|res|16x3|res|220|限流
resistor|330 Ω 电阻|res|16x3|res|330|限流
r470|470 Ω 电阻|res|16x3|res|470|限流
r1k|1 kΩ 电阻|res|16x3|res|1000|限流 上拉
r22k|2.2 kΩ 电阻|res|16x3|res|2200|上拉
r47k|4.7 kΩ 电阻|res|16x3|res|4700|I2C 上拉
r10k|10 kΩ 电阻|res|16x3|res|10000|上拉 下拉
r100k|100 kΩ 电阻|res|16x3|res|100000|偏置
r1m|1 MΩ 电阻|res|16x3|res|1000000|反馈
resarray|排阻 8×10k|array|23x3|port||排阻 网络|COM 1 2 3 4 5 6 7 8
c22p|22 pF 瓷片|disc|5x3|cap|22|晶振电容
c1n|1 nF 瓷片|disc|5x3|cap|102|电容
c10n|10 nF 瓷片|disc|5x3|cap|103|电容
c100n|100 nF 瓷片|disc|6x3|cap|104|电容 去耦 0.1uF
c1u|1 µF 独石电容|mono|6x3|cap|105|电容
cfilm|薄膜电容|filmcap|11x5|cap|224|CBB
ec10|10 µF 电解|ecap|5x5|ecap|10|电容
ec47|47 µF 电解|ecap|6x6|ecap|47|电容
ec100|100 µF 电解|ecap|8x8|ecap|100|电容
ec470|470 µF 电解|ecap|10x10|ecap|470|电容
ec1000|1000 µF 电解|ecap|12x12|ecap|1000|电容
coil10|10 µH 电感|coil|9x9|coil|10|工字 线圈
coil100|100 µH 电感|coil|11x11|coil|100|工字 线圈
toroid|磁环电感|torus|16x16|coil||共模
xtal8|8 MHz 晶振|crystal|11x5|sensor|8 MHz|晶体 无源
xtal16|16 MHz 晶振|crystal|11x5|sensor|16 MHz|晶体 无源
xtal32|32.768 kHz 晶振|watch|3x3|sensor||RTC 表晶
fuse|玻璃保险丝|fuse|26x5|protect||过流保护
pptc|自恢复保险丝|ptc|7x4|protect||PTC
`);
section(14,`
d4148|1N4148|diode|12x2|diode|1N4148|开关二极管
d4007|1N4007|diode|15x3|diode|1N4007|整流二极管
d5819|1N5819|diode|15x3|diode|1N5819|肖特基二极管
zener|稳压二极管|diode|12x2|diode|ZENER|齐纳
tvs|TVS 瞬态抑制|diode|15x4|diode|TVS|保护 二极管
photodiode|光电二极管|led|5x5|resSense|182545|红外
rectifier|整流桥|bridgeic|15x5|port||全桥|AC1 AC2 + -
s8050|S8050 NPN|to92|5x4|bjt||三极管
s8550|S8550 PNP|to92|5x4|bjt||三极管
n2222|2N2222 NPN|to92|5x4|bjt||三极管
n3904|2N3904 NPN|to92|5x4|bjt||三极管
tl431|TL431 基准源|to92|5x4|reg||稳压|REF A K
irf540|IRF540N|to220|10x5|mos||MOS 管 N沟道
irfz44|IRLZ44N|to220|10x5|mos||MOS 管 N沟道
n7000|2N7000|to92|5x4|mos||MOS 管 N沟道
tip122|TIP122 达林顿|to220|10x5|bjt||三极管
pc817|PC817 光耦|dip|10x6|ic|4|隔离|A K E C
triac|BT136 双向可控硅|to220|10x5|ic||晶闸管|A1 A2 G
`);
section(15,`
adc|MCP3221 ADC|adc|24x14|i2c|adc|采集 12位 模数转换|AIN GND VCC SDA SCL
ads1115|ADS1115 ADC|adc|28x18|i2c|adc|16位 IIO 转换|AIN GND VCC SDA SCL A1 A2 A3 ADDR ALERT
ads1015|ADS1015 ADC|adc|26x19|i2c|adc|12位 转换|AIN GND VCC SDA SCL A1 A2 A3
mcp3008|MCP3008 ADC|dip|10x20|spi|16|10位 模数转换|VCC GND SCK MOSI MISO CS AIN A1 A2 A3
mcp4725|MCP4725 DAC|dac|14x15|analogOut||数模转换 IIO
pcf8591|PCF8591 AD/DA|adc|26x38|i2c|adc|模拟输入|AIN GND VCC SDA SCL A1 A2 A3 OUT
ne555|NE555 定时器|dip|10x10|ic|8|振荡器|GND TRIG OUT RESET CTRL THR DIS VCC
lm358|LM358 运放|dip|10x10|ic|8|双运算放大器|OUT1 IN1- IN1+ GND IN2+ IN2- OUT2 VCC
lm393|LM393 比较器|dip|10x10|ic|8|双比较器|OUT1 IN1- IN1+ GND IN2+ IN2- OUT2 VCC
lm324|LM324 运放|dip|10x18|ic|14|四路 运放
ina128|INA128 仪表放大|dip|10x10|diff|8|差分
ad620|AD620 仪放|dip|10x10|diff|8|电桥 信号放大
pcf8574|PCF8574 GPIO|gpio|26x34|i2c||I2C 扩展|VCC GND SDA SCL INT P0 P1 P2 P3
mcp23017|MCP23017 GPIO|gpio|26x43|i2c||I2C IO扩展|VCC GND SDA SCL INTA INTB PA0 PB0
hc595|74HC595 移位|dip|10x20|spi|16|串并转换|VCC GND SER SRCLK RCLK OE CLR Q0 Q1
hc165|74HC165 移位|dip|10x20|spi|16|并串转换|VCC GND PL CLK QH A B C D
hc00|74HC00 与非门|dip|10x18|logic|14|NAND
hc04|74HC04 反相器|dip|10x18|logic|14|NOT|VCC GND A Y
hc08|74HC08 与门|dip|10x18|logic|14|AND
hc32|74HC32 或门|dip|10x18|logic|14|OR
hc86|74HC86 异或门|dip|10x18|logic|14|XOR
hc14|74HC14 施密特|dip|10x18|logic|14|反相|VCC GND A Y
cd4051|CD4051 模拟开关|dip|10x20|ic|16|多路复用|VCC GND S0 S1 S2 COM X0 X1
level4|双向电平转换|level|16x19|port||BSS138 I2C|LV HV GND L1 H1 L2 H2
txs0108|TXS0108E 电平|level|25x16|port||双向电平转换|VA VB GND OE A1 B1 A2 B2
`);
section(16,`
header4|4P 排针|male|10.16x2.54|port|4|直插 杜邦|1 2 3 4
header8|8P 排针|male|20.32x2.54|port|8|杜邦|1 2 3 4 5 6 7 8
header40|2×20 排针|gpio40|51x5|layout||树莓派 GPIO
female8|8P 排母|female|20.32x2.54|port|8|杜邦|1 2 3 4 5 6 7 8
kf2|2P 接线端子|terminal|10x8|port|2|KF301|1 2
kf3|3P 接线端子|terminal|15x8|port|3|KF301|1 2 3
jst2|JST XH 2P|jst|6x6|port|2|电源|1 2
jst4|JST XH 4P|jst|11x6|port|4|插座|1 2 3 4
xt60|XT60 航模插头|xt|16x8|dc||锂电连接
typec|USB-C 转接板|usb|14x18|port||Type-C USB|VBUS GND D+ D- CC1 CC2
microusb|Micro USB 转接|usb|14x15|port||USB|VBUS GND D+ D- ID
dcjack|DC 圆孔插座|jack|10x15|dc||DC005 电源
db9|DB9 串口转接|db9|32x26|port||RS232|1 2 3 4 5 6 7 8 9
rj45|RJ45 插座|rj|16x22|layout||网线
dupont|杜邦线|jumper|6x74|wire||公母 跳线
ribbon|10 芯排线|ribbon|14x86|layout||IDC 扁平
breadboard|迷你面包板|bread|46x35|layout||170孔 实验板
perfboard|洞洞板|perf|70x50|layout||万能板 PCB 焊接
testpoint|示波器测试点|testpoint|5x5|port||探针|TP
`);
section(17,`
plc|导轨 PLC|plc|89x80|panel||工业控制器 控制柜
dinpower|导轨开关电源|dinpower|55x116|panel||工业 24V 电气柜
dinrelay|导轨继电器|dinrelay|13x76|panel||隔离 开关
dinterm|导轨端子排|dinterm|54x45|panel||端子 配电
safety|急停按钮盒|estop|65x65|button||工业按钮 常闭
stacklight|三色信号塔|tower|40x40|out||报警灯 工业
lj12|LJ12 接近开关|proximity|12x65|digital|range:4|电感式 工业
photoeye|对射光电开关|photoeye|20x40|digital|range:2000|工业感应
industrialCam|工业面阵相机|industrialcam|36x58|camera|camera|机器视觉 镜头
hmi|工业触控屏|hmi|154x94|panel||HMI 人机界面
rs485io|Modbus 远程 IO|remoteio|94x73|rs485||工业 RTU 采集
loop420|4–20 mA 采集|current|40x28|analog|loop:20|电流环 工业
v010|0–10 V 采集|divider|36x25|analog|voltage:10|工业电压
canusb|USB-CAN 适配|debug|29x72|can||SocketCAN
usb485|USB-RS485 转换|debug|20x63|rs485||串口 Modbus
m12|M12 航空接头|m12|16x25|port||工业 接插件|1 2 3 4
rotEncoder|增量式编码器|rotary|38x38|encoder|encoder|ABZ 工业|VCC GND A B Z
`);

// MCU families with a corresponding machine in the bundled QEMU.
section(4,`
stm32f100|STM32F100 Discovery|discovery|63x98|ctrl|F100RB|STM32VLDISCOVERY Cortex M3
stm32f205|STM32F205 Netduino|uno|69x54|ctrl|F205RF|Netduino 2 Cortex M3
stm32f405|STM32F405 Olimex|pill|52x70|ctrl|F405RG|H405 Cortex M4
stm32l475|STM32L475 IoT|discovery|64x100|ctrl|L475VG|B-L475E-IOT01A STM32L4
`);
