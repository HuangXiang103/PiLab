import * as T from 'three';
import {PI,tau,C,box,cyl,ball,ring,plate,bolt,mark,group,cable,mesh} from '../studio/metal.js';
import {devices} from './definitions.js';

const {slate,steel,black,tyre,matte,alloy,white,orange,amber,blue,red,brass,glass,aqua,pcb}=C;
const {sin,cos,max,min,round,floor}=Math;
const copper=0xc2763b,ivory=0xefe6cd,green=0x168d69,navy=0x175d9b,light=0xe4edf0;
const both=[-1,1],range=(n,fn)=>{for(let i=0;i<n;i++)fn(i,(i-(n-1)/2));};
const colors=[navy,0x117555,0x2358ad,0xbe302c,0x264272,0x225388,0x532890,0x177c7a];
const hash=id=>Array.from(id).reduce((a,k)=>(a*31+k.charCodeAt(0))>>>0,7);
const finish={tt65:0xffc51d,n20wheel:red,raceWheel:alloy,truckWheel:orange,aluwheel:steel,swedish:red,
  ttmotor:0xffb600,sg90:0x225fbc,mg90:slate,mg996:0x282733,ds3218:red,servo360:0x1e3653,busServo:black,
  mp1584:green,lm2596:navy,mpu6050:navy,dht11:blue,dht22:white,bluepill:navy,blackpill:black,
  oled96:0x204990,oled13:navy,oled091:navy,esp01:slate,nodemcu:black,esp32dev:slate,
  arduino:0x17818d,uno:0x00758c,mega:0x00758c,pico:0x157448,pico2:green,picoW:green,
  nano:navy,pi5:green,pizero:green,cm4:green,stm32f100:0x17865f,stm32l475:0x155446,
  stm32f205:black,stm32f405:red,jetson:green,orin:black,fan30:steel,fan40:black,fan80:slate,
  rc522:blue,pn532:red,l298n:red,a4988:red,drv8825:0x7538ab,tmc2209:blue,tb6612:0x9e275a,
  tfmini:slate,ld06:slate,rplidar:0x252932,limit:steel,pcf8591:navy,adc:navy,relay1:navy,relay2:navy,relay4:navy};
export function deviceColor(key){
  const d=devices[key];if(!d)return;
  if(finish[key])return finish[key];
  if(d.form==='led')return parseInt(d.extra,16);
  if([1,2].includes(d.cat))return d.port==='motor'?steel:alloy;
  return colors[hash(key)%colors.length];
}
function text(g,s,x,y,z,w,h,face='top',color){
  if(w<.25||h<.14)return;
  return mark(g,s,x,y,z,w,min(h,w*.75),face,color);
}
function pins(g,n,x,y,z,pitch=2.54,vertical=false,style='male'){
  box(g,black,vertical?2.25:n*pitch,2.3,vertical?n*pitch:2.25,x,y+1.15,z,.18);
  range(n,(_,i)=>{
    const a=x+(vertical?0:i*pitch),b=z+(vertical?i*pitch:0);
    if(style==='female'){
      box(g,slate,2.33,5.2,2.33,a,y+3.6,b,.12);
      box(g,brass,1.43,.16,1.43,a,y+6.2,b);
      box(g,black,1.04,.17,1.04,a,y+6.29,b);
    }else{
      box(g,brass,.61,6.8,.61,a,y+3.4,b,.08);
      box(g,0xffdc8f,.62,.18,.62,a,y+6.8,b);
    }
  });
}
function terminal(g,n,x,y,z,step=5,c=green){
  range(n,(_,i)=>{
    const a=x+i*step;
    box(g,c,step-.06,8.6,7.1,a,y+4.3,z,.44);
    box(g,matte,step*.65,3.7,.22,a,y+3.5,z+3.53,.09);
    cyl(g,slate,1.72,.25,a,y+8.6,z);
    cyl(g,alloy,1.47,.34,a,y+8.68,z);
    box(g,black,2.35,.14,.37,a,y+8.89,z).rotation.y=.45;
  });
}
function chip(g,x,y,z,w,d,id='',legs=4,quad=false){
  const h=max(.85,min(2.25,w*.2));
  box(g,0x1c222d,w,h,d,x,y+h*.5,z,.18);
  for(const s of both)range(legs,(_,i)=>{
    const dz=d/(legs+.4);
    box(g,alloy,1.05,h*.41,min(.52,dz*.54),x+s*(w/2+.31),y+h*.23,z+i*dz);
    if(quad)box(g,alloy,min(.53,w/(legs+.4)*.55),h*.41,1.04,x+i*w/(legs+.4),y+h*.23,z+s*(d/2+.31));
  });
  cyl(g,0x596575,min(w*.072,.49),.05,x-w*.34,y+h+.02,z-d*.33);
  if(id)text(g,id,x,y+h+.06,z,w*.82,min(d*.48,2.25),'top','#afb8c1');
}
function usb(g,x,y,z,w=8.6){
  box(g,alloy,w,3.5,7,x,y+1.75,z,.9);
  box(g,black,w*.84,2.35,.2,x,y+1.75,z+3.47,.82);
  box(g,steel,w*.61,.51,.23,x,y+1.72,z+3.61,.17);
  range(7,(_,i)=>box(g,brass,.22,.4,.16,x+i*.61,y+1.78,z+3.73));
}
function jack(g,x,y,z){
  box(g,slate,9,10.5,13,x,y+5.25,z,.7);
  cyl(g,black,4.35,2,x,y+5.2,z+6.1,'z');
  cyl(g,steel,3.32,.16,x,y+5.2,z+7.1,'z');
  cyl(g,black,2.8,.2,x,y+5.2,z+7.16,'z');
  cyl(g,brass,.83,.3,x,y+5.2,z+7.25,'z');
}
function rj45(g,x,y,z){
  box(g,alloy,15.6,13,19,x,y+6.5,z,.45);
  box(g,black,12,8,.3,x,y+6,z+9.46);
  box(g,black,5.5,2,.3,x,y+10.55,z+9.44);
  range(8,(_,i)=>box(g,brass,.45,1.6,.22,x+i*1.24,y+2.97,z+9.62));
  for(const s of both)box(g,s>0?amber:green,2.7,1.42,.34,x+s*5.48,y+11.3,z+9.54);
}
function cap(g,x,y,z,r,h,c=slate){
  cyl(g,c,r,h,x,y+h/2,z);
  cyl(g,alloy,r*.91,.23,x,y+h+.06,z);
  for(const s of both)box(g,steel,.15,.13,r*1.24,x,y+h+.2,z).rotation.y=s*.71;
  box(g,light,r*.53,h*.92,.16,x,y+h/2,z+r*.985);
}
function bearing(g,x,y,z,r,h){
  cyl(g,alloy,r,h,x,y+h/2,z);cyl(g,steel,r*.83,.36,x,y+h,z);
  cyl(g,alloy,r*.55,.41,x,y+h+.1,z);cyl(g,black,r*.38,.46,x,y+h+.2,z);
  ring(g,slate,r*.69,.55,x,y+h+.35,z);
}
function eye(g,x,y,z,r){
  cyl(g,black,r,5,x,y,z,'z');cyl(g,steel,.84*r,.6,x,y,z+2.6,'z');
  cyl(g,glass,.76*r,.58,x,y,z+3,'z');ring(g,black,.56*r,r*.07,x,y,z+3.33,'z');
  ball(g,0x678cca,r*.13,x-r*.26,y+r*.27,z+3.36);
}
function structure(g,m,c){
  const {form:f,w,d}=m,h=Number(m.extra);
  if(f==='profile'||f==='din'){
    box(g,c,w,2.8,d,0,1.4,0);
    if(f==='profile'){
      for(const s of both){
        box(g,c,17,17,d,s*10,10,0,1);box(g,slate,5,1,d,s*10,18.4,0);
        for(const t of both)box(g,c,7,2,d,s*10+t*5.6,19,0,.35);
        cyl(g,black,3,.35,10*s,10,d/2,'z');
      }
    }else for(const s of both){
      box(g,c,2,8,d,12*s,4,0);box(g,c,6,2,d,14.5*s,8,0);
      range(8,(_,i)=>box(g,slate,5,.3,12,0,2.92,i*21,1));
    }
  }else if(f==='angle'||f==='motorbracket'){
    plate(g,c,w,d,3,0,1.5,0,3,both.map(s=>[s*w*.27,4,4,14]));
    const side=group(g,'',0,d*.5,-d*.5);
    side.rotation.x=PI/2;
    plate(side,c,w,d,3,0,0,0,3,f==='angle'?[[0,0,6,17]]:[[0,0,16],[-12,0,3],[12,0,3]]);
  }else if(f==='gusset'){
    const shape=new T.Shape();
    shape.moveTo(-w/2,-d/2);shape.lineTo(w/2,-d/2);shape.lineTo(-w/2,d/2);shape.closePath();
    for(const [x,z] of [[-19,-16],[-19,7],[6,-16]]){
      const hole=new T.Path();hole.absarc(x,z,3,0,tau);shape.holes.push(hole);
    }
    const geo=new T.ExtrudeGeometry(shape,{depth:3,bevelEnabled:false});geo.rotateX(-PI/2);mesh(g,geo,c,0,0,0);
  }else if(f==='plate'||f==='carbon'){
    const holes=[];for(const a of both)for(const b of both)holes.push([a*(w/2-8),b*(d/2-8),4.5],[a*w*.29,b*d*.32,4.2,20]);
    for(let i=-3;i<=3;i++)holes.push([i*12,0,5,33]);
    plate(g,f==='carbon'?matte:0x97cde2,w,d,h,0,h/2,0,8,holes);
  }else if(f==='roundplate'){
    cyl(g,c,w/2,h,0,h/2,0);ring(g,slate,w*.42,.7,0,h,0);
    range(24,i=>cyl(g,black,2,.2,cos(i*tau/24)*73,h,sin(i*tau/24)*73));
  }else if(f==='linear'){
    box(g,c,12,8,d,0,4,0,.55);range(8,(_,i)=>cyl(g,steel,1.8,.5,0,8,i*25));
    box(g,steel,27,9,41,0,12,0,.9);box(g,c,26,3,40,0,17.4,0,.45);
    for(const s of both){
      box(g,green,26,9,4,0,12.6,s*22,.85);
      for(const t of both)cyl(g,black,1.7,.6,10*s,19,12*t);
    }
  }else if(f==='lead'||f==='shaft'){
    cyl(g,c,4,d,0,11,0,'z');
    if(f==='lead'){
      range(72,(_,i)=>ring(g,steel,4,.42,0,11,i*2.8,'z'));
      cyl(g,brass,11,4,0,11,0,'z');cyl(g,brass,6,18,0,11,5,'z');
    }
  }else if(f==='coupler'||f==='damper'){
    cyl(g,f==='coupler'?c:black,w/2,h,0,h/2,0);
    if(f==='coupler'){
      range(7,(_,i)=>ring(g,steel,w*.5,.32,0,h*.5+i*1.3,0));
      cyl(g,slate,4,.3,0,h,0);bolt(g,0,h-4,w/2,2,'z');
    }else cyl(g,alloy,2.4,8,0,h+3,0);
  }else if(f==='bearing')bearing(g,0,0,0,w/2,h);
  else if(f==='pillow'){
    box(g,steel,w,6,d,0,3,0,.9);cyl(g,c,13,15,0,15,0,'z');
    const k=group(g,'',0,15,0);k.rotation.x=PI/2;bearing(k,0,0,0,11,8);
    for(const s of both)bolt(g,s*21,6,0);
  }else if(f==='screw'){
    cyl(g,c,1.5,h,0,h/2,0);range(12,(i)=>ring(g,steel,1.5,.12,0,i*.8+.4,0));
    cyl(g,c,2.8,3,0,h+1.5,0);cyl(g,black,1.5,.1,0,h+3,0,'y',1.5,6);
  }else if(f==='nut'||f==='washer'){
    const sh=new T.Shape(),n=f==='nut'?6:36;
    range(n,i=>sh[i?'lineTo':'moveTo'](cos(tau*i/n)*w/2,sin(tau*i/n)*w/2));
    sh.closePath();const hole=new T.Path();hole.absarc(0,0,1.59,0,tau);sh.holes.push(hole);
    const geo=new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false});geo.rotateX(-PI/2);mesh(g,geo,c,0,0,0);
  }else if(f==='horn'){
    box(g,c,w,2,d,0,1,0,1);cyl(g,c,5,5,0,2.5,0);
    for(const s of both)range(4,i=>cyl(g,steel,.8,.2,s*(7+i*3),2,0));
  }else if(f==='hinge'){
    for(const s of both)plate(g,c,17,30,2,10*s,1,0,2,[[0,8,3],[0,-8,3]]);
    cyl(g,steel,2.8,d,0,2.8,0,'z');range(3,(_,i)=>cyl(g,c,3.1,5,0,2.8,8*i,'z'));
  }else if(f==='linkage'){
    cyl(g,c,2,80,0,5,0,'z');for(const s of both){cyl(g,black,6,7,0,5,s*39);ball(g,c,4.8,0,5,s*39);}
  }
}

