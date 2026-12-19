import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Illustrative envelopes in mm. Actual pin, flash and antenna options vary by vendor.
export const profiles={
  s3wroom:{name:'ESP32-S3-WROOM',label:'S3 DEVKIT',w:25.4,l:63,pins:22,pcb:0x212737,chip:'S3',usb:2},
  s3mini:{name:'S3 SuperMini',label:'S3 MINI',w:18,l:23,pins:8,pcb:0x242938,chip:'S3',usb:1},
  c3mini:{name:'C3 Mini',label:'C3 MINI',w:18,l:22.5,pins:8,pcb:0x1d3542,chip:'C3',usb:1},
  lolin32:{name:'LOLIN32',label:'LOLIN32',w:25.5,l:57,pins:19,pcb:0x165f99,chip:'32',usb:1}
};

export function createESP(kind='s3wroom'){
  const p=profiles[kind]??profiles.s3wroom, {w,l,pins,pcb}=p;
  const root=new THREE.Group();root.name=p.name;
  const buckets=new Map();
  function geom(g,c,x,y,z){
    g.translate(x,y,z);
    if(!buckets.has(c))buckets.set(c,[]);
    buckets.get(c).push(g);
  }
  const box=(x,y,z,a,b,d,c)=>geom(new THREE.BoxGeometry(a,b,d),c,x,y,z);
  const cyl=(x,y,z,r,h,c)=>geom(new THREE.CylinderGeometry(r,r,h,16),c,x,y,z);
  const gold=0xd3ab53,tin=0xbac4cc,dark=0x20242b,white=0xf3efe1;
  const mini=pins<10;
  box(0,-.65,0,w,1.3,l,pcb);
  const px=mini?7.62:11.12;
  for(let i=0;i<pins;i++)for(const s of [-1,1]){
    const z=(i-(pins-1)/2)*2.54,x=s*px;
    cyl(x,.04,z,1.01,.11,gold);cyl(x,.13,z,.58,.12,dark);
    cyl(x,-1.33,z,.98,.1,gold);cyl(x,-1.4,z,.58,.1,dark);
  }
  const label=(str,x,y,z,a,d,fg='#edf4ed',bg=null)=>{
    const cv=document.createElement('canvas');cv.width=384;cv.height=96;
    const c=cv.getContext('2d');
    if(bg){c.fillStyle=bg;c.fillRect(0,0,384,96);}
    c.textAlign='center';c.textBaseline='middle';c.font='bold 62px Arial';c.fillStyle=fg;c.fillText(str,192,49,370);
    const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(a,d),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.set(x,y,z);root.add(m);
  };
  if(mini){
    box(0,.63,-1,6.6,1.1,6.6,dark);
    for(let i=-4;i<=4;i++)for(const s of [-1,1]){
      box(i*.64,.24,-1+s*3.42,.32,.3,.7,tin);
      box(s*3.42,.24,-1+i*.64,.7,.3,.32,tin);
    }
    label('ESP32',0,1.22,-1.8,5.4,1.45);label(p.chip,0,1.22,.3,3.7,1.7);
    box(-1,.84,-l/2+1.52,6.7,1.6,2.4,kind==='s3mini'?0xeeeece:0xb53628);
    box(3.9,.76,-8.9,2.5,1.5,2.5,white);
    box(0,.53,-6,3.7,.95,1.8,tin);
    for(const s of [-1,1]){
      box(s*5.15,.65,4.3,2.55,1.2,3.2,tin);cyl(s*5.15,1.56,4.3,.94,.9,dark);
      for(let j=0;j<7;j++)box(s*5.17,.3,-6+j*1.08,1.45,.5,.55,j%2?tin:0x9d825e);
    }
  }else{
    const z0=-l/2+11.4;
    box(0,.38,z0,18,.74,23,0x15362c);
    box(0,1.78,z0+3,16.7,2.3,16.2,tin);
    for(let i=0;i<8;i++){
      box(-7.7+i*2,.8,z0-8.4,.37,.13,4.3,gold);
      box(-6.7+i*2,.8,z0-8.4+(i%2===0?-2:2),2.3,.15,.38,gold);
    }
    for(let j=0;j<13;j++)for(const s of [-1,1])box(s*9.02,.6,z0-4.7+j*1.23,1,.5,.72,gold);
    label('ESPRESSIF',0,2.96,z0,13.3,2.55,'#414f58');
    label('ESP32-'+p.chip,0,2.96,z0+4.6,11,2.4,'#414f58');
    label(p.label,0,.08,1,15,2.8);
    box(-3,.65,7,5.5,1.2,5.5,dark);box(4.6,.8,7.5,3.3,1.55,6,dark);
    for(let i=0;i<10;i++)for(const s of [-1,1])box(s*8,.34,3+i*1.19,2.1,.68,.7,i%3?tin:0x9e8258);
    for(const s of [-1,1]){
      box(6*s,.72,l/2-12,4.3,1.3,4.3,tin);cyl(6*s,1.8,l/2-12,1.58,1,dark);
      box(5*s,.6,13.5,1.6,1.2,1.8,s>0?0x72bd97:0xcc5946);
    }
    if(kind==='lolin32')box(-6,2.3,l/2-4.2,7,4.4,6,white);
  }
  for(const x of p.usb===2?[-5.1,5.1]:[kind==='lolin32'?4:0]){
    box(x,1.5,l/2-2,8.6,3.1,6.5,tin);
    box(x,1.5,l/2+1.27,7.58,2.12,.15,dark);
    box(x,1.5,l/2+1.39,5.6,.42,.16,0x66717a);
  }
  for(const [c,items] of buckets){
    const m=new THREE.Mesh(mergeGeometries(items),new THREE.MeshStandardMaterial({color:c,metalness:[gold,tin].includes(c)?.46:.12,roughness:.51}));
    m.castShadow=m.receiveShadow=true;root.add(m);items.forEach(g=>g.dispose());
  }
  return root;
}
