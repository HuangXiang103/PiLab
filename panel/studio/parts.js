import * as T from 'three';
import {PI,tau,v,C,mat,box,cyl,ball,ring,plate,bolt,mark,group,cable,add,pack} from './metal.js';
import {createPi} from '../board.js';
import {profiles,createESP} from '../esp-models.js';
import {arm} from '../articulated.js';

const {cos,sin}=Math, S=[-1,1];
const {slate,steel,black,tyre,matte,alloy,white,orange,amber,blue,red,brass,glass,aqua,pcb,ink}=C;
function frame(g,c){
  // Ground clearance, undertray, two box rails and through-slotted top deck.
  const holes=[];
  for(const s of S){
    for(let i=-3;i<=3;i++)holes.push([s*96,i*36,5.2,23]);
    for(let i=-4;i<=4;i++)holes.push([s*84,i*27,3.4]);
    for(let i=-3;i<=3;i++)holes.push([i*19,s*142,4]);
    for(const a of S)for(let j=0;j<=2;j++)holes.push([s*(58+j*8),a*98,3.4,41]);
  }
  plate(g,slate,212,302,6,0,-3,0,14,holes);
  plate(g,black,207,291,6,0,-72,0,12);
  box(g,steel,161,8,272,0,-62,0,4);
  for(const side of S){
    box(g,black,19,62,262,side*89,-37,0,4);
    box(g,c,8,53,265,side*99,-35,0,3.8);
    box(g,steel,5,5,259,side*102,-62,0,1.4);
    for(const z of [-121,121,-43,43]){
      cyl(g,alloy,5,65,side*77,-37,z);
      bolt(g,side*76.5,0,z,3.3);
      bolt(g,side*103,-21,z,3,'x',side);
    }
    for(let i=-3;i<=3;i++)
      box(g,black,3,27,4.4,side*102.6,-39,i*9,1.4).rotation.x=-.33;
    box(g,steel,170,46,9,0,-36,side*135,4);
    box(g,c,192,37,12,0,-27,side*142,5);
    box(g,black,134,28,15,0,-27,side*144,5);
    for(let i=-2;i<=2;i++)box(g,steel,75,1.7,2,0,-28+i*4,side*152,1);
    for(const end of S){
      box(g,tyre,32,33,28,side*81,-48,end*139,6);
      box(g,steel,42,14,21,side*72,-18,end*144,3);
      box(g,black,40,12,4,side*72,-18,end*155,2);
      for(let i=-1;i<=1;i++)box(g,end>0?0xd9f1ff:0xf6401f,9,6,2,side*72+i*11,-18,end*157,1.4);
      bolt(g,side*90,0,end*134,4);
    }
    box(g,c,166,9,14,0,-61,side*148,3);
    for(let i=-6;i<=6;i++)box(g,steel,5,3,6,i*10,-61,side*153,1);
    for(let i=0;i<6;i++)box(g,alloy,2,.16,6,side*76,.06,i*6-15);
  }
  mark(g,'PiLab     /     XR–4',0,.24,76,72,12);
  mark(g,'R O V E R   •   0 1',0,-28,153,89,12,'front','#d6dce4','#101722');
}
function deck(g,c){
  const holes=[];
  for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++)holes.push([j*24,i*23,4.6]);
  for(const s of S)for(let j=-3;j<=3;j++)holes.push([s*85,j*27,5,17]);
  plate(g,c,190,218,5,0,-2.5,0,12,holes);
  for(const s of S)for(const i of S)bolt(g,s*83,0,i*97);
}
function strut(g,c){
  for(const s of S){
    cyl(g,steel,7,3,0,36+s*34,0);
    cyl(g,black,4.5,4,0,36+s*34,0);
  }
  cyl(g,c,5,66,0,36,0,'y',5,6);bolt(g,0,72,0,4);
}
function rail(g,c){
  for(const s of S)for(const d of S)box(g,c,8,8,178,s*6,d*6+10,0,1);
  box(g,steel,11,11,178,0,10,0);
  cyl(g,black,2.5,179,0,10,0,'z');
}
function caster(g,c){
  ball(g,alloy,15,0,15,0);
  cyl(g,tyre,19,12,0,20,0);
  cyl(g,c,20,12,0,27,0,'y',18);
  box(g,c,50,4,29,0,34,0,2);
  for(const s of S)bolt(g,s*21,36,0,2.5);
}
function wheel(g,c,kind){
  const root=kind==='steer'?group(g,'knuckle'):g;
  const hub=group(root,'axle');
  const omni=kind==='omni';
  const radius=omni?40:56;
  cyl(hub,tyre,radius,46,0,0,0,'x',radius,60);
  cyl(hub,black,39,48,0,0,0,'x');
  for(const s of S){
    ring(hub,matte,radius-5,4.5,s*20,0,0,'x');
    ring(hub,black,37,2.3,s*23,0,0,'x');
    cyl(hub,steel,33,3,s*24,0,0,'x');
    cyl(hub,c,31,4,s*25,0,0,'x');
    cyl(hub,black,24,3.5,s*26,0,0,'x');
    ring(hub,c,22,1.35,s*28,0,0,'x');
    for(let k=0;k<8;k++){
      const a=k*PI/4;
      box(hub,c,4.4,16,5,s*27,17*cos(a),17*sin(a),1.3).rotation.x=a;
      bolt(hub,s*27,27*cos(a+PI/8),27*sin(a+PI/8),1.85,'x',s);
    }
    cyl(hub,c,13,7,s*27.5,0,0,'x');
    cyl(hub,steel,9,5,s*30,0,0,'x',9,6);
    cyl(hub,black,6,4,s*31,0,0,'x');
    cyl(hub,alloy,3.5,4,s*32,0,0,'x',3.5,6);
  }
  if(omni){
    for(let i=0;i<10;i++){
      const a=i*tau/10,roller=group(hub,'roller',0,47*cos(a),47*sin(a));
      roller.rotation.order='XYZ';roller.rotation.x=a;roller.rotation.y=PI/4;
      cyl(roller,steel,6,64,0,0,0,'x');
      cyl(roller,tyre,13,30,0,0,0,'x');
      for(const s of S)cyl(roller,tyre,13-s*2,12,s*21,0,0,'x',13+s*2);
    }
  }else{
    for(let i=0;i<30;i++)for(const s of S){
      const a=(i+.16*s)*tau/30;
      const block=box(hub,matte,23,6.5,8.6,s*12,56.7*cos(a),56.7*sin(a),1.05);
      block.rotation.x=a;block.rotation.y=.27*s;
      box(hub,tyre,6,6.4,7.5,s*22.3,53*cos(a),53*sin(a),.9).rotation.x=a;
    }
  }
  cyl(root,steel,10,18,-34,0,0,'x');
  cyl(root,alloy,15,31,-55,0,0,'x');
  cyl(root,black,16,4,-63,0,0,'x');
  box(root,steel,10,41,37,-37,1,0,3);
}
function track(g,c){
  const axle=group(g,'axle',0,0,92);
  const back=group(g,'tail',0,0,-92);
  box(g,c,31,62,205,0,3,0,8);
  box(g,slate,35,32,146,0,-6,0,8);
  for(const wheel of [axle,back]){
    cyl(wheel,black,43,42,0,0,0,'x');cyl(wheel,c,35,46,0,0,0,'x');
    cyl(wheel,steel,24,49,0,0,0,'x');cyl(wheel,black,14,51,0,0,0,'x');
    for(let i=0;i<7;i++)bolt(wheel,23,29*sin(tau*i/7),29*cos(tau*i/7),2.6,'x');
  }
  for(const x of [-38,0,38]){
    cyl(g,steel,18,39,0,-24,x,'x');
    cyl(g,black,9,42,0,-24,x,'x');bolt(g,21,-24,x,4,'x');
  }
  for(const s of S){
    box(g,tyre,48,9,184,0,46*s,0,2);
    for(let i=0;i<13;i++){
      const a=i*PI/13;
      box(g,tyre,52,11,13.6,0,46*s*cos(a),s*(92+46*sin(a)),1.5).rotation.x=a;
      box(g,matte,53,6,5,0,51*s*cos(a),s*(92+51*sin(a)),1.3).rotation.x=a;
      box(g,matte,53,6,6,0,51*s,i*184/13-92,1);
    }
  }
}
function camera(g,c){
  box(g,steel,96,4,29,0,2,0,2);
  for(const s of S){
    bolt(g,s*42,4,0,3);
    box(g,black,7,19,18,s*28,9,0,2);
  }
  box(g,c,125,39,37,0,32,0,8);
  box(g,black,121,34,28,0,32,6,7);
  box(g,0x17212c,107,29,3,0,32,20,5);
  for(const s of S){
    lens(g,s*38,32,22,12.6);
    bolt(g,s*56,32,20.4,2,'z');
    for(let i=-3;i<=3;i++)box(g,steel,2.1,.4,14,s*36+i*4,51.55,-4,.2);
  }
  box(g,steel,26,17,4,0,32,21,4);
  box(g,black,23,14,3,0,32,22,4);
  cyl(g,glass,5.5,3,-4,32,23,'z');
  cyl(g,aqua,1.6,3.5,5,32,23,'z');
  mark(g,'RGB   /   D',0,51.6,-5,26,6,'top','#181c22');
  group(g,'eye',0,32,29);group(g,'aim',0,32,129);
}
function lens(g,x,y,z,r){
  cyl(g,steel,r,4,x,y,z,'z');
  cyl(g,black,r*.86,5,x,y,z+.9,'z');
  ring(g,alloy,r*.70,r*.055,x,y,z+3.4,'z');
  cyl(g,glass,r*.66,4,x,y,z+2.1,'z');
  cyl(g,0x050914,r*.38,3,x,y,z+2.75,'z');
  cyl(g,0x4274c6,r*.2,1,x,y,z+3.9,'z');
  cyl(g,0xdaeaff,r*.099,1,x-r*.22,y+r*.27,z+4.2,'z');
}
function lidar(g,c){
  plate(g,steel,88,80,5,0,2.5,0,10);
  for(const s of S)for(const f of S)bolt(g,s*37,5,f*33,3.1);
  cyl(g,slate,39,17,0,13,0);
  cyl(g,black,42,8,0,23,0);
  cyl(g,c,42,6,0,29,0);
  cyl(g,black,38,5,0,34,0);
  cyl(g,glass,37,23,0,47,0);
  const rotor=group(g,'spinner',0,47,0);
  box(rotor,0x1e4554,25,14,6,0,0,34,2);
  for(const s of S)cyl(rotor,s===1?aqua:glass,4,3,s*6,0,37,'z');
  cyl(g,black,38,4,0,59,0);
  cyl(g,c,41,15,0,68,0,'y',39);
  cyl(g,slate,35,3,0,76,0);
  cyl(g,black,28,1.4,0,77.4,0);
  ring(g,alloy,29,.54,0,77.8,0);
  mark(g,'LiDAR',0,78.25,-1,35,10);
  mark(g,'360°   SDK',0,78.25,9,22,5,'top','#88ddee');
  for(let i=0;i<6;i++)bolt(g,32*cos(i*PI/3),77.5,32*sin(i*PI/3),1.7);
  for(let i=0;i<24;i++){
    const a=tau*i/24;box(g,steel,4.3,6,3,38*sin(a),14,38*cos(a),1).rotation.y=a;
  }
  group(g,'laser',0,47,0);
}
function board(g,kind){
  const isPi=kind==='pi', p=profiles[kind];
  const model=isPi?createPi():createESP(kind);model.userData.raw=true;
  const holes=isPi?[[-39,-24.5],[19,-24.5],[-39,24.5],[19,24.5]]:
    S.flatMap(x=>S.map(z=>[x*(p.w/2-2),z*(p.l/2-2)]));
  const y=isPi?12:9;
  for(const [x,z] of holes){
    cyl(g,brass,2.7,y-1.6,x,(y-1.6)/2,z,'y',2.7,6);
    if(isPi)bolt(g,x,y,z,2.4);
  }
  add(g,model,0,y,0);
}
function harness(g){
  for(let i=0;i<4;i++) {
    const x=i*3.5;
    cable(g,[orange,black,blue,black][i],1.55,[[x,9,-50],[x,24,-46],[x+13,32,-27],
      [x+13,32,28],[x+2,23,47],[x,9,50]]);
  }
  for(const s of S){
    box(g,black,21,12,12,5,6,s*50,2);
    box(g,slate,17,5.5,9,5,13,s*50,1);
    box(g,black,17,5,3,18,32,s*19,1.5);
  }
}
function battery(g,c){
  box(g,slate,108,42,139,0,21,0,6);
  box(g,c,106,13,138,0,28,0,5);
  box(g,black,100,8,134,0,39,0,4);
  for(const s of S){
    box(g,matte,111,44,12,0,22,s*43,4);
    cyl(g,s===1?red:ink,4,6,s*36,28,72,'z');
    cyl(g,brass,2,7,s*36,28,73,'z');
  }
  mark(g,'Li-ion   /   3S',0,43.2,-5,75,16);
  mark(g,'11.1 V      5 000 mAh',0,43.2,10,65,9,'top','#94a0ae');
}
function sonar(g,c){
  box(g,steel,50,3,18,0,1.5,0,1);
  box(g,c,45,22,2,0,14,-5,1);
  for(const s of S){
    cyl(g,alloy,8.1,14,s*13,14,2,'z');
    cyl(g,black,6.7,1,s*13,14,9,'z');
    for(let i=-4;i<=4;i++)box(g,steel,2*Math.sqrt(40-i*i*1.6),.45,.4,s*13,14+i*1.25,9.6);
    bolt(g,s*22,3,1,1.8);
  }
  group(g,'sonar',0,14,11);
}
function bumper(g,c){
  box(g,black,198,26,18,0,13,0,7);
  box(g,c,179,15,12,0,13,5,5);
  for(const s of S){
    box(g,steel,18,10,25,s*75,6,-15,2);bolt(g,s*75,11,-19,3);
    for(let i=0;i<5;i++)box(g,black,4,12,2,s*(74-i*8),13,11).rotation.z=-.42;
  }
}

