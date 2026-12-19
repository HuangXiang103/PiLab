import * as T from 'three';

// Scene coordinates in metres. ROS X forward = +Z here, ROS Y left = +X.
const {sin,cos,PI,hypot,abs}=Math, {clamp,radToDeg,degToRad}=T.MathUtils;
const V=(x,y,z)=>new T.Vector3(x,y,z), TAU=2*PI, limit=5.95;
const steel=0x30434e, silver=0xb8c8cf, white=0xf2f5f5, teal=0x079a87, black=0x142129, yellow=0xf6ad3e;
import {mark,box,bolt,cyl,group,C,pack} from './metal.js';
export const places=['仓储中心','户外堆场','障碍训练场','智能工厂','园区步道','果园巡检','驾驶测试道','物流分拣站'];
const add=(parent,node,x=0,y=0,z=0)=>{
  parent.add(node); node.position.set(x,y,z); return node;
};
const link=(p,...xyz)=>add(p,new T.Group(),...xyz);

// The markings live on the floor itself so orbit, nose camera and top view agree.
function floorTexture(index) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d'), scale=2048/12;
  c.translate(1024,1024); c.scale(scale,scale);
  function rect(color,x,z,w,d){c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);}
  rect(['#b9c1c8','#89979e','#d6e0e4','#b0bac9','#82966b','#999259','#656e76','#acbcc9'][index],0,0,12,12);
  for(let n=-6;n<=6;n+=.5)for(const flip of [false,true]){
    const w=n%1?.005:.011;
    rect(n%1?'#0e3f4310':'#33595a21',flip?n:0,flip?0:n,flip?w:12,flip?12:w);
  }
  for(const s of [-1,1]) {
    if(index===0) {
      rect('#ddddc8',s*1.81,0,.11,12); rect('#e9b450',s*1.81,0,.075,12);
      for(let i=-6;i<6;i+=.5)rect('#eef1db',s*1.3,i,.04,.24);
    } else if(index===1){
      rect('#708c6e',s*5.5,0,1,12);
      rect('#f0ead4',s*1.72,0,.08,12);
      for(let i=-5;i<6;i++)rect('#ffcf67',s*4.2,i,1.5,.044);
    } else if(index===2){
      rect('#218d84',s*5.52,0,.06,11.1); rect('#218d84',0,s*5.52,11.1,.06);
      rect('#269d8744',s*4.4,s*4.5,1.95,1.96);
      for(let i=0;i<12;i++)rect(i%2?'#334f58':'#ffffff',s*4.4+(i-5.5)*.16,s*3.55,.16,.16);
    }
  }
  paintFloor(index,c,rect);
  c.lineWidth=.016; c.strokeStyle=index===2?'#41877c':'#ffffffaa';
  c.beginPath(); c.arc(0,0,.87,0,TAU); c.stroke();
  c.fillStyle=index===2?'#197b6c':'#ffffffce';
  c.beginPath();c.moveTo(0,1.14);c.lineTo(-.115,.96);c.lineTo(.115,.96);c.fill();
  c.font='bold 0.18px Arial';c.textAlign='center';
  c.fillText(['A   /   01','YARD   02','TEST   03','FAB   04','PARK   05','FARM   06','DRIVE   07','SORT   08'][index],0,-1.04);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

