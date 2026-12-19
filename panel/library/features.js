import {devices} from './definitions.js';
import {stmTargets,espKinds,families} from './targets.js';

export {espKinds};
export const stmKinds=Object.keys(stmTargets);
export const firmwareKinds=Object.keys(families);
export const linuxDevices={
  adc:'adc',at24:'eeprom',mcp3008:'spi',mcp2515:'can',canusb:'can',sn65:'can',tja1050:'can',
  button:'gpio',switch:'gpio',limit:'gpio',push12:'gpio',led:'alarm',ledG:'alarm',ledB:'alarm',ledY:'alarm',ledW:'alarm',
  resistor:'alarm',pot:'alarm',w25q:'flash',mpu6050:'imu',bme280:'climate',oled96:'oled',
  pcf8574:'expander',ds3231:'rtc',e18:'gpio',safety:'gpio'
};
const scales={
  temp:[-20,'°C',.1,22],humidity:[0,'%',.1,45],pressure:[300,'hPa',.1,980],
  gas:[0,'%',1,20],lux:[0,'lx',1,360],light:[0,'',1,90],co2:[0,'ppm',1,420],
  level:[0,'%',1,35],sound:[0,'%',1,15],force:[0,'g',1,25],current:[0,'mA',1,180],
  voltage:[0,'V',.01,2.5],loop:[4,'mA',.1,12],range:[0,'mm',1,480],line:[0,'%',1,50]
};
export function signal(kind){
  const m=devices[kind];if(!m?.pins.length)return null;
  const [domain,param]=m.extra.split(':');
  const shape=(min,max,unit,step,value,mode='sample')=>({min,max,unit,step,value:Math.min(max,value),mode});
  if(kind==='fsr')return shape(0,100,'%',1,15);
  if(scales[domain]&&Number(param)>0&&domain!=='line'){
    const [start,unit,step,def]=scales[domain];
    return shape(start,Number(param),unit,step,def,domain==='range'?'distance':'sample');
  }
  if(['digital','button','spdt'].includes(m.port)||['tilt','reed'].includes(kind))return shape(0,1,'',1,0,'switch');
  if(['imu','encoder','compass'].includes(domain)||m.port==='encoder')return shape(-180,180,'°',.5,0);
  if(m.port==='servo'){
    if(m.form==='claw')return shape(0,22,'mm',.5,10,'servo');
    const limit=Number(param||domain)||90;
    return shape(-limit,limit,'°',1,0,'servo');
  }
  if(m.port==='pwm')return shape(0,100,'%',1,50,'pwm');
  if(m.port==='knob'||m.port==='analog'||m.port==='aoDo'||m.form==='adc'||['mcp3008','mcp4725','joystick','inmp'].includes(kind))
    return shape(0,3300,'mV',1,1650);
  if(['led','pixel','rgb','relay','sound','out','fet'].includes(m.port))return shape(0,1,'',1,0,'output');
  return null;
}
export function quantize(kind,value){
  const s=signal(kind);if(!s)return 0;
  return Math.round(Math.min(1,Math.max(0,(value-s.min)/(s.max-s.min)))*3300);
}
export function tags(k){
  const d=devices[k],a=[];
  if(firmwareKinds.includes(k))a.push('固件运行');
  if(linuxDevices[k])a.push('Linux 实验');
  if(d?.pins.length)a.push('电路接点');
  if(signal(k))a.push('信号联调');
  if(['camera','lidar'].includes(d?.extra)||['lidar','camera','pan','gimbal'].includes(k))a.push('仿真取景');
  if(['sonar','legacySonar'].includes(k)||d?.extra.startsWith('range:')&&k!=='uwb')a.push('仿真测距');
  if(d?.port==='wheel'||['track','omni','steer','wheel','prop','leg'].includes(k))a.push('运动仿真');
  if(['arm','clamp','servo','gantry','scara','lift','belt'].includes(k)||d&&['rcservo','busservo','joint','piston','aircyl','solenoid','claw'].includes(d.form))a.push('可控关节');
  if(!a.length)a.push('三维装配');
  return a;
}