function power(g,m,c){
  const {w,d,form:f,extra}=m,r=w/2;
  if(f==='tyre'||f==='omniwheel'){
    const a=group(g,'axle'),R=d/2,omni=f==='omniwheel';
    cyl(a,tyre,R*.886,w*.94,0,0,0,'x');
    range(omni?12:24,(i)=>{
      const t=group(a);t.rotation.x=i*tau/(omni?12:24);
      if(omni){
        const roller=group(t,'',0,R*.87,0);roller.rotation.y=PI*.27;
        cyl(roller,steel,R*.067,w*.95,0,0,0,'x');
        for(const s of both)cyl(roller,black,R*.138,w*.17,s*w*.17,0,0,'x',R*.12);
      }else for(const s of both){
        const lug=box(t,black,w*.47,R*.123,R*.17,s*w*.224,R*.935,0,.6);
        lug.rotation.y=s*(i%2?-.18:.23);
      }
    });
    for(const s of both){
      const x=s*w*.474;
      ring(a,matte,R*.783,R*.055,x,0,0,'x');
      cyl(a,c,R*.651,1,x,0,0,'x');
      cyl(a,slate,R*.52,1.05,x+s*.2,0,0,'x');
      range(6,i=>{
        const t=group(a);t.rotation.x=i*PI/3;
        box(t,c,1.85,R*.43,R*.124,x+s*.35,R*.394,0,.36);
        bolt(t,x+s*1.2,R*.32,0,R*.044,'x',s);
      });
      cyl(a,c,R*.217,2.4,x+s*.33,0,0,'x');
      cyl(a,steel,R*.136,2.87,x+s*.36,0,0,'x',R*.136,6);
      cyl(a,black,R*.075,3,x+s*.4,0,0,'x');
    }
    return;
  }
  if(f==='beltloop'){
    for(const s of both){
      const path=new T.CatmullRomCurve3(Array.from({length:21},(_,i)=>{
        const k=i*PI/20;return new T.Vector3(r*.95*cos(k),0,s*(d*.5-r+r*.95*sin(k)));
      }));
      const arc=group(g,'',0,3,0);arc.scale.y=3.7;
      mesh(arc,new T.TubeGeometry(path,28,.87,8),black);
      box(g,black,1.8,6,d-w,s*(r-.85),3,0);
      range(floor((d-w)/2),(_,i)=>box(g,matte,1.1,5.95,1,s*(r-2),3,2*i));
    }return;
  }
  if(['pulley','spur','idler'].includes(f)){
    const s=group(g,'act'),H=f==='spur'?6:12;
    cyl(s,c,r*.78,H,0,H/2,0);
    range(+extra,i=>{
      const t=group(s);t.rotation.y=i*tau/+extra;
      box(t,c,r*.125,H*.96,r*.23,0,H/2,r*.872,.26);
    });
    if(f!=='spur')for(const y of [.6,H-.55])cyl(s,steel,r,1.1,0,y,0);
    if(f==='idler')bearing(s,0,H,0,4.7,1);
    else{
      cyl(s,alloy,r*.55,4.7,0,H+2.3,0);
      cyl(s,black,2.5,.24,0,H+4.7,0);bolt(s,0,H+2.3,r*.54,1.3,'z');
    }return;
  }
  if(f==='stepper'){
    const H=+extra;
    box(g,black,w,H-11,w,0,H/2,0,r*.16);
    for(const y of [3,H-3])box(g,c,w,6,w,0,y,0,r*.16);
    for(const a of both)for(const b of both)bolt(g,r*.773*a,H+.2,r*.773*b,2.3);
    cyl(g,steel,r*.52,2,0,H+1,0);
    const a=group(g,'act',0,H+1,0);
    cyl(a,alloy,r*.127,19,0,9.5,0);box(a,steel,1.8,13,1,0,12,r*.12);
    box(g,ivory,15,6,5,0,5,r+1,1);pins(g,4,0,8.1,r+1);
    text(g,m.name,0,H*.5,r+.01,w*.76,6,'front');return;
  }
  if(f==='bldc'||f==='step28'){
    const tiny=f==='step28',R=tiny?14:r,H=tiny?19:w*.65;
    cyl(g,tiny?c:slate,R,H*.76,0,H*.38,0);
    if(tiny){box(g,navy,18,H*.9,8,0,H*.45,-11,2);box(g,alloy,w,2.5,6,0,1.25,0,1.5);}
    const a=group(g,'act',0,H*.72,tiny?6:0);
    cyl(a,c,tiny?R*.3:R,H*.23,0,H*.13,0);
    if(!tiny)range(9,i=>{
      const b=group(a);b.rotation.y=i*tau/9;
      box(b,black,R*.27,.3,R*.5,0,H*.255,R*.56,1);
      box(b,copper,R*.16,.32,R*.4,0,H*.26,R*.56,1);
    });
    cyl(a,steel,R*.26,H*.34,0,H*.22,0);
    cyl(a,alloy,2.5,10,0,H*.4+4,0);box(a,steel,2,7,1,0,H*.4+5,2.23);
    return;
  }
  if(f==='ttmotor'){
    box(g,c,18,22,41,0,11,12,2);box(g,black,19,17,23,0,11,-14,2.2);
    box(g,alloy,18,15,23,0,11,-23,4);
    for(const z of [1,26])for(const s of both)bolt(g,s*9,17,z,1.71,'x',s);
    const a=group(g,'act',0,11,21);cyl(a,ivory,3.6,33,0,0,0,'x');box(a,white,34,5,5);
    return;
  }
  const gear=f==='gearmotor',H=gear?d*.37:3;
  cyl(g,alloy,r*.99,d-H-3,0,r,-H/2,'z');
  cyl(g,matte,r,3,0,r,-d/2+1.5,'z');
  cyl(g,gear&&w<15?brass:c,r,H,0,r,d/2-H/2,'z');
  for(const s of both){
    box(g,brass,2,1,5,s*.56*r,r,-d/2-2);
    bolt(g,s*r*.68,r,d/2,r*.12,'z');
  }
  const a=group(g,'act',0,r,d/2);
  cyl(a,steel,min(r*.48,4.2),11,0,0,5.5,'z');
  box(a,alloy,1,1.25,9,0,min(r*.48,4.2),6);
}
function actuator(g,m,c){
  const {w,d,form:f,extra}=m,r=w*.5;
  if(f.endsWith('servo')){
    const H=d*1.64;
    box(g,c,w,H,d,0,H/2,0,1.3);
    box(g,black,w+.3,2,d+.2,0,H*.76,0,.23);
    box(g,c,w+9,2.2,d,0,H*.66,0,.9);
    for(const s of both)cyl(g,steel,1.26,.36,s*(r+2.4),H*.66+1.1,0);
    text(g,m.kind.toUpperCase(),0,H*.38,d/2+.03,w*.81,H*.31,'front');
    const x=r-d/2;
    cyl(g,slate,d*.48,3,x,H+1.41,0);cyl(g,brass,d*.28,4,x,H+3.3,0);
    const a=group(g,'act',x,H+5,0);
    box(a,ivory,w*.94,2.1,5,0,1,0,1.3);cyl(a,ivory,4.8,2.8,0,1.1,0);
    range(floor(w*.145),(_,i)=>{for(const s of both)cyl(a,steel,.67,.15,s*(r*.6+i*2.73),2.1,0);});
    bolt(a,0,2.8,0,1.6);return;
  }
  if(f==='joint'){
    cyl(g,c,r,31,0,15.5,0);
    for(const y of [2,6,10,22,26])ring(g,black,r,.61,0,y,0);
    const a=group(g,'act',0,31,0);cyl(a,black,r*.96,5,0,2.5,0);
    cyl(a,steel,r*.68,3,0,6,0);bearing(a,0,7,0,13,4);
    range(12,i=>{const t=i*tau/12;bolt(a,31*cos(t),5,31*sin(t),2);});
    box(a,orange,3,1,9,0,5,31);return;
  }
  if(['piston','aircyl','solenoid'].includes(f)){
    const sol=f==='solenoid';
    if(f==='aircyl')box(g,alloy,w,w,d,0,r,0,4);
    else cyl(g,sol?copper:c,r,d,0,r,0,'z');
    for(const s of both){
      box(g,sol?alloy:slate,w,w,8,0,r,s*(d/2-4),3);
      for(const b of both){bolt(g,s*r*.76,r*(1+b*.76),d/2,1.72,'z');cyl(g,steel,1.8,d,s*r*.76,r*(1+b*.76),0,'z');}
    }
    cyl(g,steel,r*.6,5,0,r,d/2,'z');
    const a=group(g,'slider',0,r,d/2);
    cyl(a,alloy,r*.32,d-6,0,0,14-(d-6)*.5,'z');cyl(a,brass,r*.43,5,0,0,15,'z');
    return;
  }
  if(f==='claw'){
    box(g,c,w,29,d,0,14.5,0,3);box(g,steel,w,10,17,0,30,0,2);
    for(const s of both){
      const a=group(g,s>0?'slider':'mate',s*12,35,0);
      box(a,alloy,12,8,18,0,4,0,1);box(a,black,6,34,18,s*4,22,0,1);
      box(a,orange,3,16,16,s*.5,30,0,.7);bolt(a,0,8,0,2);
    }return;
  }
  if(f==='suction'){
    for(const y of [0,3,6,9])cyl(g,black,r-y,4,0,y+2,0,'y',r-y-3);
    cyl(g,brass,5,12,0,18,0,'y',5,6);ring(g,steel,5,1,0,23,0);return;
  }
  if(f==='fan'){
    const H=round(r*.48);box(g,c,w,H,w,0,H/2,0,2.4);cyl(g,black,r*.92,.44,0,H,0);
    for(const s of both)for(const i of both)bolt(g,s*r*.795,H,i*r*.795,r*.082);
    const a=group(g,'act',0,H,0);
    range(+extra,i=>{
      const b=group(a);b.rotation.y=i*tau/+extra;
      const blade=box(b,steel,r*.31,1.4,r*.68,0,1,r*.54,r*.104);blade.rotation.y=.25;blade.rotation.z=.26;
    });
    cyl(a,black,.37*r,3,0,1.5,0);cyl(a,alloy,.28*r,1,0,3.1,0);
    text(a,'DC',0,3.72,0,r*.4,r*.23,'top','#203142');return;
  }
  if(f==='valve'){
    box(g,brass,w,17,d,0,8.5,0,2);cyl(g,black,12,26,0,29,0);
    cyl(g,steel,7,8,0,45,0,'y',7,6);for(const i of both)cyl(g,brass,8.3,11,i*21,8,0,'x');
  }else{
    cyl(g,alloy,r,d*.7,0,r,-d*.14,'z');cyl(g,black,r,d*.34,0,r,d*.32,'z');
    for(const i of both)cyl(g,ivory,3,11,i*r*.56,r,d/2+5,'z');
    box(g,black,w,5,27,0,2.5,0,1);
  }
}