export function environment(index) {
  const group=new T.Group(), obstacles=[];
  const floor=add(group,new T.Mesh(new T.PlaneGeometry(12,12),
    new T.MeshStandardMaterial({map:floorTexture(index),roughness:.88})));
  floor.rotation.x=-PI/2;floor.receiveShadow=true;
  const batches=new Map(), transform=new T.Object3D();
  function shape(key,color,x,y,z,w,h,d,ry=0) {
    if(!batches.has(key)) batches.set(key,[]);
    transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.rotation.set(0,ry,0);transform.updateMatrix();
    batches.get(key).push([transform.matrix.clone(),color]);
  }
  const b=(...p)=>shape('box',...p);
  function obstacle(x,z,w,d,h=2.6){obstacles.push({h,x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2});}
  function crate(x,y,z,w=.47,h=.4,d=.43){
    b(0xc58b50,x,y+h/2,z,w,h,d); b(0xeac892,x,y+h/2+.001,z,w*.21,h+.003,d+.004);
    b(0xf0e6d7,x,y+h*.62,z,w+.006,h*.30,d*.34);
  }
  function cone(x,z){
    obstacle(x,z,.32,.32,.49); b(steel,x,.025,z,.32,.05,.32);
    shape('cone',0xfa8c2a,x,.265,z,.135,.44,.135);
    shape('cyl',white,x,.288,z,.085,.065,.085);
  }
  for(const s of [-1,1]){
    const wall=[0,3,7].includes(index)?3.2:.32;
    b(0x819697,0,wall/2,s*6,12,wall,.09); b(0x94a7a6,s*6,wall/2,0,.09,wall,12);
    if(index===0){
      for(let i=-5;i<=5;i++) {
        b(0x47616e,i,1.59,s*5.92,.076,3.2,.1);
        b(0xd6edee,i+.5,2.54,s*5.93,.88,.72,.06);
        b(0x47616e,s*5.92,1.59,i,.1,3.2,.08);
      }
      b(steel,0,1.11,s*5.85,2.7,2.22,.12);
      for(let i=0;i<11;i++)b(0x879ba6,0,i*.18+.12,s*5.75,2.42,.167,.09);
      b(yellow,0,2.16,s*5.76,2.58,.1,.11);
      for(const end of [-1,1]) {
        const x=s*3,z=end*2.56;
        obstacle(x,z,1.19,3.74);
        for(const side of [-1,1])for(const offset of [-1.8,0,1.8]){
          b(0x285679,x+side*.55,1.31,z+offset,.09,2.62,.09);
          b(yellow,x+side*.55,.20,z+offset,.13,.4,.13);
        }
        for(let level=0;level<3;level++) {
          const y=level*.84+.15;
          b(0xe7863d,x,y,z,1.16,.10,3.68);
          for(let j=0;j<6;j++) if((j+level*2+end+s)%5)
            crate(x,y+.05,z+(j-2.5)*.59,1,.42+.11*((j+level)%3),.53);
        }
      }
      const x=1.24*s,z=2.16*s;
      obstacle(x,z,.81,.8,.62);
      b(0x9c7047,x,.065,z,.81,.13,.8); crate(x,.13,z,.68,.49,.69);
      cone(.97*s,-1.83*s);
    } else if(index===1){
      for(const end of [-1,1]){
        const x=3.65*s,z=2.67*end,c=s===end?0x38808b:0xd77138;
        obstacle(x,z,1.85,3.52);b(c,x,.96,z,1.79,1.92,3.5);
        for(const side of [-1,1]) {
          for(let j=-8;j<=8;j++)b(c,x+side*.907,.97,z+j*.197,.055,1.75,.085);
          b(silver,x+side*.34,.98,z-end*1.772,.042,1.73,.04);
        }
        b(white,x,1.42,z-end*1.77,.5,.13,.05);
      }
      for(let i=0;i<6;i++){
        const x=s*5.54,z=i*1.93-4.82;
        b(0x886d4c,x,.58,z,.18,1.16,.18);
        shape('crown',i%2?0x5d9063:0x7ba054,x,1.57,z,.76,1.03,.71,i);
        obstacle(x,z,.32,.32);
      }
      for(let i=0;i<4;i++)cone(s*(1.12+i*.15),s*(.99+i*.73));
      for(let i=0;i<7;i++)b(0x92a9ad,4*i-12,1.3,s*12,3.8,2.6+.8*(i%3),4);
    } else if(index===2){
      for(const [x,z,w,d] of [[2.65,1.4,3,.2],[1.82,-1.3,.25,2.2],[3.72,2.14,.2,1.5],[.7,3.19,1.04,.19]]) {
        obstacle(x*s,z*s,w,d,.55);
        b(0x7b949d,x*s,.24,z*s,w,.48,d);
        b(s===1?0x158f85:0x347bc9,x*s,.49,z*s,w+.02,.065,d+.02);
      }
      for(let i=0;i<4;i++)cone(s*(1.5+i*.68),-s*3.65);
      for(let i=-5;i<=5;i++)b(i%2?white:steel,i,.34,s*5.98,.96,.07,.1);
    }
  }
  build(index,{group,b,shape,obstacle,cone,crate});
  // One saturated red, physically visible fiducial in every scene.
  obstacle(0,3.85,.54,.27,.89);
  b(steel,0,.04,3.85,.48,.08,.27); b(steel,0,.33,3.85,.062,.64,.06);
  b(white,0,.58,3.85,.62,.62,.08);
  const disc=add(group,new T.Mesh(new T.CylinderGeometry(.258,.258,.091,56),new T.MeshBasicMaterial({color:0xef2538})),0,.58,3.85);
  disc.rotation.x=PI/2;
  const geometries={box:()=>new T.BoxGeometry(),cyl:()=>new T.CylinderGeometry(1,1,1,16),
    cone:()=>new T.CylinderGeometry(.15,1,1,18),crown:()=>new T.DodecahedronGeometry(1)};
  for(const [key,items] of batches){
    const mesh=new T.InstancedMesh(geometries[key](),new T.MeshStandardMaterial({roughness:.75}),items.length);
    items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(c));});
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return {group,obstacles};
}