function dogBody(g,c){
  box(g,black,157,109,445,0,0,0,27);
  box(g,c,170,74,416,0,21,0,25);
  box(g,matte,128,15,362,0,-49,0,6);
  plate(g,slate,125,298,8,0,61,0,10);
  for(const s of S){
    box(g,steel,7,6,267,s*55,68,0,1.4);
    for(let i=-2;i<=2;i++)bolt(g,s*55,71,i*60,2);
    box(g,matte,12,44,264,s*82,7,0,5);
    box(g,aqua,5,4,117,s*87,14,30,1.7);
    for(let i=0;i<11;i++)box(g,black,5,17,6,s*87,-3,-85+i*17,2).rotation.x=.33;
    box(g,black,154,73,39,0,2,s*208,16);
    box(g,s>0?alloy:red,34,6,5,39*s,9,-227,1);
  }
  box(g,slate,136,8,90,0,49,195,4);
  mark(g,'P I L A B    /    L E G G E D',0,65.1,0,91,9);
}
function leg(g,c,side){
  const hip=group(g,'hip'),thigh=group(hip,'thigh',side*52),calf=group(thigh,'calf',0,-214);
  cyl(hip,black,38,68,0,0,0,'z');
  for(const s of S){
    cyl(hip,alloy,35,6,0,0,s*35,'z');
    cyl(hip,steel,23,5,0,0,s*37,'z');
  }
  box(hip,steel,52,48,56,side*26,0,0,7);
  box(thigh,slate,46,204,57,0,-104,0,17);
  box(thigh,c,21,176,53,side*15,-101,0,10);
  box(thigh,black,4,105,14,side*25,-89,2,2);
  box(thigh,aqua,4,36,5,side*25.5,-65,2,1.5);
  for(const x of S)box(calf,steel,9,158,18,x*12,-96,0,4).rotation.z=x*.048;
  cyl(calf,slate,11,192,0,-109,0,'y',22);
  cyl(calf,black,16,29,0,-185,0,'y',12);cyl(calf,c,16,6,0,-178,0);
  ball(calf,tyre,20,0,-214,0);
  for(const [p,r,w] of [[thigh,46,64],[calf,33,52]]){
    cyl(p,black,r,w,0,0,0,'x');cyl(p,alloy,r*.89,6,side*(w/2),0,0,'x');
    cyl(p,c,r*.82,6,side*(w/2+4),0,0,'x');cyl(p,slate,r*.46,7,side*(w/2+6),0,0,'x');
    cyl(p,steel,r*.26,4,side*(w/2+9),0,0,'x');
    for(let i=0;i<6;i++)bolt(p,side*(w/2+7),r*.65*cos(i*PI/3),r*.65*sin(i*PI/3),2.3,'x',side);
  }
  hip.rotation.z=side*.08;
  thigh.rotation.x=Math.acos((310+52*Math.sin(.08))/(428*Math.cos(.08)));
  calf.rotation.x=-2*thigh.rotation.x;
}
function armModule(g,c){
  const a=arm();a.group.getObjectByName('payload').removeFromParent();
  a.group.traverse(o=>{if(o.material?.color?.getHex()===0x2867b9)o.material=mat(c);});
  g.add(a.group);
}
function gripper(g,c){
  cyl(g,steel,26,10,0,5,0);
  box(g,slate,74,28,48,0,23,0,5);
  for(const s of S){
    const finger=group(g,s<0?'jaw_l':'jaw_r',s*29,37,0);
    box(finger,c,13,62,30,0,29,0,3);
    box(finger,tyre,4,34,26,-s*7,43,0,2);
    for(let i=0;i<6;i++)box(finger,steel,3,1.8,25,-s*8,32+i*4.7,0);
    bolt(finger,0,8,15,3,'z');
  }
}
function lift(g,c){
  box(g,steel,160,14,54,0,7,0,3);
  for(const s of S){
    box(g,slate,16,298,22,s*60,150,0,3);
    cyl(g,alloy,5,261,s*43,148,2);
    bolt(g,s*70,14,18);
  }
  box(g,c,146,17,29,0,293,0,3);
  cyl(g,steel,6,264,0,148,0);
  for(let i=0;i<34;i++)cyl(g,black,6.7,1.5,0,19+i*8,0);
  const rack=group(g,'lift',0,0,22);
  box(rack,black,144,44,15,0,28,0,4);
  for(const s of S){
    box(rack,c,20,52,14,s*44,27,7,2);
    box(rack,steel,20,9,144,s*44,5,74,2);
    for(const j of [15,36])bolt(rack,s*44,j,15,3,'z');
  }
}
function scara(g,c){
  plate(g,slate,186,166,15,0,7.5,0,12);
  for(const i of S)for(const j of S)bolt(g,79*i,15,68*j,5);
  cyl(g,alloy,63,184,0,105,0);
  cyl(g,black,66,20,0,199,0);
  const a=group(g,'swing',0,212,0);
  box(a,c,98,58,284,0,29,101,26);cyl(a,c,55,55,0,28,0);
  cyl(a,slate,49,14,0,64,201);
  const b=group(a,'reach',0,73,201);
  box(b,white,80,54,247,0,27,91,21);cyl(b,steel,37,58,0,31,0);
  cyl(b,black,29,72,0,27,181);
  const t=group(b,'slide',0,-43,181);
  cyl(t,alloy,11,257,0,78,0);cyl(t,black,21,23,0,-41,0);
  cyl(t,c,24,12,0,-59,0);cyl(t,tyre,14,18,0,-74,0);
  a.rotation.y=-.6;b.rotation.y=1.13;
}
function gantry(g,c){
  plate(g,steel,476,362,13,0,6.5,0,9);
  for(let i=-7;i<=7;i++)box(g,slate,4,3,347,i*28,13,0);
  for(const s of S){
    box(g,slate,26,24,362,s*215,25,0,2);
    cyl(g,alloy,9,326,s*215,42,0,'z');
    box(g,black,40,40,49,s*215,39,-172,3);
  }
  const beam=group(g,'gantry_z',0,0,0);
  for(const s of S){
    box(beam,c,27,211,69,s*215,140,0,4);
    for(const i of S)bolt(beam,s*229,225,i*17,4,'x',s);
    cyl(beam,alloy,10,411,0,224+17*s,0,'x');
  }
  const carriage=group(beam,'gantry_x',0,224,0);
  box(carriage,black,64,86,48,0,0,0,6);
  const tool=group(carriage,'gantry_y',0,-43,30);
  box(tool,steel,38,156,20,0,32,0,4);cyl(tool,c,19,64,0,-31,12);
  cyl(tool,black,8,18,0,-69,12,'y',14);
}
function gimbal(g,c){
  cyl(g,slate,57,22,0,11,0);cyl(g,steel,48,7,0,25,0);
  const base=group(g,'pan',0,30,0);
  box(base,black,116,14,61,0,7,0,4);
  for(const s of S){
    box(base,c,13,81,53,s*51,43,0,6);cyl(base,slate,26,21,s*56,73,0,'x');
    bolt(base,s*67,73,0,7,'x',s);
  }
  const head=group(base,'tilt',0,73,0);
  box(head,white,87,80,99,0,0,0,18);box(head,black,80,74,29,0,0,40,13);
  lens(head,0,1,55,31);
  group(head,'eye',0,1,62);group(head,'aim',0,1,162);
}
function servo(g,c){
  box(g,c,55,51,29,0,25.5,0,3);
  box(g,black,75,4,28,0,42,0,2);
  cyl(g,alloy,10,9,12,54,0);
  const lever=group(g,'servo',12,60,0);
  box(lever,white,64,4,11,0,0,0,2);
  for(const s of S)for(let i=0;i<4;i++)cyl(lever,slate,1.4,4.3,s*(10+6*i),0,0);
  bolt(lever,0,2.6,0,3);
}
function cargo(g,c){
  plate(g,slate,200,212,5,0,2.5,0,11);
  for(const s of S){
    box(g,c,7,29,206,s*96,15,0,3);
    box(g,c,191,29,7,0,15,s*102,3);
    for(const t of S)bolt(g,83*s,5,t*89,3.3);
  }
  for(let i=-5;i<=5;i++)box(g,matte,146,2.5,4,0,5,i*13,1);
}
function belt(g,c){
  box(g,slate,186,33,326,0,22,0,9);
  for(const s of S){
    box(g,c,8,42,333,s*88,24,0,3);
    for(const t of S)box(g,steel,10,28,38,s*83,14,t*119,2);
  }
  for(let i=-7;i<=7;i++){
    const rod=group(g,'belt'+(i+7),0,43,i*21);
    cyl(rod,alloy,10,165,0,0,0,'x');
    box(rod,steel,160,1,2,0,9.7,0);
  }
}
function airframe(g,c){
  for(const s of S){
    box(g,slate,21,23,475,0,-21,0,5).rotation.y=s*PI/4;
    for(const e of S){
      cyl(g,c,27,10,s*162,-7,e*162);
      box(g,slate,9,77,9,s*64,-61,e*51,4).rotation.z=s*.19;
    }
    box(g,black,19,15,169,s*71,-101,0,7);
  }
  plate(g,steel,137,133,6,0,-3,0,14);plate(g,black,130,134,6,0,-36,0,13);
  for(const s of S)for(const e of S)bolt(g,s*56,0,e*56,3.3);
}
function prop(g,c){
  cyl(g,black,23,22,0,11,0);cyl(g,c,25,8,0,18,0);
  const rotor=group(g,'prop',0,31,0);
  for(const s of S){
    box(rotor,slate,29,6,123,0,0,s*66,3).rotation.z=s*.17;
    box(rotor,c,28,7,13,0,0,s*116,2).rotation.z=s*.17;
  }
  cyl(rotor,steel,11,21,0,1,0);bolt(rotor,0,11,0,6.7);
}
function mast(g,c){
  cyl(g,slate,23,12,0,6,0);
  cyl(g,alloy,9,68,0,42,0);cyl(g,black,17,8,0,78,0);
  cyl(g,c,18,39,0,101,0,'y',16);cyl(g,white,15,4,0,123,0);
  for(let i=0;i<4;i++)ring(g,c,17,1,0,86+i*8,0);
}
function motorBoard(g,c){
  box(g,c,56,2,45,0,6,0,1);
  box(g,black,23,5,26,0,10,-2);
  for(let i=-3;i<=3;i++)box(g,steel,2,15,25,i*3.1,18,-2);
  for(const s of S){
    box(g,blue,10,9,34,s*21,12,0,1);
    for(let i=-2;i<=2;i++)bolt(g,s*21,17,i*6,1.95);
    for(const z of S)cyl(g,brass,2,5,s*25,2.5,z*20);
  }
}
function stopButton(g,c){
  box(g,amber,55,24,55,0,12,0,4);
  for(const s of S)for(const t of S)bolt(g,s*21,24,t*21,2.4);
  cyl(g,black,17,7,0,26,0);cyl(g,c,12,14,0,36,0);
  cyl(g,c,21,13,0,49,0,'y',19);
  mark(g,'STOP',0,55.65,0,29,9);
}
function pan(g,c){
  box(g,black,26,19,26,0,9.5,0,2);
  cyl(g,steel,8,8,0,22,0);
  const head=group(g,'pan',0,25,0);
  box(head,c,41,5,48,0,2.5,0,2);
  for(const s of S)box(head,slate,7,31,24,s*17,17,0,2);
  const tilt=group(head,'tilt',0,28,0);
  box(tilt,pcb,26,25,2,0,0,0);
  box(tilt,ink,14,15,12,0,0,5);lens(tilt,0,0,12,9);
  group(tilt,'eye',0,0,19);group(tilt,'aim',0,0,119);
}
function primitive(g,c,k){
  if(k==='cube')box(g,c,62,50,62,0,25,0,1);
  else if(k==='pipe'){
    const s=new T.Shape();s.absarc(0,0,24,0,tau);
    const h=new T.Path();h.absarc(0,0,20,0,tau);s.holes.push(h);
    const obj=new T.Mesh(new T.ExtrudeGeometry(s,{depth:84,bevelEnabled:false}),mat(c));
    obj.rotation.x=-PI/2;g.add(obj);
  } else if(k==='cylinder')cyl(g,c,30,67,0,33.5,0);
  else if(k==='ball')ball(g,c,30,0,30,0);
  else if(k==='bracket'){
    box(g,c,48,4,52,0,2,0,1.5);
    box(g,c,48,60,5,0,30,-24,2);
    for(const s of S)bolt(g,14*s,4,14,3);
  }
}


