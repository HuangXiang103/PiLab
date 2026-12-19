import {devices} from './definitions.js';
import {signal} from './features.js';

// These are PiLab *virtual adapters*. Labels describe a normalized low-voltage
// logic interface, excluding motor supplies, external loads and analogue wiring.
const supply={VCC:1,GND:6};
const methods={
  serial:{TX:10,RX:8},can:{TX:10,RX:8},rs485:{DI:8,RO:10,DE:11},
  i2c:{SDA:3,SCL:5},spi:{SCK:23,MOSI:19,MISO:21,SO:21,CS:24,DIN:19,CLK:23,DC:22,RST:18},
  pwm:{PWM:12},servo:{PWM:12},out:{IN:11,IN1:11,IN2:13,IN3:15,IN4:16,CLK:23,DIO:19},
  relay:{IN:11,IN1:11,IN2:13,IN3:15,IN4:16},fet:{IN:11},
  led:{K:6},digital:{OUT:11},one:{DATA:7},trig:{TRIG:11,ECHO:13},encoder:{A:11,B:13,SW:15,Z:15},
  button:{COM:6,NO:11},spdt:{COM:6,NO:11},logic:{A:11,B:13,Y:15},
  pixel:{DIN:12},drive:{IN1:11,IN2:13,IN3:15,IN4:16,RPWM:12,LPWM:32,REN:11,LEN:13,EN:18},
  stepdrv:{STEP:12,DIR:11,EN:13,IN1:11,IN2:13,IN3:15,IN4:16},
  keypad:{R1:11,R2:13,R3:15,R4:16,C1:18,C2:22,C3:29,C4:31}
};
const overrides={
  inmp:{WS:35,SCK:12,SD:38},max98357:{DIN:40,BCLK:12,LRCLK:35},
  hc595:{SER:19,SRCLK:23,RCLK:24},hc165:{PL:24,CLK:23,QH:21},
  reed:{1:6,2:11},tilt:{1:6,2:11},ds1302:{CLK:23,DAT:19,CE:24},ssr:{'IN+':11,'IN-':6}
};
const i2cPorts=['i2c','i2cInt','i2cout','display','analogOut'];
export const addresses={at24:0x50,adc:0x4d,ads1115:0x48,ads1015:0x48,mcp4725:0x60,
  pcf8591:0x48,ina219:0x40,ina226:0x40,mpu6050:0x69,mpu9250:0x68,icm20948:0x68,ds3231:0x68,
  bmp180:0x77,bmp280:0x76,bme280:0x76,aht20:0x38,sht30:0x44,bh1750:0x23,mlx90614:0x5a,
  sgp30:0x58,tof53:0x29,tof1:0x29,tcs34725:0x29,apds9960:0x39,pcf8574:0x20,mcp23017:0x20,
  as5600:0x36,qmc:0x0d,adxl345:0x53,lis3dh:0x18,bno055:0x28,pn532:0x24,mpr121:0x5a,
  oled96:0x3c,oled13:0x3c,oled091:0x3c,lcd16:0x27,lcd20:0x27,pca9685:0x40,tca9548:0x70};