// A horizontal scan in ROS order, ahead then left. The perimeter is a physical stop.
export function range(x,z,yaw,obstacles,alt=0) {
  const dx=sin(yaw)||1e-12, dz=cos(yaw)||1e-12;
  let near=Math.min((Math.sign(dx)*limit-x)/dx,(Math.sign(dz)*limit-z)/dz,12);
  for(const o of obstacles) {
    if(alt>(o.h??3))continue;
    const a=(o.x1-x)/dx,b=(o.x2-x)/dx,c=(o.z1-z)/dz,d=(o.z2-z)/dz;
    const start=Math.max(Math.min(a,b),Math.min(c,d),0);
    if(start<=Math.min(Math.max(a,b),Math.max(c,d)))near=Math.min(near,start);
  }
  return near;
}
export function overlaps(x,z,r,obstacles,alt=0) {
  return Math.max(abs(x),abs(z))+r>limit || obstacles.some(o=>alt<=(o.h??3)&&
    (x-clamp(x,o.x1,o.x2))**2+(z-clamp(z,o.z1,o.z2))**2<r*r);
}


function paintFloor(i,c,rect){
  let seed=9;
  const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  if(i===3||i===7){
    for(const side of [-1,1]){
      rect('#8196aa',side*4.2,0,3.5,12);rect('#efc364',side*2.21,0,.08,12);
      rect('#f3f7fc',side*2.29,0,.022,12);
      for(let j=-5;j<6;j++){
        rect('#eaeef1',side*1.6,j,.07,.45);
        if(i===7)rect('#41638575',side*4.2,j,2.75,.08);
      }
    }
    if(i===3)for(const s of [-1,1])for(const t of [-1,1])rect('#ffbf4355',s*1.07,t*1.08,.26,.26);
  }else if(i===4){
    rect('#bab9ae',0,0,12,2.6);rect('#bab9ae',0,0,2.6,12);
    for(const side of [-1,1]){
      rect('#e2d9bc',side*1.3,0,.07,12);rect('#e2d9bc',0,side*1.3,12,.07);
    }
    for(let n=-6;n<6;n+=.65){
      rect('#8183797e',0,n,2.62,.012);rect('#8183797e',n,0,.012,2.62);
    }
  }else if(i===5){
    for(let n=-4.5;n<=4.5;n+=3){
      rect('#6d824b',n,0,1.2,12);rect('#856343',n,0,.55,12);
      for(const s of [-1,1])rect('#c1a074',n+1.08*s,0,.21,12);
    }
  }else if(i===6){
    for(const s of [-1,1]){
      rect('#e1e3d9',s*2.52,0,.072,12);
      for(let i=0;i<7;i++)rect('#f1f2eaff',s*(.12+i*.34),3.2,.2,1.16);
      for(let j=-6;j<6;j++)rect('#f7f5d0',s*.55,j+.5,.041,.32);
      for(let j=-6;j<6;j++)rect('#f9c44e',s*3.88,j,2,.045);
    }
  }
  c.globalAlpha=.11;
  for(let j=0;j<37000;j++){
    const k=.003+rnd()*.013;rect(j%2?'#fff':'#2f4235',rnd()*12-6,rnd()*12-6,k,k);
  }
  c.globalAlpha=1;
}
function build(i,{group:g,b,shape,obstacle,cone,crate}){
  function tree(x,z,s,j){
    obstacle(x,z,.42,.42,1.95*s);
    shape('cyl',0x79513b,x,.65*s,z,.125*s,1.3*s,.125*s);
    for(let a=0;a<4;a++){
      const t=a*PI/2+j*.37;
      shape('crown',[0x6fa363,0x5b924d,0x82ab53,0x64974d][a],x+.31*s*cos(t),
        (1.47+.14*(a%2))*s,z+.31*s*sin(t),s*.57,s*.75,s*.59,t);
      if(i===5)for(let n=0;n<3;n++){
        shape('crown',n%2?0xff983a:0xfcbd45,x+.77*s*cos(t+n*.38),(1.35+n*.16)*s,z+.77*s*sin(t+n*.38),.071,.065,.071);
      }
    }
  }
  function station(x,z,s){
    obstacle(x,z,1.7,2.12,2.27);
    b(0x344359,x,.14,z,1.75,.23,2.1);b(0xe0e5ee,x,1.2,z,1.67,1.98,1.99);
    b(0x2c4655,x-.842*s,1.3,z,.03,1.32,1.87);
    b(0x305eab,x,.41,z,1.69,.26,2.02);
    for(const d of [-1,1]){
      b(0x6c9098,x-.88*s,1.36,z+d*.45,.06,.93,.78);
      b(0xb5c9d7,x-.93*s,1.39,z+d*.12,.07,.61,.055);
      b(0x40536b,x+.81*s,1.18,z+d*.95,.085,2.13,.062);
    }
    b(steel,x-.96*s,1.19,z-.87,.33,.61,.43);
    b(0x57decb,x-1.14*s,1.26,z-.88,.06,.29,.34);
    for(let j=-2;j<=2;j++)b(0x899aae,x-.17*s,.9+j*.08,z+1,.75,.035,.033);
    b(steel,x+.54*s,2.31,z,.042,.52,.042);
    for(let j=0;j<3;j++)shape('cyl',[0x1ac48b,0xf8b320,0xc96154][j],x+.54*s,2.51+j*.1,z,.075,.094,.075);
  }
  for(const s of [-1,1]){
    if([0,3,7].includes(i)){
      for(const side of [-1,1])for(let j=0;j<3;j++){
        const x=s*(1.97+j*1.45);
        b(0x465564,x,2.71,5.87*side,1.38,.70,.07);
        b(0xd4e8f4,x,2.71,5.82*side,1.25,.56,.12);
        b(0xeaf7fa,x,2.71,5.75*side,.053,.56,.035);
      }
      for(let n=-5;n<=5;n++){
        b(0x607084,s*5.88,1.55,n,.12,3.1,.07);
        b(0xd8e4ee,s*5.91,2.42,n+.5,.17,.71,.93);
        b(0x4c5c6b,s*5.9,.16,n,.11,.27,1.03);
      }
      for(let n=-4;n<5;n+=2)b(0xa1b1be,n,3.38,5.76*s,.11,.13,.27);
      b(0xf3cc76,0,2.3,s*5.76,2.8,.17,.095);
      if(i!==0){
        b(steel,0,1.1,5.87*s,3.1,2.24,.12);
        for(let j=0;j<12;j++)b(0x8192a2,0,.13+j*.17,s*5.78,2.84,.16,.1);
      }
      for(const d of [-1,1]){
        b(0x2c4769,1.9*d,1.69,5.72*s,.84,.72,.081);
        mark(g,(i===0?'A':i===3?'F':'S')+' - 0'+(d>0?1:2),d*1.9,1.69,s*5.669,.71,.25,s>0?'rear':'front');
      }
    }
    if(i===0){
      for(const u of [-1,1])for(const row of [-1,1]){
        const x=s*3+u*.54,z=2.56*row;
        for(let n=0;n<3;n++)for(let j=-2;j<=2;j++){
          b(0xf5eff1,x,.182+n*.84,z+j*.61,.095,.064,.21);
          b(0x434d50,x,.18+n*.84,z+j*.61,.1,.041,.065);
        }
        for(const end of [-1,1]){
          const f=z+1.78*end;
          for(let n=0;n<3;n++)b(0x2365a4,x,n*.84+.54,f,.076,.65,.09);
        }
      }
      for(const a of [-1,1]){
        const x=1.24*s,z=2.16*s;
        b(0x74502c,x,.069,z+a*.35,.825,.069,.061);
        b(0xad7b47,x,.091,z+a*.33,.825,.05,.11);
      }
    }
    if(i===3)for(let j=-1;j<=1;j++){
      station(s*3.31,j*3.27,s);
      if(j!==0)cone(s*1.94,j*3.2);
    }
    if(i===4){
      for(const d of [-1,1]){
        tree(s*3.91,d*2.83,1.14,d);tree(s*2.63,d*4.86,.89,s);
        obstacle(s*2.05,d*2.62,.61,1.86,.9);
        for(let j=-2;j<=2;j++)b(0xa4673e,s*(2.05+j*.117),.47,d*2.62,.106,.062,1.76);
        for(let j=0;j<3;j++)b(0xbf8051,s*2.31,.57+j*.13,d*2.62,.064,.11,1.76);
        for(const u of [-1,1])b(0x304452,s*2.06,.235,d*2.62+u*.71,.57,.47,.06);
        obstacle(s*1.54,d*4.95,.19,.19,2.2);
        shape('cyl',steel,s*1.54,1.06,d*4.95,.039,2.12,.039);
        shape('cyl',white,s*1.54,2.11,d*4.95,.18,.24,.18);
      }
      for(let n=0;n<8;n++)b(0x91aab2,3*n-10,1.9,s*10,2.72,3.5+n%3*1.5,3.9);
    }
    if(i===5){
      for(const d of [1.5,4.5])for(let j=-2;j<=2;j++)tree(d*s,j*2.29,.88+(j%2)*.04,j);
      for(let j=-6;j<=6;j++)b(0x946848,j,.56,5.89*s,.08,1.1,.08);
      for(const y of [.28,.82])b(0xc29768,0,y,s*5.83,12,.13,.04);
      for(let j=-5;j<=5;j++)shape('crown',0x788e67,j*3,0,s*15,5,2+(j%3),5);
    }
    if(i===6){
      for(let j=-5;j<=5;j++){
        b(j%2?0x252c35:0xf0aa34,2.64*s,.105,j,.24,.21,.97);
        if(j%3===0)cone(s*1.72,j+.57);
      }
      obstacle(s*2.64,0,.24,11,.21);
      for(const z of [-3,0,3]){
        const x=4.55*s;
        obstacle(x,z,1.35,2.68,.98);
        b(0x2b3a4c,x,.38,z,1.25,.41,2.64);b(s>0?0x356cba:0xd59031,x,.6,z,1.31,.19,2.59);
        b(0x424f5b,x,.82,z-.18,1.19,.38,1.51);b(s>0?0x356cba:0xd59031,x,1.04,z-.18,1.21,.09,1.5);
        for(const d of Sides)for(const a of Sides)b(black,x+d*.6,.24,z+a*.86,.21,.41,.46);
      }
    }
    if(i===7){
      for(const d of Sides){
        const x=3.32*s,z=2.76*d;
        obstacle(x,z,1.86,3.17,.99);
        b(0x4c627b,x,.65,z,1.75,.21,3.28);
        for(const side of Sides){
          b(0x2866bd,x+side*.88,.76,z,.13,.22,3.32);
          for(let k=-1;k<=1;k++)b(0x465674,x+side*.72,.33,z+k*1.41,.12,.68,.19);
        }
        for(let i=-9;i<=9;i++)b(0xb3c0cd,x,.799,z+i*.167,1.66,.087,.14);
        for(let i=-1;i<=1;i++)crate(x+.13*i,.85,z+i*.99,.75,.48,.59);
        b(0x173055,x,1.58,z+d*1.51,1.77,.31,.1);
        mark(g,'DOCK   0'+(d===s?1:2),x,1.58,z+d*1.45,1.18,.24,d>0?'rear':'front');
      }
      for(let j=-1;j<=1;j++)b(0xfac163,s*1.79,.006,j*1.78,.32,.012,.079);
    }
  }
}
const Sides=[-1,1];
export const propTypes={
  cone:['路锥',.32,.32,.47],crate:['货箱',.55,.52,.43],wall:['隔离栏',1.16,.21,.46],target:['红色标靶',.54,.23,.9],
  pallet:['托盘',1.2,1,.144],drum:['料桶',.58,.58,.88],rack:['货架',1.34,.6,1.82],post:['防撞柱',.26,.26,.8]
};
export function propBounds({kind,x,z,turn=0}){
  const [,w,d,h]=propTypes[kind],a=(turn%2?d:w)/2,b=(turn%2?w:d)/2;
  return {x1:x-a,x2:x+a,z1:z-b,z2:z+b,h};
}
// All instances of a given prop share their immutable geometry and materials.
const masters=new Map();
export function makeProp(kind,x,z,turn=0){
  if(!masters.has(kind))masters.set(kind,propGeometry(kind));
  const group=masters.get(kind).clone();
  group.position.set(x,0,z);group.rotation.y=turn*PI/2;
  return {group,obstacles:propBounds({kind,x,z,turn}),kind,x,z,turn};
}
function propGeometry(kind){
  const g=new T.Group();
  const [,w,d,h]=propTypes[kind];
  if(kind==='cone'){
    box(g,C.black,.32,.046,.32,0,.023,0,.015);
    cyl(g,0xff6f18,.14,.414,0,.243,0,'y',.026);
    cyl(g,white,.09,.066,0,.257,0,'y',.072);
  }else if(kind==='wall'){
    box(g,steel,w,h,d,0,h/2,0,.033);box(g,C.amber,w+.01,.11,d+.019,0,h*.73,0,.02);
    for(let i=-4;i<=4;i++)box(g,C.black,.055,.105,d+.024,i*.113,h*.73,0).rotation.z=-.45;
  }else if(kind==='target'){
    box(g,steel,w,.065,d,0,.032,0);box(g,steel,.05,.65,.07,0,.33,0);
    box(g,white,.54,.55,.074,0,.61,0,.019);
    cyl(g,new T.MeshBasicMaterial({color:0xef2538}),.23,.08,0,.61,0,'z',.23,40);
  }else if(kind==='pallet'){
    for(const s of [-1,0,1]){
      box(g,0xb38250,.15,.023,d,.51*s,.0115,0);
      for(const n of [-1,0,1])box(g,0xac7643,.13,.078,.13,.51*s,.062,.413*n);
      box(g,0xdfac74,w,.02,.16,0,.111,.413*s);
    }
    for(let i=-3;i<=3;i++)box(g,i%2?0xeabd82:0xdba267,.147,.023,d,i*.175,.1325,0,.003);
  }else if(kind==='drum'){
    cyl(g,0x24579a,.278,.865,0,.434,0,'y',.278,28);
    for(const y of [.019,.3,.6,.86])cyl(g,0x3874b9,.29,.029,0,y,0,'y',.29,28);
    cyl(g,0xeef3fa,.28,.152,0,.45,0,'y',.28,28);
    cyl(g,steel,.038,.02,.13,.87,.11);
  }else if(kind==='rack'){
    for(const s of [-1,1])for(const n of [-1,1]){
      box(g,0x28559a,.052,h,.052,.636*s,h/2,.268*n,.005);
      box(g,yellow,.067,.16,.063,.636*s,.08,.268*n);
    }
    for(const y of [.135,.86,1.61]){
      box(g,silver,w-.1,.04,d-.07,0,y,0);
      for(const s of [-1,1])box(g,0xf7913e,w,.077,.041,0,y-.016,.279*s);
    }
    for(const [x,y] of [[.26,.356],[-.27,1.08]]){
      box(g,0xc99457,.45,.397,.419,x,y,0,.007);
      box(g,0xf4ca92,.09,.4,.422,x,y,0);
      box(g,white,.12,.073,.005,x+.13,y,.213);
    }
  }else if(kind==='post'){
    box(g,steel,.26,.036,.26,0,.018,0,.008);
    cyl(g,yellow,.086,.764,0,.418,0,'y',.086,20);
    for(const y of [.24,.5,.73])cyl(g,C.black,.088,.103,0,y,0,'y',.088,20);
    for(const x of [-.097,.097])for(const z of [-.097,.097])cyl(g,silver,.014,.02,x,.041,z);
  }else{
    box(g,0xc78f54,w,h,d,0,h/2,0,.01);
    box(g,0xeccb95,.082,h+.004,d+.004,0,h/2,0);
    for(const s of Sides)box(g,white,.147,.08,.006,w*.23,h*.57,s*d/2);
  }
  return pack(g);
}
