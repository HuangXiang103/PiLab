import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Local units are millimetres. +Y is up, +Z is forward, +X is the robot's left.
const { PI, sin, cos, acos, atan2, hypot, sqrt } = Math;
const { clamp } = T.MathUtils;
const sides = [-1, 1];
const ivory = 0xe6ebed, alloy = 0x97a8b6, dark = 0x273542, rubber = 0x101c25;
const aqua = 0x16bca8, blue = 0x2867b9, amber = 0xf6ae36, lens = 0x11384e;
const joint = (name, min, max, home) => ({name, min, max, home});
const bounded = (x, low, high, fallback=0) => Number.isFinite(x) ? clamp(x, low, high) : fallback;
const wrap = n => n - Math.floor(n);

// Share repeated motor, fastener and plate geometry within one machine.
function parts() {
  const geometry = new Map(), material = new Map();
  function place(parent, node, x, y, z) {
    node.position.set(x,y,z);
    parent.add(node);
    return node;
  }
  function link(parent, name, x=0, y=0, z=0) {
    const node = place(parent,new T.Group(),x,y,z);
    node.name=name;
    return node;
  }
  function part(parent, key, build, color, x,y,z) {
    if (!geometry.has(key)) geometry.set(key,build());
    if (!material.has(color)) material.set(color,new T.MeshStandardMaterial({
      color, metalness:color===alloy ? 0.68 : 0.14, roughness:color===lens ? 0.17 : 0.47,
      emissive:color===aqua ? 0x06372d : 0
    }));
    const mesh = new T.Mesh(geometry.get(key),material.get(color));
    mesh.castShadow=mesh.receiveShadow=true;
    return place(parent,mesh,x,y,z);
  }
  function box(parent, color, w,h,d, x,y,z, r=0) {
    return part(parent,['b',w,h,d,r].join(),()=>r ?
      new RoundedBoxGeometry(w,h,d,2,r) : new T.BoxGeometry(w,h,d),color,x,y,z);
  }
  function cyl(parent,color,r,h,x,y,z,axis='y',top=r) {
    const node=part(parent,['c',r,h,top].join(),()=>new T.CylinderGeometry(top,r,h,r<6?8:32),color,x,y,z);
    if (axis==='x') node.rotation.z=-PI/2;
    if (axis==='z') node.rotation.x=PI/2;
    return node;
  }
  function ball(parent,color,r,x,y,z) {
    return part(parent,'s'+r,()=>new T.SphereGeometry(r,24,16),color,x,y,z);
  }
  function hub(parent,r,width,color,side=1) {
    cyl(parent,dark,r,width,0,0,0,'x');
    const face=side*width/2;
    cyl(parent,alloy,r*.92,4,face,0,0,'x');
    cyl(parent,color,r*.82,5,face+side*3,0,0,'x');
    cyl(parent,dark,r*.52,4,face+side*6,0,0,'x');
    cyl(parent,alloy,r*.22,5,face+side*7,0,0,'x');
    for (let i=0;i<4;i++) {
      const a=(i+.5)*PI/2;
      cyl(parent,rubber,r*.068,3,face+side*5,r*.68*cos(a),r*.68*sin(a),'x');
    }
  }
  return {link,box,cyl,ball,hub};
}