function substrate(g,c,w,d){
  const holes=[],u=min(w,d)>.1?min(3,min(w,d)*.152):.8;
  if(w>=13&&d>=13)for(const a of both)for(const b of both)holes.push([a*(w/2-u),b*(d/2-u),u*.69]);
  plate(g,c,w-.67,d-.67,1.6,0,.8,0,min(1.8,u*.57),holes);
  for(const [x,z,r] of holes)ring(g,brass,r*.7,.19,x,1.66,z);
}
function label(g,m,x,y,z,w,h=2.5){
  text(g,m.kind.toUpperCase().replace('STM32','STM'),x,y,z,w,h);
}
function lens(g,x,y,z,r){
  eye(g,x,y,z,r);group(g,'eye',x,y,z+4);group(g,'aim',x,y,z+104);
}
function sensors(g,m,c){
  const {w,d,form:f,extra}=m,r=w/2;
  if(f==='lidar'){
    cyl(g,c,r,17,0,8.5,0);
    for(const i of both)for(const j of both)bolt(g,r*.62*i,17,r*.62*j,r*.064);
    const a=group(g,'spinner',0,17,0),R=r*.78,H=r*.49;
    cyl(a,black,R,H,0,H/2,0);cyl(a,glass,R+.15,H*.48,0,H*.49,0);
    for(const i of both)box(a,slate,6,H,R*.75,i*R*.89,H/2,0,1);
    ring(a,orange,R*.95,1.43,0,H,0);
    cyl(a,c,R*.99,3.4,0,H+1.71,0);text(a,'LiDAR',0,H+3.5,0,R*1.5,R*.45);
    group(g,'laser',0,17+H*.47,0);return;
  }
  const signal=(y,z)=>{const n=group(g,'sonar',0,y,z);n.userData.maxRange=Number(extra.split(':')[1])/1000;};
  if(['sonar','cam','hqcam','tof','qtr'].includes(f)){
    const b=group(g,'',0,d/2,0);b.rotation.x=PI/2;substrate(b,c,w,d);
    if(f==='sonar'){
      for(const s of both){
        cyl(b,alloy,8,12,s*13,7.6,0);cyl(b,slate,7,.2,s*13,13.65,0);
        ring(b,steel,6.2,.6,s*13,13.85,0);
        range(6,(_,i)=>box(b,black,.47,.24,8,s*13+i*1.8,13.94,0));
      }
      pins(b,4,0,1.6,7.5);text(b,'US',0,1.7,-2,8,3);signal(d/2,14);
    }else if(f==='tof'){
      chip(b,0,1.6,0,7,4,'',2);
      for(const s of both)cyl(b,glass,1.1,.23,s*1.64,3.06,0);
      label(b,m,0,1.71,-5,w*.74,2.1);pins(b,5,0,1.6,d/2-2);signal(d/2,3.25);
    }else if(f==='qtr'){
      range(8,(_,i)=>{box(b,black,7,5,5,i*9,4,0,.5);for(const s of both)cyl(b,s>0?glass:alloy,1.26,.3,i*9+s*1.7,6.55,0);});
      pins(b,10,0,1.6,5.1);
    }else{
      const R=f==='hqcam'?13:min(7,w*.2);
      box(b,black,R*2.2,4,R*2.2,0,3.6,0,.5);
      cyl(b,slate,R,R*.82,0,5.4+R*.41,0);
      ring(b,steel,R,.41,0,4.9+R*.8,0);
      lens(g,0,d/2,7.5+R*.82,R);
      box(b,ivory,w*.58,3.1,3,0,3,d*.41,.32);
      if(d>30)label(b,m,0,1.7,-d*.34,w*.61);
    }
  }else if(['tfmini','sharp','uvc','depth'].includes(f)){
    const depth=f==='depth',H=depth?25:f==='uvc'?25:16;
    box(g,depth?alloy:c,w,H,d,0,H/2,0,H*.25);box(g,black,w-2,H-2,3,0,H/2,d/2,2.3);
    if(f==='uvc'||depth){
      lens(g,0,H/2,d/2+2,H*.36);
      if(depth)for(const s of both){eye(g,s*w*.363,H*.5,d/2+1,6.1);cyl(g,glass,2,.36,s*22,H*.5,d/2+1.53,'z');}
      box(g,slate,w*.56,5,d*.95,0,1.8,0,1);
    }else{
      for(const s of both)eye(g,s*r*.54,H*.5,d/2+1,6);
      signal(H*.5,d/2+4);
    }
    label(g,m,0,H+.08,0,w*.66,min(d*.4,4));
  }else if(f==='proximity'||f==='sonarprobe'){
    cyl(g,c,r,d,0,r,0,'z');cyl(g,black,r*.94,3,0,r,d/2,'z');cyl(g,glass,r*.63,1,0,r,d/2+1.6,'z');
    for(const s of both)cyl(g,steel,r*1.15,3.2,0,r,s*d*.3,'z',r*1.15,6);
    signal(r,d/2+2);
  }else{
    substrate(g,c,w,d);
    if(f==='pir'){
      ball(g,ivory,10,0,7,3);box(g,light,21,7,21,0,5.11,3,2);
      for(const y of [8,11,14])ring(g,white,Math.sqrt(100-(y-7)**2),.42,0,y,3);
    }else if(f==='laser'){
      cyl(g,brass,5.5,14,0,7,4,'z');cyl(g,red,2.55,.42,0,7,11.1,'z');
    }else{
      for(const s of both){cyl(g,s>0?black:0x8ab7de,2.55,8,s*3.4,4,d/2-2,'z');ball(g,s>0?glass:0xb8cddb,2.49,s*3.4,4,d/2+1.6);}
      chip(g,0,1.6,-6,5,6);trimmer(g,0,1.6,3);
      if(extra.startsWith('range:'))signal(4,d/2+4);
    }
    pins(g,3,0,1.6,-d/2+2);
  }
}
function button(g,x,y,z,s=4.5,c=black){
  box(g,steel,s,1.9,s,x,y+.95,z,.36);cyl(g,c,s*.318,1.12,x,y+2.25,z);
}
function radio(g,x,y,z,w,d,name){
  box(g,slate,w,.94,d,x,y+.47,z,.35);
  box(g,alloy,w*.93,2.7,d*.7,x,y+2.23,z+d*.131,.48);
  text(g,name,x,y+3.69,z+d*.12,w*.81,min(3,d*.38),'top','#303944');
  range(6,(i,j)=>{
    box(g,brass,.49,.1,d*.151,x+w*.133*j,y+1,z-.35*d);
    if(i<5)box(g,brass,w*.133,.11,.55,x+w*.133*(j+.5),y+1,z-d*(i%2?.412:.281));
  });
}
function sink(g,x,y,z,w,d,h,c=matte){
  box(g,c,w,2,d,x,y+1,z);
  const n=max(3,round(w/3));range(n,(_,i)=>box(g,c,w/n*.45,h,d,x+i*w/n,y+h/2,z,.27));
}
function control(g,m,c){
  const {w,d,form:f,extra,kind}=m,r=w/2,D=d/2;
  substrate(g,c,w,d);
  if(['sbc','compute','zero','jetson'].includes(f)){
    if(f!=='compute')for(const i of both)pins(g,20,-r+32,1.6,-D+3+i*1.27);
    if(f==='sbc'||f==='jetson'){
      rj45(g,r-9,1.6,D-8);
      for(const i of [1,2]){
        const x=r-10-17*i;box(g,alloy,14.2,15.3,17,x,9.2,D-7,.5);
        for(const y of [6,12.8]){
          box(g,black,12.7,5.28,.38,x,y,D+1.65);
          box(g,i===1?blue:steel,11.4,1.56,.42,x,y+.7,D+1.84);
        }
      }
      if(f==='jetson'){
        box(g,pcb,w*.69,3,d*.55,-4,5,-5,2);
        sink(g,-4,6.5,-5,w*.6,d*.5,16,black);
        jack(g,-r+7,1.6,D-6);
      }else{
        chip(g,-18,1.6,0,15,15,'BCM',8,true);chip(g,4,1.6,0,12,15,'RAM');
        chip(g,24,1.6,-5,12,12,'RP1',6,true);
      }
    }else{
      chip(g,-8,1.6,1,12,12,extra,6,true);
      radio(g,11,1.6,0,13,13,'RF');
    }
    if(f!=='compute')usb(g,-r+16,1.6,D-2);
    if(f==='zero')usb(g,r-15,1.6,D-2);
    text(g,extra,-r+8,1.71,f==='jetson'?D*.46:0,11,3);
  }else if(f==='uno'){
    for(const i of both)pins(g,floor((w-19)/2.54),4,1.6,i*(D-3.9),2.54,false,'female');
    jack(g,-r+6,1.6,9);usb(g,-r+7,1.6,-12,11);
    if(kind==='uno')chip(g,7,1.6,7,29,8,'ATMEGA328P',5);
    else chip(g,6,1.6,5,16,16,extra,10,true);
    for(const i of both)cap(g,-r+18,1.6,8+i*4.1,3,6);
    text(g,extra,5,1.69,-11,30,7);button(g,r-7,1.6,4,5,red);pins(g,3,r-8,1.6,-10);
  }else if(f==='discovery'){
    box(g,white,w-8,.11,.83,0,1.65,-D+29);usb(g,0,1.6,D-2);
    chip(g,0,1.6,-D+15,10,10,'LINK',8,true);chip(g,0,1.6,5,15,15,extra,10,true);
    for(const i of both){pins(g,24,i*(r-3),1.6,14,2.54,true);button(g,i*13,1.6,27,7,i>0?blue:black);}
    text(g,'STM32',0,1.73,-11,28,6);text(g,extra,0,1.72,36,19,3.6);
    range(6,(i,j)=>box(g,[red,aqua,amber,green][i%4],2,1,2.8,j*4,2.1,19));
    if(kind==='stm32l475')radio(g,-19,1.6,-D+14,14,17,'BLE');
  }else if(f==='dipboard'){
    chip(g,0,1.6,0,15,46,extra,20);pins(g,20,-16,1.6,0,2.54,true);
    pins(g,20,16,1.6,0,2.54,true);usb(g,0,1.6,D-3);
  }else if(f==='esp'){
    radio(g,0,1.6,-D+min(w*.6,12),min(17,w*.68),min(d*.62,23),extra);
    if(kind==='esp01')for(const i of both)pins(g,4,0,1.6,8+i*1.27);
    else{
      if(d>32)chip(g,0,1.6,D-13,5,6,'USB');
      usb(g,0,1.6,D-2.5);
      for(const i of both)pins(g,floor((d-3)/2.54),i*(r-1.5),1.6,0,2.54,true);
    }
  }else{
    for(const i of both)pins(g,floor((d-2)/2.54),i*(r-1.7),1.6,0,2.54,true);
    const R=min(w*.435,16);chip(g,0,1.6,0,R,R,extra,R>10?12:7,true);
    usb(g,0,1.6,D-2.55);
    if(kind==='picoW')radio(g,0,1.6,-D+8,13,13,'WIFI');
    else{
      button(g,0,1.6,-D*.47,4.6);
      box(g,alloy,w*.34,2.1,3,0,2.66,D*.47,1);
      if(f==='pill')pins(g,4,0,1.6,-D+2);
      text(g,extra,0,1.68,-D*.72,w*.7,min(d*.09,3));
    }
    box(g,aqua,1.6,1,2.5,-w*.28,2.1,D*.61);
    if(w>34){pins(g,7,-13,1.6,-19,2.54,true);pins(g,7,13,1.6,-19,2.54,true);button(g,13,1.6,19,5,blue);button(g,-13,1.6,19,5,red);}
  }
}