import {devices,sections} from '../library/definitions.js';
import {drawDevice,deviceColor} from '../library/models.js';
export const categories=sections;
// type → name, category, factory, default finish, searchable descriptor.
const specs={
  frame:['越野车架',1,frame,orange,'四驱 底盘 CNC'],
  wheel:['越野轮组',2,wheel,orange,'直径120 双侧 电机 差速'],
  pi:['树莓派 4B',4,null,null,'Raspberry Pi ARM Linux'],
  lidar:['激光雷达',3,lidar,orange,'LiDAR 360° ROS 扫描'],
  camera:['双目相机',3,camera,orange,'摄像头 RGB-D'],
  arm:['六轴机械臂',5,armModule,orange,'抓取 夹爪 关节'],
  deck:['多孔底板',1,deck,steel,'平台 开孔'],
  battery:['锂电池组',8,battery,orange,'3S 供电'],
  track:['履带总成',2,track,orange,'坦克 驱动'],
  sonar:['超声波',3,sonar,blue,'HC-SR04 测距'],
  leg:['关节腿',2,leg,white,'机器狗 足式 3DOF'],
  dog:['足式机身',1,dogBody,white,'机器狗 四足 六足 机架'],
  steer:['转向轮组',2,wheel,blue,'阿克曼 转向桥'],
  omni:['麦克纳姆轮',2,wheel,blue,'全向 Mecanum'],
  gimbal:['云台相机',3,gimbal,orange,'两轴 摄像头 云台 视觉'],
  motor:['电机驱动板',9,motorBoard,red,'H桥 控制器'],
  ...Object.fromEntries(Object.entries(profiles).map(([k,p])=>[k,[p.name,4,null,null,'ESP32 '+p.label]])),
  column:['六角支柱',1,strut,brass,'铜柱 隔柱'],
  rail:['铝型材',1,rail,alloy,'2020 纵梁'],
  lift:['升降货叉',5,lift,amber,'叉车 直线执行器'],
  clamp:['平行夹爪',5,gripper,blue,'夹持器'],
  servo:['舵机',5,servo,blue,'RC 伺服'],
  pan:['微型云台',3,pan,steel,'双轴 相机 摄像头'],
  caster:['万向脚轮',2,caster,alloy,'滚珠'],
  bumper:['防撞梁',1,bumper,orange,'保险杠'],
  tray:['载物托盘',1,cargo,orange,'货架'],
  cable:['四芯线束',16,harness,null,'线缆 导线'],
  lamp:['指示灯塔',11,mast,amber,'频闪 警示'],
  stop:['急停开关',17,stopButton,red,'按钮'],
  scara:['SCARA 臂',5,scara,blue,'水平多关节机械臂'],
  gantry:['三轴桁架',5,gantry,orange,'龙门 滑台'],
  belt:['滚筒输送机',5,belt,blue,'传送带'],
  drone:['四旋翼机架',1,airframe,orange,'无人机'],
  prop:['旋翼电机',2,prop,orange,'螺旋桨 飞行'],
  bracket:['直角支架',1,primitive,alloy,'L 型'],
  cube:['长方体',1,primitive,steel,'基础几何 正方体'],
  cylinder:['实心圆柱',1,primitive,alloy,'基础几何'],
  pipe:['空心管',1,primitive,steel,'基础几何'],
  ball:['球体',1,primitive,blue,'基础几何'],
  ...Object.fromEntries(Object.values(devices).map(d=>[d.kind,[d.name,d.cat,drawDevice,deviceColor(d.kind),d.words]]))
};
export const catalog=Object.fromEntries(Object.entries(specs).map(([k,[name,cat,fn,color,words]])=>
  [k,{kind:k,name,cat,finish:color===null?null:'#'+color.toString(16).padStart(6,'0'),words}]));