export function quadruped() {
  const {link,box,cyl,ball,hub}=parts();
  const group=new T.Group(), joints=[], legs=[];
  group.name='PiLab Quadruped';
  const height=344, halfWidth=75, halfLength=194, offset=52, length=214, toe=20;
  const spread=.08, drop=(height-toe+offset*sin(spread))/cos(spread);
  const stance=halfWidth+offset*cos(spread)+drop*sin(spread);
  const body=link(group,'chassis',0,height,0);
  box(body,dark,162,112,451,0,3,0,29);
  box(body,ivory,172,78,419,0,25,0,24);
  box(body,rubber,132,24,295,0,-51,0,10);
  box(body,dark,118,11,257,0,64,-13,5);
  box(body,alloy,86,9,207,0,70,-12,4);
  for (const s of sides) {
    box(body,dark,12,12,226,s*44,76,-12,3);
    for (const z of [-95,0,75]) cyl(body,rubber,3.4,3,s*43.5,83,z);
    box(body,dark,7,58,217,s*85,8,0,3);
    box(body,aqua,5,6,137,s*89,24,13,2);
    for (let i=0;i<8;i++) box(body,rubber,5,28,6,s*89,-4,-70+i*17,2).rotation.x=.33;
    box(body,rubber,18,34,92,s*68,24,180,7);
    box(body,0xe65740,33,13,6,s*45,10,-226,3);
  }
  // Stereo optics sit above the forward ranging sensor and the bumper.
  box(body,ivory,148,98,76,0,16,215,25);
  box(body,rubber,136,55,29,0,27,247,13);
  for (const s of sides) {
    cyl(body,alloy,19,8,s*42,26,262,'z');
    cyl(body,dark,16,11,s*42,26,263,'z');
    cyl(body,lens,12,12,s*42,26,264,'z');
    cyl(body,0x8ce8ff,4,3,s*42-4,31,270,'z');
  }
  box(body,aqua,27,5,5,0,26,262,2);
  cyl(body,dark,39,43,0,-32,226);
  cyl(body,rubber,40,19,0,-32,226);
  cyl(body,aqua,39,3,0,-42,226);
  box(body,alloy,104,13,54,0,-58,207,6);

  for (const [id,side,end] of [['FL',1,1],['FR',-1,1],['RL',1,-1],['RR',-1,-1]]) {
    const hip=link(body,id+'_hip_joint',side*halfWidth,0,end*halfLength);
    cyl(hip,dark,39,67,0,0,0,'z');
    cyl(hip,alloy,34,9,0,0,end*35,'z');
    cyl(hip,rubber,24,10,0,0,end*37,'z');
    box(hip,alloy,offset,45,53,side*offset/2,0,0,10);
    const thigh=link(hip,id+'_thigh_joint',side*offset);
    const calf=link(thigh,id+'_calf_joint',0,-length);
    box(thigh,dark,43,202,51,0,-104,0,18);
    box(thigh,ivory,22,167,52,side*14,-100,0,10);
    box(thigh,aqua,4,61,10,side*25,-91,6,2);
    box(thigh,rubber,23,107,18,0,-102,-25,8);
    hub(thigh,47,64,ivory,side);
    // Two rails and a tapered shin terminate in a compliant spherical pad.
    cyl(calf,dark,10,185,0,-106,0,'y',22);
    for (const s of sides) {
      box(calf,alloy,8,144,15,s*12,-90,0,4).rotation.z=s*.048;
    }
    cyl(calf,rubber,16,34,0,-184,0,'y',13);
    cyl(calf,aqua,16,5,0,-178,0);
    hub(calf,32,51,alloy,side);
    const foot=ball(calf,rubber,toe,0,-length,0);
    foot.name=id+'_foot';
    legs.push({hip,thigh,calf,side,end});
    const bend=acos(drop/(2*length));
    joints.push(joint(hip.name,-.72,.72,side*spread),joint(thigh.name,-.9,1.85,bend),
      joint(calf.name,-2.65,-.17,-2*bend));
  }
  function set(values=[]) {
    const q=joints.map(({min,max,home},i)=>bounded(values[i],min,max,home));
    legs.forEach(({hip,thigh,calf},i)=>{
      hip.rotation.z=q[3*i]; thigh.rotation.x=q[3*i+1]; calf.rotation.x=q[3*i+2];
    });
  }
  // Exact inverse rigid-body motion during support. In swing a smooth phase
  // rewind returns the foot to the next foothold with continuous velocity.
  function gait(t,walkStrength=1,turnStrength=0) {
    const walk=bounded(walkStrength,-1,1), turn=bounded(turnStrength,-1,1);
    const v=260*walk, omega=.82*turn, period=.65, duty=.6;
    const lift=52*Math.max(Math.abs(walk),Math.abs(turn));
    return legs.flatMap(({side,end})=>{
      const phase=wrap(t/period+(side===end?0:.5));
      const swing=clamp((phase-duty)/(1-duty),0,1);
      const dt=period*(phase-duty/2-swing*swing*(3-2*swing));
      const a=omega*dt, x0=side*stance, z0=end*halfLength;
      const dx=x0*cos(a)-z0*sin(a)+(omega ? 2*v/omega*sin(a/2)**2 : 0)-side*halfWidth;
      const dz=x0*sin(a)+z0*(cos(a)-1)-(omega ? v/omega*sin(a) : v*dt);
      const dy=height-toe-lift*sin(PI*swing)**2;
      const down=sqrt(dx*dx+dy*dy-offset*offset);
      const bend=acos(clamp(hypot(down,dz)/(2*length),0,1));
      return [atan2(dx,dy)-atan2(side*offset,down),atan2(-dz,down)+bend,-2*bend];
    });
  }
  set();
  return {group,joints,set,gait};
}