function trimmer(g,x,y,z){
  box(g,blue,6,4,5,x,y+2,z,.4);
  cyl(g,brass,1.94,1.9,x,y+4.9,z);
  box(g,slate,.41,.12,2.9,x,y+5.9,z).rotation.y=.68;
}
function sensorBoard(g,m,c){
  const {w,d,kind,form:f,pins:P}=m,r=w/2,D=d/2;
  const n=min(P.length,floor(w/2.54)),s=min(w,d);
  if(f==='dht'){
    box(g,c,w,d,7,0,D+3,0,1);pins(g,4,0,0,0);
    for(const a of both)range(7,(_,i)=>box(g,slate,r*.72,d*.065,.23,a*r*.44,D+2+i*d*.103,3.49,.11));
    box(g,c,w*.58,4,6,0,d+4,0,1.4);cyl(g,black,1,.14,0,d+4,3.04,'z');
    return;
  }
  if(f==='disk'){
    cyl(g,black,r,2,0,1,0);range(20,i=>{const a=group(g);a.rotation.y=i*tau/20;box(a,ivory,1.5,.11,6,0,2,r*.7);});
    bearing(g,0,2,0,4.4,3);return;
  }
  if(f==='strain'){
    box(g,alloy,w,w,d,0,r,0,1);
    for(const i of both){for(const t of both)cyl(g,steel,2.3,.28,0,w,t*(D-9+i*4));cyl(g,slate,4,w+.12,0,r,i*4,'x');}
    box(g,white,w*.9,.5,24,0,w,0);text(g,'5 kg',0,w+.34,0,w*.8,3.5,'top','#192334');return;
  }
  if(f==='film'){
    box(g,slate,w*.33,.67,d-8,0,.35,-1);for(const i of both)box(g,brass,1,.32,d-10,i*1.44,.77,-1);
    cyl(g,steel,r,1.08,0,.58,D-r);cyl(g,matte,r*.83,.36,0,1.25,D-r);
    return;
  }
  substrate(g,c,w,d);
  if(f==='wet'||f==='soil'){
    for(let i=0;i<10;i++)box(g,f==='wet'?copper:brass,w*.051,.16,d*.65,(i-4.5)*w*.086,1.65,d*.111+(i%2?1:-1));
    box(g,white,w*.9,.16,.73,0,1.68,-D+15);chip(g,0,1.6,-D+9,5,5,'',3);
  }else if(['env','pdm','lux','imu','color','magnet'].includes(f)){
    const R=min(s*.34,6.4);
    if(f==='env'||f==='pdm'){
      box(g,black,R,1.36,R,0,2.28,.1,.34);box(g,alloy,R*.88,.51,R*.88,0,3.2,.1,.18);
      cyl(g,black,R*.11,.1,R*.17,3.53,0);
    }else if(f==='color'||f==='lux'){
      chip(g,0,1.6,0,R,R,'',3);box(g,glass,R*.64,.45,R*.64,0,1.77+max(.85,R*.2),0,.18);
      if(f==='color')for(const i of both)box(g,ivory,2.5,1.4,2.5,i*(R*.5+3),2.31,0);
    }else{
      chip(g,0,1.6,0,R,R,'',3,true);
      if(f==='magnet')ring(g,white,R*.95,.15,0,1.72,0);
      else{box(g,white,3,.12,.27,-r+2.6,1.7,2.5);box(g,white,.27,.12,3,-r+1.24,1.7,1.14);}
    }
    range(3,(_,i)=>box(g,ivory,1,.53,.73,r-1.5,1.94,i*1.74));
    label(g,m,0,1.72,D-2.66,w*.63,min(d*.14,2.74));
  }else if(f==='thermopile'||f==='mic'){
    const R=r*.67;cap(g,0,1.6,d*.16,R,f==='mic'?6:8,alloy);
    cyl(g,f==='mic'?black:glass,R*.69,.56,0,f==='mic'?7.91:9.91,d*.16);
    if(f==='mic')trimmer(g,0,1.6,-D+9);
  }else if(f==='thermocouple'||f==='bridge'){
    terminal(g,f==='bridge'?4:2,0,1.6,D-3.4,4.2);chip(g,0,1.6,f==='bridge'?0:-1,6,6,'',5);
  }else if(f==='gas'){
    cyl(g,slate,r*.89,5,0,4.1,5);cyl(g,alloy,r*.8,9,0,11,5);
    for(let i=0;i<9;i++)ring(g,steel,r*.81,.25,0,7+.98*i,5);
    range(10,(_,i)=>{const a=2*Math.sqrt(7.8**2-(i*1.5)**2);box(g,matte,.35,.21,a,i*1.5,15.54,5);box(g,matte,a,.2,.35,0,15.54,5+i*1.5);});
    trimmer(g,0,1.6,-9);
  }else if(f==='co2'){
    box(g,brass,w*.94,15,d*.76,0,9.1,2,1.84);text(g,'CO2',0,16.8,2,16,5,'top','#273547');
    for(const i of both)box(g,white,4,11,9,i*14.3,10,2,1);
  }else if(f==='gps'){
    const a=min(w*.77,d*.69);
    box(g,alloy,a,5,a,0,4.1,2,1);box(g,ivory,a*.89,2,a*.89,0,7.4,2,.73);
    box(g,0xd48e72,a*.72,.36,a*.72,0,8.56,2,.11);cyl(g,steel,1.52,.9,0,9,2);
    label(g,m,0,1.68,-D+6,w*.63);
  }else if(f==='slot'){
    for(const i of both)box(g,black,4,11,7,i*4.6,7,D-4,.31);
    box(g,black,12,3,7,0,3,D-4);chip(g,0,1.6,-5,5,6);
  }else if(f==='spring'){
    cyl(g,navy,3.3,16,0,5,6,'z');cyl(g,steel,3.4,2,0,5,13,'z');trimmer(g,0,1.6,-7);
  }else if(f==='flame'){
    chip(g,0,1.6,-5,5,6);trimmer(g,0,1.6,3);cyl(g,black,2.55,8,0,5,D,'z');ball(g,glass,2.48,0,5,D+3);
  }
  if(n)pins(g,n,0,1.6,2-D);
}
function supply(g,m,c){
  const {w,d,form:f,extra}=m,r=w/2,D=d/2;
  if(f==='cell'||f==='holder'){
    const N=Number(extra);
    if(f==='holder'){
      box(g,black,w,3,d,0,1.5,0,1);
      for(const s of both)box(g,matte,w,17,5,0,8.5,s*(D-2.5),1);
    }
    range(N,(i,j)=>{
      const a=group(g,'',j*19.3,f==='holder'?12:9.3,0);a.rotation.y=i%2?PI:0;
      cyl(a,c,9.3,64.5,0,0,0,'z');cyl(a,steel,8,.64,0,0,-32,'z');cyl(a,alloy,4.56,1,0,0,32.5,'z');
      ring(a,ivory,6.43,1.43,0,0,32,'z');text(a,'+',0,9.49,22,5.2,5.1);
      text(a,'3.7 V',0,9.47,0,12,4);
    });
  }else if(f==='lipo'){
    const H=Number(extra)*8.5;
    range(+extra,(i)=>box(g,c,w,8.5,d,0,i*8.5+4.25,0,1.87));
    for(const s of both){box(g,black,w+.7,H+.76,16,0,H/2,s*(D-9),1.4);cable(g,s>0?red:black,1.35,[[s*6,8,D],[s*8,6,D+9],[s*4,6,D+18]]);}
    box(g,amber,16,9,11,0,6,D+22,1.1);text(g,extra+'S LiPo',0,H+.1,0,w*.81,7);
  }else if(f==='nine'){
    box(g,c,w,47,d,0,23.5,0,1.9);box(g,amber,w+.32,13,d+.3,0,39,0,1.78);
    for(const s of both)cyl(g,alloy,s>0?2.9:4.3,3.47,s*6.14,48.45,0,'y',s>0?2.9:4.3,s>0?20:6);
    text(g,'9 V',0,23,D+.07,18,8,'front');
  }else if(f==='coin'){
    cyl(g,black,r,5,0,2.5,0);cyl(g,alloy,10,2,0,5,0);text(g,'CR2032',0,6.1,2,15,3,'top','#222831');
    box(g,steel,6,1,9,0,6.43,-7);
  }else if(f==='solar'){
    box(g,alloy,w,4,d,0,2,0,1);
    range(4,(_,i)=>range(6,(_,j)=>{box(g,0x0e2447,13,.91,15,j*14.4,4.45,i*16.5,1);box(g,steel,.28,1,15,j*14.4,4.45,i*16.5);}));
  }else if(f==='supercap')cap(g,0,0,0,10,43,green);
}
function relay(g,x,y,z,c=navy){
  box(g,c,15,15,19,x,y+7.5,z,1.03);text(g,'RELAY',x,y+15.1,z-2,13,3);
  text(g,'NO  C  NC',x,y+15.1,z+2,13,2);
}
function driver(g,m,c){
  const {w,d,form:f,kind,extra}=m,r=w/2,D=d/2;
  if(f==='solidrelay'){
    box(g,alloy,w,4,d,0,2,0,2);box(g,ivory,w-2,24,d-3,0,16,0,2);
    for(const s of both)for(const t of both)bolt(g,s*11,28,t*19,4);
    text(g,'SSR',0,28.15,-3,25,8,'top','#283448');text(g,'INPUT',0,28.14,6,21,4,'top','#ce342c');return;
  }
  if(f==='esc'){
    box(g,c,w,12,d,0,6,0,3);
    text(g,'ESC 30A',0,12.1,0,21,5);range(3,(_,i)=>{cyl(g,black,1.6,18,i*7,5,D+9,'z');cyl(g,brass,2,6,i*7,5,D+20,'z');});
    for(const i of both)cyl(g,i>0?red:black,2,18,i*6,6,-D-9,'z');return;
  }
  substrate(g,c,w,d);
  if(f==='hbridge'){
    sink(g,0,1.6,-6,w*.61,16,21,black);
    for(const i of both)cap(g,i*(r-5),1.6,5,3.9,9);
    terminal(g,3,-9,1.6,D-4,5,navy);terminal(g,3,9,1.6,D-4,5,navy);pins(g,8,0,1.6,-D+3);
  }else if(f==='relay'){
    range(+extra,(_,i)=>{
      relay(g,i*17.4,1.6,1);
      terminal(g,3,i*17.4,1.6,D-4,5.05);
      chip(g,i*17.4,1.6,-D+7,5,4,'',2);
    });pins(g,2+Number(extra),0,1.6,2-D);
  }else if(f==='servobus'){
    range(3,(i)=>pins(g,16*1,0,1.6,D-2-2.54*i,2.54,false));
    terminal(g,2,0,1.6,-D+4);chip(g,-15,1.6,-5,10,7,'PWM',5);
    cap(g,14,1.6,-6,4,10);
    for(const i of both)pins(g,6,i*(r-2),1.6,-1,2.54,true);
  }else if(['miniH','stepdrv','isolate','foc','uln'].includes(f)){
    for(const s of both)pins(g,min(10,floor(d/2.54)),s*(r-1.59),1.6,0,2.54,true);
    if(f==='isolate')range(4,(_,i)=>chip(g,0,1.6,i*9,7,6,'',2));
    else if(f==='foc'){
      range(3,(_,i)=>chip(g,i*11,1.6,-5,7,7,'',4));terminal(g,5,0,1.6,D-4);
    }else if(f==='uln'){
      chip(g,-5,1.6,-3,8,19,'ULN',8);box(g,ivory,7,7,15,9,5,0,.5);pins(g,5,9,2,0,2.54,true);
      range(4,(_,j)=>box(g,red,2,2,3,j*4,2.55,11));
    }else{
      chip(g,0,1.6,-2,7,7,kind.toUpperCase(),5,true);
      if(f==='stepdrv'){sink(g,0,3,-3,7,8,4.7,kind==='tmc2209'?blue:alloy);trimmer(g,0,1.6,5.8);}
      else range(3,(_,i)=>box(g,ivory,1,.69,2,i*2.75,2,5.1));
    }
  }else if(['buck','boost'].includes(f)){
    const R=min(6,r*.52);
    box(g,matte,R*2,5.6,R*2,0,4.4,0,1.24);cyl(g,steel,R*.7,.4,0,7.27,0);
    text(g,'330',0,7.57,0,7,2.9);trimmer(g,-r*.38,1.6,D-4);chip(g,r*.15,1.6,-D+5,6,6,kind.toUpperCase(),4);
    if(d>29)for(const i of both)cap(g,i*(r-4.3),1.6,i*(D-8),3.4,8);
  }else if(f==='charger'||f==='ldo'){
    if(f==='charger')usb(g,0,1.6,D-2);
    chip(g,0,1.6,0,5.2,6,'',f==='ldo'?3:4);pins(g,f==='ldo'?3:4,0,1.6,-D+2.1);
    if(f==='ldo')cap(g,0,1.6,7,2.83,6);
    else for(const i of both)box(g,i>0?red:aqua,1.54,1,2.4,i*(r-1.7),2.1,2);
  }else if(f==='bms'){
    range(4,(_,i)=>range(2,(_,j)=>chip(g,i*9.5,1.6,j*9-8,6,6,'',4)));
    chip(g,0,1.6,10,10,7,'BMS');terminal(g,6,0,1.6,D-4);
  }else if(f==='mb102'){
    jack(g,-r+8,1.6,D-5);usb(g,r-9,1.6,D-2);button(g,0,1.6,6,9);
    for(const i of both){chip(g,i*12,1.6,-7,7,6,'LDO',3);pins(g,4,i*(r-7),1.6,-D+2);}
  }else{
    terminal(g,2,0,1.6,D-4);pins(g,min(5,m.pins.length),0,1.6,2-D);
    if(f==='mosboard')sink(g,0,1.6,-3,14,11,11,black);
    else{
      chip(g,0,1.6,-1,w>20?8:4.4,4,'',3);
      if(w>18)box(g,alloy,3,2,6,-r+3,2.6,-2,.25);
      if(d>26)label(g,m,0,1.72,-D+6,w*.7);
    }
  }
}


