import * as T from 'three';
import {catalog,kindName,wheelKinds} from './parts.js';
import {devices} from '../library/definitions.js';
export const colors=['#f47722','#f6b62d','#e23a34','#3172ed','#149989','#f1f3f6','#788593','#242932'];
export function part(kind,x=0,y=0,z=0,attrs={}){
  return {id:'p'+crypto.randomUUID().replaceAll('-','').slice(0,12),kind,name:kindName(kind),
    p:[x,y,z],r:[0,0,0],s:[1,1,1],color:catalog[kind]?.finish??null,
    locked:false,hide:false,parent:null,joint:null,...attrs};
}
export function snapshot(p){
  return {...p,p:p.p.slice(),r:p.r.slice(),s:p.s.slice(),joint:p.joint?{...p.joint,pivot:[...p.joint.pivot]}:null};
}
export const kitInfo=[
  ['rover','探索者 · 四驱车','四轮差速 / 双目与激光雷达','激光避障'],
  ['mini','双轮实验车','差速驱动 / 超声测距','直线标定'],
  ['omni','全向搬运车','麦克纳姆轮 / 四轮独立驱动','横向移库'],
  ['track','履带巡检车','履带行走 / 两轴云台','巡检定位'],
  ['ack','阿克曼小车','前轮转向 / 后轮驱动','转向半径'],
  ['dog','四足机器人','12 关节 / 对角步态','步态观察'],
  ['hex','六足机器人','18 关节 / 三角步态','支撑相位'],
  ['arm','六轴机械臂','六轴关节 / 自适应夹爪','抓放演示'],
  ['mobile','移动机械臂','移动平台 / 机械臂','移动抓取'],
  ['fork','仓储叉车','电动货叉 / 垂直滑台','托盘对位'],
  ['service','配送机器人','双层货架 / 全向底盘','配送导航'],
  ['scara','SCARA 工作站','双旋转轴 / 垂直滑台','平面分拣'],
  ['xyz','龙门工作站','XYZ 三轴 / 直线插补','轨迹规划'],
  ['ptz','视觉云台','水平回转 / 俯仰控制','目标搜索'],
  ['air','四旋翼飞行器','四电机 / 高度控制','空中观察'],
  ['conveyor','滚筒接驳车','差速行驶 / 主动滚筒','对接输送']
];
const [orange,yellow,red,blue,green,white,grey,black]=colors;
export const siteForKit={rover:0,mini:2,omni:7,track:1,ack:6,dog:4,hex:5,arm:3,mobile:3,fork:0,service:7,scara:3,xyz:3,ptz:2,air:4,conveyor:7};
export function kit(id='rover'){
  const parts=[],format=kitInfo.find(k=>k[0]===id);
  function put(k,x,y,z,name,attrs={}){
    const p=part(k,x,y,z,{...attrs,name:name||kindName(k)});
    parts.push(p);return p;
  }
  function base(accent=orange,y=119){
    put('frame',0,y,0,'主车架',{color:accent});
  }
  function power(y=119){put('battery',0,y-58,0,'动力电池');}
  function drive(type='wheel',accent=orange,half=134,zSpan=95,y=60,s=1){
    for(const end of zSpan?[1,-1]:[0])for(const side of [1,-1]){
      const k=type==='steer'&&end===-1?'wheel':type;
      const name=(side>0?'左':'右')+(end?end>0?'前':'后':'')+(k==='track'?'履带':k==='steer'?'转向轮':'驱动轮');
      put(k,side*half,y,end*zSpan,name,{r:[k==='omni'&&end<0?180:0,side>0?0:180,0],color:accent,s:[s,s,s]});
    }
  }
  function deck(y=5,color=grey){return put('deck',0,y,0,'安装底板',{color});}
  function camera(y=119,accent=orange){put('camera',0,y,124,'双目相机',{color:accent});}
  function columns(y,height=72,hx=79,hz=86){
    for(const s of [-1,1])for(const d of [-1,1])put('column',hx*s,y,hz*d,
      (s===1?'左':'右')+(d===1?'前':'后')+'支撑柱',{s:[1.45,height/72,1.45],color:grey});
  }
  if(id==='rover'){
    base();drive();power();
    camera();put('lidar',0,119,-92);
    put('pi',19,119,2);
    put('s3wroom',-52,119,2,'ESP32-S3');
    put('motor',-30,119,57,'电机驱动');
    put('cable',-78,119,-5);
    put('stop',48,119,60,'急停按钮',{s:[.67,.67,.67]});
  }else if(id==='mini'){
    deck(54,black);drive('wheel',yellow,109,0,35.4,.59);
    for(const s of [-1,1])put('caster',0,0,s*81,s===1?'前脚轮':'后脚轮',{s:[1,49/36,1]});
    put('sonar',0,54,94);put('c3mini',-53,54,47);put('motor',12,54,44);
    put('battery',0,54,-46,'电池组',{s:[.82,.68,.72]});
  }else if(id==='omni'){
    base(blue);drive('omni',blue);power();
    put('tray',0,119,41,'货物托盘',{color:blue});
    put('lidar',0,119,-109,'激光雷达',{color:blue});
    put('lamp',76,119,-112);
  }else if(id==='track'){
    base(yellow,113);drive('track',yellow,133,0,54);power(113);
    put('gimbal',0,113,45,'双轴视觉云台',{color:yellow});
    put('lidar',-24,113,-83,'激光雷达',{color:yellow});
    put('lamp',68,113,-92);put('sonar',0,113,137);put('s3mini',-78,113,21);
  }else if(id==='ack'){
    base(red);drive('steer',red);power();camera(119,red);
    put('lidar',0,119,42,'激光雷达',{color:red});put('pi',-17,119,-63);
    put('servo',63,119,-85,'转向舵机',{r:[0,90,0]});
    put('bumper',0,66,178,'前防撞梁',{color:red});
  }else if(id==='dog'||id==='hex'){
    const hex=id==='hex';
    put('dog',0,330,0,'中央机身',{s:[1,1,hex?1.44:1],color:hex?blue:white});
    for(const end of hex?[1,0,-1]:[1,-1])for(const side of [1,-1]){
      const name=(side>0?'左':'右')+(end>0?'前':end<0?'后':'中')+'腿';
      put('leg',side*75,330,end*(hex?253:182),name,{color:hex?blue:white});
    }
    put('camera',0,347,hex?333:238,'前视相机',{color:hex?blue:white});
    put('lidar',0,395,8,'背部雷达',{color:hex?blue:orange});
    put('s3mini',0,395,-89);
  }else if(id==='arm'){
    put('arm',0,0,0,'六轴机械臂');
  }else if(id==='mobile'){
    base(blue);drive('wheel',blue);power();camera(119,blue);
    put('arm',0,119,-49,'机械臂',{color:blue,s:[.61,.61,.61]});
    put('s3wroom',-78,119,-39);
    put('lamp',68,119,-99);
  }else if(id==='fork'){
    base(yellow);drive('wheel',yellow);power();
    put('lift',0,26,184,'升降货叉');
    put('lidar',0,119,-89,'激光雷达',{color:yellow});
    put('stop',60,119,76);put('pi',-30,119,11);put('lamp',-63,119,97);
  }else if(id==='service'){
    base(green);drive('omni',green);power();camera(119,green);
    for(const h of [119,256]){columns(h,132,87,90);put('tray',0,h+132,0,'载物盘 '+(h===119?'A':'B'),{color:green});}
    put('lidar',0,119,0,'底层雷达',{color:green});
  }else if(id==='scara'){
    put('scara',0,0,0,'水平关节臂');
  }else if(id==='xyz'){
    put('gantry',0,0,0,'三轴桁架');
  }else if(id==='ptz'){
    deck();put('gimbal',0,5,15);put('pi',0,5,-75);
  }else if(id==='air'){
    put('drone',0,109,0,'飞行机架');
    for(const end of [1,-1])for(const side of [1,-1])put('prop',side*162,107,end*162,(side>0?'左':'右')+(end>0?'前':'后')+'旋翼',{color:end>0?orange:grey});
    put('pan',0,109,38,'机头相机');put('s3wroom',0,109,-24);
    put('battery',0,28,0,'动力电池',{s:[.88,.91,.87]});
  }else if(id==='conveyor'){
    base(green);drive('wheel',green);power();put('belt',0,119,0,'接驳滚道',{color:green});
    put('sonar',0,59,158);
  }
  return {name:format?.[1]??'未命名机器人',kit:format?.[0]??'empty',rpm:150,parts};
}
export function dupName(parts,name){
  const all=new Set(parts.map(p=>p.name));if(!all.has(name))return name;
  const stem=name.replace(/ \d+$/,'');let n=2;while(all.has(stem+' '+n))n++;return stem+' '+n;
}
// Prefer the nearest open patch of the upper deck. Dragging overrides the suggestion.
export function proposed(k,items){
  const rows=[...items.values()],parts=rows.map(o=>o.part),like=parts.filter(p=>p.kind===k);
  const support=rows.filter(o=>['frame','deck','dog','drone','tray','base','cube','file'].includes(o.part.kind))
    .sort((a,b)=>b.bounds.max.y-a.bounds.max.y)[0];
  const bb=support?.bounds,top=support?(['frame','deck','drone'].includes(support.part.kind)?support.part.p[1]:bb.max.y):0;
  const mid=bb?.getCenter(new T.Vector3())??new T.Vector3();
  const x=mid.x,z=mid.z;
  let p=part(k,x,top,z,{name:dupName(parts,kindName(k))});
  const side=like.length%2===0?1:-1;
  if(k==='frame')p.p=[x,top+119,z];
  else if(k==='deck')p.p=[x,top+(support?77:85),z];
  else if(k==='drone')p.p=[x,top+109,z];
  else if(k==='dog')p.p=[x,top+330,z];
  else if(wheelKinds.includes(k)){
    const a=parts.filter(q=>wheelKinds.includes(q.kind)),s=a.length%2===0?1:-1;
    const span=bb?bb.getSize(new T.Vector3()).z:302;
    const tyre=devices[k];
    p.p=[(s===1?bb?.max.x??106:bb?.min.x??-106)+(tyre?tyre.w/2+4:28)*s,tyre?tyre.d/2:k==='track'?54:60,
      z+(k==='track'?0:(a.length<2?1:-1)*Math.round(span*.315))];
    p.r[1]=s===1?0:180;
  }else if(k==='leg'){
    p.p=[x+side*75,330,z+(like.length<2?182:-182)];
  }else if(k==='prop'){
    p.p=[x+side*162,top-2,z+(like.length<2?162:-162)];
  }else if(k==='caster')p.p=[x,0,z+side*79];
  else if(k==='column')p.p=[x+side*79,top,z+(like.length<2?86:-86)];
  else if(k==='camera'||k==='sonar')p.p=[x,top,(bb?.max.z??0)-(bb?(k==='camera'?27:14):0)];
  else if(bb&&devices[k]&&/^(camera|range:)/.test(devices[k].extra))p.p=[x,top,bb.max.z-devices[k].d/2];
  else if(k==='lift')p.p=[x,26,(bb?.max.z??-27)+27];
  else if(k==='bumper')p.p=[x,65,(bb?.max.z??-27)+27];
  else if(!support && rows.length)p.p=[Math.max(...rows.map(o=>o.bounds.max.x))+100,0,0];
  return p;
}