export function arm() {
  const {link,box,cyl,hub}=parts();
  const group=new T.Group();
  group.name='PiLab Manipulator';
  const height=135, upper=254, lower=230, fingerLink=48, reach=308;
  const grasp=Math.asin(40/(2*fingerLink)), open=.79, angle=.64;
  // The final three joint axes intersect the wrist centre. At pitch sum pi
  // the tool points straight down, and matched base/tool yaw keeps the box square.
  function solve(yaw,y,gap,radius=reach) {
    const rise=y+108+fingerLink*cos(gap)-height;
    const elbow=acos(clamp((radius**2+rise**2-upper**2-lower**2)/(2*upper*lower),-1,1));
    const shoulder=atan2(radius,rise)-atan2(lower*sin(elbow),upper+lower*cos(elbow));
    return [yaw,shoulder,elbow,0,PI-shoulder-elbow,yaw,gap];
  }
  const home=solve(-angle,164,open);
  const joints=[
    joint('base_yaw',-PI,PI,home[0]),joint('shoulder_pitch',-1.35,1.65,home[1]),
    joint('elbow_pitch',-2.65,2.65,home[2]),joint('forearm_roll',-PI,PI,0),
    joint('wrist_pitch',-2.15,2.15,home[4]),joint('tool_roll',-PI,PI,home[5]),
    joint('gripper',0,.87,open)
  ];
  cyl(group,dark,99,16,0,8,0,'y',96);
  for (let i=0;i<8;i++) {
    const a=i*PI/4;
    cyl(group,alloy,6,4,86*sin(a),17,86*cos(a));
    cyl(group,rubber,3.5,5,86*sin(a),18,86*cos(a));
  }
  cyl(group,alloy,77,28,0,30,0,'y',72);
  cyl(group,rubber,71,7,0,47,0);
  cyl(group,aqua,70,4,0,51,0);
  const base=link(group,joints[0].name,0,height);
  cyl(base,blue,70,43,0,-61,0,'y',60);
  for (const side of sides) box(base,blue,27,97,78,side*47,-27,0,13);
  const shoulder=link(base,joints[1].name);
  const elbow=link(shoulder,joints[2].name,0,upper);
  const roll=link(elbow,joints[3].name,0,lower);
  const wrist=link(roll,joints[4].name);
  const tool=link(wrist,joints[5].name);
  hub(shoulder,55,126,blue,1);
  cyl(shoulder,alloy,46,8,-66,0,0,'x');
  box(shoulder,ivory,68,upper,76,0,upper/2,0,26);
  for (const side of sides) {
    box(shoulder,alloy,7,142,45,side*33,upper/2,0,3);
    box(shoulder,blue,6,108,15,side*37,upper/2,0,3);
    for (const y of [64,upper-64]) cyl(shoulder,dark,4,5,side*37,y,0,'x');
  }
  hub(elbow,48,99,blue,-1);
  cyl(elbow,alloy,39,8,53,0,0,'x');
  cyl(elbow,ivory,38,125,0,86,0,'y',31);
  cyl(elbow,dark,35,19,0,143,0);
  cyl(elbow,aqua,35,4,0,148,0);
  cyl(roll,blue,34,40,0,-57,0,'y',31);
  for (const side of sides) box(roll,blue,14,70,42,side*29,-22,0,6);
  hub(wrist,31,75,alloy,1);
  cyl(wrist,ivory,22,37,0,29,0);
  cyl(wrist,dark,27,7,0,47,0);
  cyl(tool,alloy,27,10,0,55,0);
  box(tool,dark,70,27,53,0,70,0,6);
  box(tool,aqua,32,6,3,0,69,27,1);
  const fingers=sides.map(side=>{
    const rocker=link(tool,'rocker',side*13,78);
    for (const s of sides) {
      box(rocker,alloy,11,fingerLink+8,8,0,fingerLink/2,s*14,4);
      for (const y of [0,fingerLink]) cyl(rocker,blue,6,11,0,y,s*14,'z');
    }
    const finger=link(rocker,'jaw',0,fingerLink);
    box(finger,dark,10,58,26,0,23,0,3);
    box(finger,rubber,3,39,24,-side*6.5,30,0,1);
    box(finger,amber,2,22,12,side*5,26,0,1);
    return {rocker,finger,side};
  });
  const payload=link(group,'payload',-reach*sin(angle),30,reach*cos(angle));
  box(payload,amber,50,60,50,0,0,0,4);
  box(payload,ivory,17,60.4,50.4,0,0,0,1);
  box(payload,dark,8,4,1,0,13,25.5);

  function set(values=[]) {
    const q=joints.map(({min,max,home},i)=>bounded(values[i],min,max,home));
    base.rotation.y=q[0]; shoulder.rotation.x=q[1]; elbow.rotation.x=q[2];
    roll.rotation.y=q[3]; wrist.rotation.x=q[4]; tool.rotation.y=q[5];
    for (const {rocker,finger,side} of fingers) {
      rocker.rotation.z=-side*q[6];
      finger.rotation.z=side*q[6];
    }
  }
  function pick(t) {
    const phase=wrap(t/12)*12, sign=phase<6 ? -1 : 1, u=phase%6;
    const ease=(start,end)=>T.MathUtils.smootherstep(u,start,end);
    const yaw=sign*angle*(1-2*ease(2.3,3.7));
    const close=ease(.8,1.3)-ease(4.7,5.2);
    const up=ease(1.3,2.3)-ease(3.7,4.7);
    const blockY=30+134*up;
    payload.position.set(reach*sin(yaw),blockY,reach*cos(yaw));
    return solve(yaw,blockY+134*(1-ease(0,.8)+ease(5.2,6)),open+(grasp-open)*close);
  }
  set();
  function target(x,y,z,gap){
    // Target at the centre of the two contact pads in arm-local millimetres.
    // Keep the wrist vertical. Reject unreachable goals before clamping acos.
    if(![x,y,z,gap].every(Number.isFinite)||y<23)return null;
    const radius=Math.hypot(x,z),rise=y+108+fingerLink*cos(gap)-height;
    const span=Math.hypot(radius,rise);
    if(radius<100||span>upper+lower||span<Math.abs(upper-lower))return null;
    const q=solve(atan2(x,z),y,gap,radius);
    return q.every((v,i)=>v>=joints[i].min&&v<=joints[i].max)?q:null;
  }
  return {group,joints,set,pick,target};
}