function serial(g,m,c){
  const {w,d,kind,form:f,pins:P}=m,r=w/2,D=d/2;
  if(f==='db9'&&kind==='db9'){
    box(g,steel,w,13,12,0,6.5,0,1.6);box(g,navy,19,10,16,0,6.5,4,2.5);
    for(const s of both){cyl(g,alloy,3.1,9,s*12.7,6.5,6,'z',3.1,6);cyl(g,slate,1.37,.33,s*12.7,6.5,10.6,'z');}
    for(const i of [0,1])range(i?4:5,(_,j)=>cyl(g,brass,.57,4,j*3,5+i*3,12,'z'));return;
  }
  if(f==='debug'){
    box(g,c,w,11,d-12,0,5.5,-4,2);
    box(g,alloy,12,4,15,0,6,D-7,.44);box(g,black,10.5,2,.24,0,5.8,D+.5);
    pins(g,min(floor(w/2.54)-1,6),0,8,-D+2.7);
    label(g,m,0,11.09,0,w*.8,4);
    box(g,aqua,2,1,2,0,11.2,7);return;
  }
  substrate(g,c,w,d);
  if(f==='db9'){
    const b=group(g,'',0,1.6,D-12);serial(b,{...m,kind:'db9'},c);
    chip(g,0,1.6,-9,10,11,'MAX',8);
  }else if(['radio','lora','modem'].includes(f)){
    radio(g,0,1.6,4,min(w*.83,33),min(d*.65,32),kind.toUpperCase());
    if(f==='lora'||f==='modem')cyl(g,brass,3.25,7,r-4.5,4.94,D-4);
    if(f==='modem'){usb(g,-11,1.6,D-3);chip(g,10,1.6,-18,9,11,'SIM',4);}
  }else if(f==='lan'){
    rj45(g,0,1.6,D-8);chip(g,0,1.6,-8,10,10,kind.toUpperCase(),7,true);box(g,steel,8,3,3,0,3,-16,1);
  }else if(f==='serialbus'){
    terminal(g,2,0,1.6,D-3.5);chip(g,0,1.6,-2,6,min(12,d*.3),kind.toUpperCase(),5);
    if(kind==='mcp2515')box(g,alloy,4,3,10,8,3.1,-4,1.3);
  }else if(f==='uart'){
    usb(g,0,1.6,D-2.3);chip(g,0,1.6,0,7,12,kind.toUpperCase(),7);for(const s of both)box(g,s>0?red:aqua,2,1,1.5,s*2,2.1,-10);
  }else if(f==='rfid'){
    range(5,i=>{
      const a=w/2-2.5-i*1.11,b=d*.27-i*1.11;
      for(const s of both){box(g,brass,a*2,.12,.5,0,1.67,d*.17+s*b);box(g,brass,.5,.12,b*2,s*a,1.67,d*.17);}
    });
    chip(g,0,1.6,-d*.24,7,7,'RFID',4,true);label(g,m,0,1.71,d*.18,w*.6,5);
  }else if(f==='sd'){
    box(g,alloy,16,3.2,16,0,3.2,D-8,.41);box(g,black,13,1.1,10,0,3,D-3);
    range(8,(_,i)=>box(g,brass,.58,.33,4,i*1.62,1.86,D-18));chip(g,0,1.6,-10,6,7);
  }else if(f==='rtc'){
    cyl(g,black,10,4,0,3.6,7);cyl(g,alloy,9,2,0,6.1,7);text(g,'RTC',0,7.21,7,14,4,'top','#1d2736');chip(g,0,1.6,-8,9,7,'',5);
  }else{
    chip(g,0,1.6,-1,w*.4,min(15,d*.45),kind.toUpperCase(),f==='memory'?4:8);
    if(f==='memory')label(g,m,0,1.72,D-4,w*.72);
    else pins(g,floor(w/2.54),0,1.6,D-2.3);
  }
  pins(g,min(P.length,floor(w/2.54)),0,1.6,2-D);
}
function pixel(g,x,y,z,i){
  box(g,ivory,4.9,1.56,4.9,x,y+.78,z,.38);cyl(g,[red,orange,amber,aqua,blue,0xab49e2][i%6],1.95,.43,x,y+1.6,z);
}
function display(g,m,c){
  const {w,d,form:f,extra,kind}=m,r=w/2,D=d/2;
  if(f==='led'||f==='rgb'){
    leads(g,f==='rgb'?4:2,1.6);cyl(g,c,r,3.65,0,6,0);ball(g,c,r,0,7.7,0);cyl(g,c,r+.32,1.1,0,4,0);
    if(f==='rgb')range(3,(i,j)=>box(g,[red,aqua,blue][i],1.45,2,.27,j*1.5,6,2.73));
  }else if(f==='ledring'){
    plate(g,c,w-.7,w-.7,1.8,0,.9,0,w*.488,[[0,0,w*.57]]);
    range(+extra,i=>pixel(g,r*.798*cos(tau*i/+extra),1.8,r*.798*sin(tau*i/+extra),i));
  }else if(f==='pixel'||f==='strip'){
    substrate(g,c,w,d);range(+extra,(i,j)=>pixel(g,j*7.7,1.6,0,i));
  }else if(f==='bar'){
    box(g,ivory,w,7,d,0,3.5,0,.5);range(10,(i,j)=>box(g,i<6?green:i<8?amber:red,1.74,.24,7,j*2.46,7,0));
  }else if(f==='buzzer'){
    leads(g,2,5);cyl(g,black,r,8,0,7,0);cyl(g,steel,r*.3,.17,0,11,0);cyl(g,black,r*.24,.18,0,11.1,0);text(g,extra==='1'?'+':'~',0,11.1,-3.13,3,2);
  }else if(f==='speaker'){
    cyl(g,steel,r,6,0,3,0);cyl(g,black,r*.94,2.1,0,7,0);ring(g,matte,r*.79,1.7,0,8,0);ball(g,slate,5,0,7,0);
  }else if(f==='digits'){
    box(g,black,w,8,d,0,4,0,.4);range(+extra,(i,j)=>{
      const x=j*9.8;
      for(const s of both)for(const t of both)box(g,red,1.1,.39,5.6,x+s*3.07,8,t*3.6,.34);
      for(const k of [-7,0,7])box(g,red,5.1,.39,1.2,x,8,k,.39);
      cyl(g,aqua,.6,.4,x+4.14,8,7);
    });
  }else if(f==='matrix'){
    substrate(g,c,w,d);box(g,black,w,9,w,0,6.1,7,.4);
    range(8,(i,u)=>range(8,(j,v)=>cyl(g,Math.abs(i-3)<2||Math.abs(j-4)<2?red:0x66222d,1.54,.43,3.94*u,10.7,7+3.94*v)));
    chip(g,0,1.6,-16,21,8,'MAX7219');pins(g,5,0,1.6,1.9-D);
  }else if(f==='amplifier'){
    substrate(g,c,w,d);chip(g,0,1.6,-2,7,7,'AMP');terminal(g,2,0,1.6,D-3.61);pins(g,5,0,1.6,2-D);
  }else{
    const H=f==='lcd'?9:f==='hmi'?18:4.5;
    const e=f==='epaper',round=f==='roundscreen',W=w*.89,L=d*.63,Z=d*.061;
    if(f==='hmi')box(g,slate,w,H,d,0,H/2,0,4);
    else{substrate(g,c,w,d);pins(g,min(floor(w/2.54),m.pins.length),0,1.6,-D+1.78);}
    if(round){
      cyl(g,black,w*.435,H,0,H/2+1.6,Z);cyl(g,glass,w*.4,.32,0,H+1.62,Z);
      ring(g,aqua,w*.293,.84,0,H+1.96,Z);text(g,'62%',0,H+2.14,Z,w*.48,5);
    }else{
      box(g,black,W,H,L+1.5,0,H/2+1.6,Z,.78);box(g,e?ivory:f==='lcd'?navy:glass,W*.93,.33,L*.88,0,H+1.62,Z,.25);
      text(g,f==='hmi'?'LINE 01':extra,0,H+1.93,Z-L*.13,W*.74,L*.37,'top',e?'#15212e':'#9decf7');
      range(12,(i,j)=>box(g,e?black:i<9?aqua:steel,W*.052,.22,L*.097,j*W*.066,H+1.88,Z+L*.214));
    }
  }
}
function leads(g,n=2,pitch=2.54,h=5){
  range(n,(_,j)=>box(g,alloy,.53,h,.45,j*pitch,h/2,0));
}
function inputs(g,m,c){
  const {w,d,form:f}=m,r=w/2,D=d/2;
  if(f==='key'||f==='tact'){
    for(const i of both)for(const j of both)box(g,alloy,1,4,.56,i*r,2,j*d*.32);
    box(g,black,w,3,d,0,4,0,1);box(g,alloy,w*.96,.6,d*.96,0,5.6,0,.56);
    cyl(g,f==='key'?red:c,r*.63,f==='key'?6:3,0,f==='key'?8.5:7.2,0);
  }else if(f==='reed'){
    cyl(g,green,1.65,15,0,2,0,'x');cyl(g,alloy,.45,w,0,2,0,'x');
  }else if(f==='limit'){
    box(g,black,w,11,d,0,7,0,.63);leads(g,3,6,4);
    for(const s of both)cyl(g,steel,1.5,d+.3,s*5.1,6,0,'z');
    button(g,4,12,0,4,red);box(g,steel,24,1,4,1,15,0).rotation.z=.205;
    cyl(g,alloy,2.5,5,12,18,0,'z');
  }else if(f==='irrecv'||f==='tilt'){
    leads(g,f==='tilt'?2:3,1.95,7);
    if(f==='tilt')cyl(g,steel,r,11,0,10,0);else{box(g,black,w,8,d,0,9,0,1);ball(g,glass,2.6,0,10,2);}
  }else if(['switch','rocker','toggle','dip4'].includes(f)){
    leads(g,3,3);box(g,f==='dip4'?red:black,w,7,d,0,7,0,.78);
    if(f==='rocker'){box(g,red,w*.76,4,d*.73,0,12,0,.88).rotation.z=.21;text(g,'I',5,15,0,6,6);}
    if(f==='toggle'){cyl(g,steel,3.8,4,0,12,0,'y',3.8,6);cyl(g,alloy,1.52,13,2,18,0).rotation.z=-.32;}
    if(f==='switch'){box(g,alloy,w+.1,.91,d,0,10,0);box(g,black,4,5,3,3,12.5,0,.36);}
    if(f==='dip4')range(4,(i,j)=>{box(g,matte,2,.41,7,j*2.58,10.51,0);box(g,ivory,1.88,2.16,3,j*2.58,11,i%2?2:-2);});
  }else if(f==='trimmer'){leads(g,3);trimmer(g,0,4.6,0);}
  else if(f==='fader'){
    box(g,alloy,w,7,d,0,3.5,0,.93);box(g,black,4,.63,d-5,0,7,0);
    box(g,steel,3,9,3,0,11,5);box(g,black,17,6,9,0,17,5,1);box(g,white,15,.42,1,0,20,5);
  }else if(['knob','pot','encoder','joystick'].includes(f)){
    const pcb=f==='joystick'||f==='encoder',Y=pcb?1.6:3;
    if(pcb){substrate(g,c,w,d);pins(g,5,0,1.6,-D+2);}else leads(g,3,4,4);
    box(g,alloy,w*.77,8,w*.73,0,Y+4,2,1);
    if(f==='joystick'){
      for(const i of both)box(g,navy,5,9,13,i*9,Y+6,2,1);
      cyl(g,black,4,15,0,Y+14,2);ball(g,slate,10,0,Y+20,2);cyl(g,black,11,4,0,Y+25,2);
      ring(g,matte,9,1,0,Y+27,2);
    }else{
      cyl(g,steel,5.3,5,0,Y+10,2,'y',5.3,6);cyl(g,alloy,3.15,12,0,Y+18,2);
      range(15,i=>cyl(g,steel,.27,9,3.11*cos(i*tau/15),Y+19,2+3.11*sin(i*tau/15)));
    }
  }else if(f==='keypad'){
    box(g,slate,w,2,d,0,1,0,3);
    range(4,(i,u)=>range(4,(j,v)=>{
      box(g,i===3||j===3?orange:navy,15,2.5,16,u*16.75,2.9,v*18.35,2);
      text(g,'123A456B789C*0#D'[j*4+i],u*16.75,4.21,v*18.35,9,8);
    }));
  }else{
    substrate(g,c,w,d);pins(g,min(6,m.pins.length),0,1.6,2-D);
    if(f==='touch'){ring(g,brass,3.44,.54,0,1.81,1.5);text(g,'T',0,1.73,1.5,4,4);}
    else{chip(g,0,1.6,0,8,7,'',5,true);range(8,(_,j)=>cyl(g,brass,w/22,.32,j*w*.114,1.76,D-2));}
  }
}