export const hex=n=>'0x'+Number(n).toString(16).toUpperCase().padStart(2,'0');
export function mapping(k){
  const {port,pins}=devices[k];
  const rule=overrides[k]??methods[i2cPorts.includes(port)?'i2c':port];
  if(!rule||k==='adc')return {};
  const pinsPi={...supply,...rule};
  if(!pins.some(p=>Object.hasOwn(rule,p)))return {};
  return Object.fromEntries(pins.filter(p=>Object.hasOwn(pinsPi,p)).map(p=>[p,'P'+pinsPi[p]]));
}
const resistor=k=>devices[k]?.port==='res';
export const gate=(kind,a,b)=>({hc00:!(a&&b),hc04:!a,hc08:a&&b,hc32:a||b,hc86:!!a!==!!b,hc14:!a})[kind];
export const normalized=k=>devices[k]?.pins.length&&!['led','resistor','pot','adc'].includes(k);
export const offsets=k=>{
  if(devices[k].port==='res')return [-3,3];
  if(devices[k].port==='led')return [0,1];
  return devices[k].pins.map((p,i)=>i-Math.floor((devices[k].pins.length-1)/2));
};
export function makeAdapterSpec(m){
  const pins=offsets(m.kind),n=pins.length;
  if(m.port==='res')return {offsets:pins,labels:m.pins,width:16.2,depth:3.5,axial:true};
  if(m.port==='led')return {offsets:pins,labels:['K','A'],width:6.1,depth:6.1,diode:true};
  return {offsets:pins,labels:m.pins,width:Math.max(11.8,n*2.54+.9),depth:11,adapter:true};
}
const color={P1:'red',P6:'black',P3:'green',P5:'blue',P11:'orange',P8:'yellow',P10:'violet',P19:'green',P21:'blue',P23:'orange',P24:'yellow'};
const choices=['green','blue','violet','orange','yellow'];
function wire(a,b,i=0){return {a,b,color:color[a]??choices[i%choices.length]};}
export const lessons=[
  ['alarm','传感器报警灯','GPIO / ADC','pot'],
  ['divider','电阻分压','3.3 V · DC','r1k'],
  ['light','光敏分压','LDR · DC','ldr'],
  ['button','按键输入','GPIO 17'],['sg90','舵机脉宽','PWM'],['us100','超声波测距','TRIG / ECHO'],
  ['tof53','飞行时间测距','I²C'],['bme280','气压采集','I²C'],['mpu6050','惯性测量','I²C'],
  ['oled96','OLED 显示','I²C'],['at24','EEPROM 存储','I²C'],['pcf8574','GPIO 扩展','I²C'],
  ['ads1115','多路采样','I²C'],['ds3231','实时时钟','I²C'],['mcp3008','模数转换','SPI'],
  ['w25q','串行闪存','SPI'],['mcp2515','CAN 控制器','SPI'],['max485','半双工串口','RS-485'],
  ['gps6','卫星定位','UART'],['dht11','温湿度信号','DATA'],['ec11','旋转编码','A / B'],
  ['relay1','继电器控制','GPIO 17'],['tb6612','电机方向','H-Bridge'],['a4988','步进脉冲','STEP / DIR'],
  ['hc08','与门','AND'],['hc32','或门','OR'],['hc04','反相器','NOT'],['hc86','异或门','XOR'],
  ['hc00','与非门','NAND'],['hc14','施密特反相器','NOT'],['keypad','矩阵按键','4 × 4']
];
export function experiment(k){
  if(k==='divider'||k==='light'){
    const light=k==='light';
    return {parts:[{type:light?'ldr':'r1k',row:light?1:3,col:8},{type:light?'r10k':'r22k',row:3,col:21}],
      wires:[wire('P1',light?'A8':'A5'),wire(light?'A9':'A11','A18'),wire('P6','A24')]};
  }
  if(!devices[k])throw Error('未知实验');
  const map=mapping(k),pins=offsets(k),wires=[];
  const parts=[{type:k,row:1,col:15}];
  if(!Object.keys(map).length||devices[k].port==='led')throw Error('此器件没有自动接线模板');
  devices[k].pins.forEach((name,i)=>{
    const id=map[name];if(id)wires.push(wire(id,'A'+(15+pins[i]),i));
  });
  return {parts,wires};
}
export function diagnostics(parts,nets,net,points,short){
  const cards=parts.map(({type:k},i)=>{
    const m=devices[k],map=mapping(k);
    const pins=m.pins.map((name,j)=>{
      const target=map[name],value=nets[i][j];
      const matched=target?net(target)===value:null;
      return {name,target,matched,net:value,id:points[i][j].id};
    });
    const expected=pins.filter(p=>p.target),ok=expected.filter(p=>p.matched).length;
    const supported=expected.length>0&&m.port!=='led';
    return {index:i,kind:k,name:m.name,pins,port:m.port,expected:expected.length,ok,supported,
      ready:!short&&supported&&ok===expected.length,address:addresses[k]};
  });
  for(const card of cards)if(card.ready&&card.address&&cards.some(other=>other!==card&&other.ok===other.expected&&other.address===card.address)){
    card.conflict=true;card.ready=false;
  }
  return cards;
}
// DC nodal analysis. Only supported resistive elements enter the conductance
// matrix. Floating networks return null, never a fabricated 0 V.
export function solveDC(cards,net,inputs={}){
  const fixed=new Map([[net('P1'),3.3],[net('P2'),5],[net('P6'),0]]);
  if(fixed.size!==3)return null;
  const branches=[];
  const add=(a,b,r)=>{if(a!==b&&r>0&&isFinite(r))branches.push([a,b,r]);};
  for(const {kind:k,index,pins} of cards){
    const p=pins.map(x=>x.net),d=devices[k],s=signal(k);
    const value=inputs[index]??s?.value??0;
    if(resistor(k))add(p[0],p[1],Number(d.extra));
    else if(d.port==='knob'){
      const t=Math.max(.0001,Math.min(.9999,value/3300));
      add(p[0],p[1],10000*(1-t));add(p[1],p[2],10000*t);
    }else if(k==='ldr')add(p[0],p[1],500000/(1+Math.max(0,value)));
    else if(k==='ntc10')add(p[0],p[1],10000*Math.exp(3950*(1/(273.15+value)-1/298.15)));
    else if(k==='fsr')add(p[0],p[1],100000/(1+value));
    else if(d.port==='wire'||d.port==='protect')add(p[0],p[1],.02);
    else if(d.port==='button'&&value)add(p[0],p[1],.05);
    else if(d.port==='spdt')add(p[1],p[value?2:0],.05);
  }
  const live=new Set(fixed.keys());
  let changed=true;
  while(changed){
    changed=false;
    for(const [a,b] of branches)if(live.has(a)!==live.has(b)){live.add(a);live.add(b);changed=true;}
  }
  const ids=[...live].filter(id=>!fixed.has(id)),N=ids.length;
  const rows=ids.map(()=>Array(N+1).fill(0));
  for(const [a,b,r] of branches)for(const [x,y] of [[a,b],[b,a]]){
    const i=ids.indexOf(x);if(i<0)continue;
    rows[i][i]+=1/r;
    if(fixed.has(y))rows[i][N]+=fixed.get(y)/r;
    else rows[i][ids.indexOf(y)]-=1/r;
  }
  for(let j=0;j<N;j++){
    let pivot=j;
    for(let i=j+1;i<N;i++)if(Math.abs(rows[i][j])>Math.abs(rows[pivot][j]))pivot=i;
    [rows[j],rows[pivot]]=[rows[pivot],rows[j]];
    const f=rows[j][j];
    if(Math.abs(f)<1e-11)return null;
    rows[j]=rows[j].map(x=>x/f);
    for(let i=0;i<N;i++)if(i!==j){
      const h=rows[i][j];for(let k=j;k<=N;k++)rows[i][k]-=h*rows[j][k];
    }
  }
  ids.forEach((id,i)=>fixed.set(id,Math.abs(rows[i][N])<1e-9?0:rows[i][N]));
  return fixed;
}