export const wheelKinds=['wheel','track','steer','omni','drive',...Object.keys(devices).filter(k=>devices[k].port==='wheel')];
export const cadKind=k=>['file','base','drive','esp','legacyPi','legacySonar','legacyServo'].includes(k);
export const kindName=k=>catalog[k]?.name??({file:'导入模型',base:'双轮底盘',drive:'减速电机',esp:'ESP32 DevKit',legacyPi:'树莓派 4B',legacySonar:'HC-SR04',legacyServo:'微型舵机'})[k]??'模型';
const prototypes=new Map();
export function component(p){
  const side=p.p[0]<0?-1:1,k=p.kind;
  if(cadKind(k)){
    if(!p.asset?.isObject3D)throw Error('未载入几何体');
    const root=p.asset.clone();
    if(p.color)root.traverse(n=>{if(n.isMesh)n.material=mat(p.color);});
    return root;
  }
  if(!Object.hasOwn(specs,k))throw Error('无法识别零件 '+k);
  const spec=specs[k],c=p.color?Number.parseInt(p.color.slice(1),16):spec[3];
  const id=[k,c,k==='leg'?side:1].join();
  if(!prototypes.has(id)){
    const node=new T.Group();
    if(!spec[2])board(node,k);
    else if(k==='leg')leg(node,c,side);
    else spec[2](node,c,k);
    node.traverse(o=>{if(o.isMesh){o.castShadow=!o.material.map;o.receiveShadow=true;}});
    if(k!=='pi'&&!profiles[k])pack(node);
    node.name=k;
    prototypes.set(id,node);
    if(prototypes.size>100)prototypes.delete(prototypes.keys().next().value);
  }
  return prototypes.get(id).clone();
}
export function applyPose(node,p){
  node.position.fromArray(p.p);
  node.rotation.set(...p.r.map(T.MathUtils.degToRad),'XYZ');
  node.scale.fromArray(p.s);node.updateMatrix();
}
export function mount(p){
  const n=component(p);
  applyPose(n,p);n.userData.pid=p.id;return n;
}