function discrete(g,m,c){
  const {w,d,form:f,kind,extra}=m,r=w/2;
  if(f==='res'||f==='diode'||f==='fuse'){
    const R=d/2,L=w*.53; cyl(g,alloy,.31,w,0,R,0,'x');
    if(f==='res'){
      cyl(g,ivory,R*.91,L,0,R,0,'x');
      for(const s of both)cyl(g,ivory,R,L*.2,s*L*.411,R,0,'x');
      const colors=[black,0x8b452d,red,orange,0xf8c730,green,navy,0x7f3bbb,steel,white,brass];
      const n=Number(extra),p=floor(Math.log10(n))-1,b=round(n/(10**p));
      [floor(b/10),b%10,p,10].forEach((band,i)=>cyl(g,colors[band],R*1.036,.63,[-.38,-.2,-.02,.35][i]*L,R,0,'x'));
    }else if(f==='diode'){
      cyl(g,['d4148','zener'].includes(kind)?copper:black,R,L,0,R,0,'x');
      cyl(g,white,R+.04,L*.127,L*.287,R,0,'x');
    }else{
      cyl(g,0xbacece,R,w*.8,0,R,0,'x');for(const s of both)cyl(g,alloy,R+.2,w*.21,s*r*.79,R,0,'x');
    }return;
  }
  if(f==='dip'){
    const n=Number(extra)/2;
    box(g,black,w-3,4,d-.67,0,5.2,0,.7);
    for(const s of both)range(n,(_,i)=>{
      const z=i*(d-.43)/n;box(g,alloy,1.94,.47,1,s*(r-.97),4.76,z);box(g,alloy,.41,5,1,s*(r-.2),2.5,z);
    });cyl(g,steel,.51,.12,-1.71,7.25,-d*.34);label(g,m,0,7.27,.64,w*.64,2.3);return;
  }
  if(f==='led'){display(g,m,c);return;}
  if(f==='array'){leads(g,9);box(g,blue,w,6,3,0,7,0,.9);text(g,'A 103',0,7,1.55,13,3,'front');return;}
  if(f==='bridgeic'){leads(g,4,3.7);box(g,black,w,10,d,0,9,0,.77);text(g,'+ ~ ~ –',0,10,2.54,12,3,'front');return;}
  if(f==='to92'||f==='to220'){
    const big=f==='to220';leads(g,3,big?2.54:1.27,big?10:7);
    if(big){
      box(g,steel,w,15,1.1,0,16,-d/2+.62,.38);cyl(g,black,1.7,1.14,0,20.54,-d/2+.61,'z');
      box(g,black,w,9,d,0,13,0,.32);text(g,kind.toUpperCase(),0,13,2.56,w*.92,2.1,'front');
    }else{
      cyl(g,black,2.3,5,0,9,0);box(g,slate,4,5,2.6,0,9,1,.32);text(g,kind.toUpperCase(),0,9,2.36,3.71,1.22,'front');
    }return;
  }
  leads(g,2,min(w*.49,4.8),6);
  if(f==='ecap')cap(g,0,5,0,r,max(10,w*1.6),c);
  else if(f==='torus'){
    ring(g,green,5.6,2.74,0,11,0,'z');
    range(18,i=>{const a=group(g,'',0,11,0);a.rotation.z=i*tau/18;ring(a,copper,3,.72,0,5.6,0,'x');});
  }else if(f==='coil'){
    cyl(g,matte,r,8,0,9,0);range(7,(_,j)=>ring(g,copper,r-.58,.53,0,9+.86*j,0));
    text(g,extra,0,13.1,0,r*1.52,2.6);
  }else if(f==='crystal'){
    box(g,alloy,w,10,d,0,10,0,2.41);box(g,steel,w+.8,1,d+.5,0,5,0,.47);text(g,extra,0,11,2.55,w*.78,2.43,'front','#213044');
  }else if(f==='watch')cyl(g,alloy,1.5,8,0,9,0);
  else if(f==='ldr'){
    cyl(g,ivory,r,2,0,6,0);range(6,(_,i)=>box(g,copper,.31,.16,3.5,i*.58,7,0));
  }else if(f==='filmcap'||f==='mono'){
    box(g,f==='mono'?amber:red,w,w*.73,d,0,6+w*.32,0,.68);text(g,extra,0,6+w*.36,d/2+.03,w*.74,w*.34,'front');
  }else{
    cyl(g,f==='ntc'?green:f==='ptc'?amber:0xca873d,r,d*.88,0,5+r,0,'z');
    if(extra&&!extra.includes(':'))text(g,extra,0,5+r,d*.44+.03,w*.82,r*.75,'front','#281809');
  }
}
function logic(g,m,c){
  const {w,d,kind,form:f}=m;
  if(f==='dip')return discrete(g,m,c);
  substrate(g,c,w,d);
  if(f==='adc'||f==='gpio'){
    chip(g,0,1.6,0,min(9,w*.29),min(d*.48,18),kind.toUpperCase(),f==='gpio'?10:5);
    if(kind==='pcf8591')trimmer(g,-7,1.6,-4);
    for(const s of both)pins(g,min(8,floor(w/2.54)),0,1.6,s*(d/2-1.8));
    if(d>17)label(g,m,w*.31,1.69,0,w*.28,1.6);
  }else{
    for(const s of both)pins(g,min(8,floor(w/2.54)),0,1.6,s*(d/2-1.8));
    if(f==='level')range(4,(_,i)=>chip(g,i*w*.245,1.6,0,w*.12,4,'',2));
    else chip(g,0,1.6,0,6,6,'DAC',3);
  }
}
function connector(g,m,c){
  const {w,d,form:f,extra}=m;
  if(f==='male'||f==='female')pins(g,+extra,0,0,0,2.54,false,f);
  else if(f==='gpio40')for(const s of both)pins(g,20,0,0,s*1.27);
  else if(f==='terminal')terminal(g,+extra,0,0,0,5,c);
  else if(f==='jst'){
    box(g,ivory,w,6,d,0,3,0,.42);box(g,slate,w-1,.2,d-2,0,6,0);pins(g,+extra,0,2,0);
  }else if(f==='xt'){
    box(g,amber,w,12,d,0,6,0,1.24);
    for(const s of both){cyl(g,brass,2.64,6,s*4,12,0);cyl(g,black,1.84,.28,s*4,15,0);}
  }else if(f==='jack')jack(g,0,0,0);
  else if(f==='rj')rj45(g,0,0,0);
  else if(f==='usb'){substrate(g,c,w,d);usb(g,0,1.6,d/2-3);pins(g,4,0,1.6,2-d/2);}
  else if(f==='db9')serial(g,m,c);
  else if(f==='jumper'||f==='ribbon'){
    const n=f==='jumper'?3:10;
    range(n,(i,j)=>{
      const x=j*1.33;
      cable(g,[red,amber,black,orange,blue,green,white,navy,slate,copper][i],.65,[[x,3,-d*.4],[x,3,-20],[x,13,0],[x,3,20],[x,3,d*.4]]);
      for(const s of both)box(g,black,1.37,4,10,x,3,s*d*.424);
    });
  }else if(f==='testpoint'){cyl(g,steel,.62,5,0,2.5,0);ring(g,red,2,.78,0,7,0,'z');}
  else{
    const bread=f==='bread',H=bread?8:1.6;
    box(g,bread?ivory:0x966038,w,H,d,0,H/2,0,1.4);
    if(bread)box(g,steel,w-1,.11,3,0,H,0);
    range(bread?17:25,(_,i)=>range(bread?10:17,(_,j)=>{
      const z=j*2.54+(bread?Math.sign(j)*2.5:0);
      if(!bread)cyl(g,brass,1,.12,i*2.54,H,z,'y',1,8);
      box(g,slate,bread?1.18:.95,.14,bread?1.18:.95,i*2.54,H,z);
    }));
  }
}
function industry(g,m,c){
  const {w,d,kind,form:f}=m,r=w*.5;
  if(f==='proximity')return sensors(g,m,c);
  if(f==='hmi')return display(g,m,c);
  if(f==='current'||f==='divider')return driver(g,m,c);
  if(f==='debug')return serial(g,m,c);
  if(f==='industrialcam'||f==='photoeye'){
    box(g,c,w,w,d,0,r,0,r*.13);cyl(g,slate,r*.77,10,0,r,d/2+4,'z');
    if(f==='industrialcam')lens(g,0,r,d/2+11,r*.68);
    else{eye(g,0,r,d/2+10,r*.54);const n=group(g,'sonar',0,r,d/2+14);n.userData.maxRange=2;}
    label(g,m,0,w+.1,0,w*.8,5);return;
  }
  if(f==='m12'||f==='rotary'){
    cyl(g,alloy,r,d,0,r,0,'z');cyl(g,slate,r*.87,6,0,r,d/2,'z');
    if(f==='rotary'){cyl(g,steel,4,19,0,r,d/2+10,'z');label(g,m,0,w+.1,0,20,4);}
    else for(const s of both)for(const t of both)cyl(g,brass,.72,5,s*2,r+t*2,d/2+5,'z');
    return;
  }
  if(f==='estop'){
    box(g,amber,w,39,d,0,19.5,0,4);box(g,black,w+1,4,d+1,0,9,0,2);
    cyl(g,black,17,12,0,44,0);cyl(g,red,19,12,0,54,0);
    cyl(g,red,23,9,0,62,0,'y',21);text(g,'STOP',0,66.69,0,34,10);
    for(const a of both)for(const b of both)bolt(g,a*25,39,b*25,2.6);
  }else if(f==='tower'){
    cyl(g,black,r,14,0,7,0);cyl(g,alloy,6,61,0,44,0);
    for(const [i,lamp] of [green,amber,red].entries()){
      cyl(g,black,r,4,0,74+i*34,0);cyl(g,lamp,r*.98,30,0,91+i*34,0);
      range(5,(_,j)=>ring(g,lamp,r,.5,0,91+i*34+j*5,0));
    }cyl(g,black,r,6,0,177,0);
  }else if(f==='dinterm'){
    range(8,(i,j)=>{box(g,i===7?blue:steel,6.46,28,d,j*6.63,14,0,.61);for(const s of both)bolt(g,j*6.63,28,s*14,2.4);});
  }else if(f==='dinrelay'){
    box(g,slate,w,28,d,0,14,0,1.4);box(g,blue,12,36,32,0,44,0,1.53);
    for(const s of both)terminal(g,2,0,28,s*29);
  }else{
    const H=f==='dinpower'?63:50;
    box(g,slate,w,12,d,0,6,0,2);box(g,f==='plc'?0x435563:alloy,w-2,H,d-8,0,H/2+11,0,2);
    const y=H+11;
    for(const i of both)terminal(g,floor((w-8)/5),0,y,i*(d/2-9),5,black);
    if(f==='dinpower'){
      range(11,(_,i)=>box(g,slate,w*.69,.15,3.5,0,y+.03,i*6));text(g,'DC 24V',0,y+.11,36,27,6,'top','#1a3345');
    }else{
      box(g,c,w-9,6,d-31,0,y+3,0,1.7);
      label(g,m,4,y+6.12,0,w*.53,8);
      range(12,(i,j)=>box(g,i%3===1?aqua:amber,2,1,3,j*5,y+6,-12));
      rj45(g,-r+16,y+5,7);
    }
  }
}
export function drawDevice(g,c,key){
  const m=devices[key],f=m.form;
  if(['to92','to220','ntc','ldr'].includes(f))return discrete(g,m,c);
  if(f==='radio')return serial(g,m,c);
  if(m.cat===8&&!['cell','holder','lipo','nine','coin','solar','supercap'].includes(f))return driver(g,m,c);
  const build=[null,structure,power,sensors,control,actuator,sensorBoard,sensorBoard,supply,driver,serial,display,inputs,discrete,discrete,logic,connector,industry][m.cat];
  build(g,m,c);
}
