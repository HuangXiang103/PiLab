// Manufacturing units are millimetres. Y up, Z forward and X to the robot's left.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PI=Math.PI, tau=PI*2, v=(...xyz)=>new T.Vector3(...xyz);
export const C={slate:0x363d49,steel:0x65707e,black:0x161c25,tyre:0x21252d,matte:0x323740,
  alloy:0xb7bec8,white:0xedeff3,orange:0xf47722,amber:0xffac2e,blue:0x3265dc,red:0xe34227,
  brass:0xd7a55b,glass:0x0b223b,aqua:0x46f4e1,pcb:0x107467,ink:0x152035};
export const add=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
export function group(p,name='',x=0,y=0,z=0){
  const g=add(p,new T.Group(),x,y,z);g.name=name;return g;
}
const mats=new Map(), geos=new Map();
export function mat(c){
  if(c?.isMaterial)return c;
  if(!mats.has(c)){
    const metal=[C.steel,C.alloy,C.brass].includes(c), rubber=[C.tyre,C.matte].includes(c);
    const m=new T.MeshStandardMaterial({color:c, metalness:metal?.77:rubber?.01:.24,
      roughness:metal?.31:rubber?.84:c===C.glass?.12:.46});
    if(c===C.aqua)m.emissive.set(0x038d78);
    mats.set(c,m);
  }
  return mats.get(c);
}
function geo(k,fn){
  if(!geos.has(k))geos.set(k,fn());
  return geos.get(k);
}
export function mesh(p,g,c,x,y,z){
  const m=add(p,new T.Mesh(g,mat(c)),x,y,z);
  m.castShadow=m.receiveShadow=true;return m;
}
export function box(p,c,w,h,d,x=0,y=0,z=0,r=0){
  const g=geo(['b',w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d));
  return mesh(p,g,c,x,y,z);
}
export function cyl(p,c,r,h,x=0,y=0,z=0,axis='y',top=r,n=r<5?12:40){
  const g=geo(['c',r,h,top,n].join(),()=>new T.CylinderGeometry(top,r,h,n));
  const m=mesh(p,g,c,x,y,z);
  if(axis==='x')m.rotation.z=-PI/2;
  if(axis==='z')m.rotation.x=PI/2;
  return m;
}
export function ring(p,c,r,t,x=0,y=0,z=0,axis='y'){
  const g=geo(['r',r,t].join(),()=>new T.TorusGeometry(r,t,8,r<8?20:56));
  const m=mesh(p,g,c,x,y,z);
  if(axis==='x')m.rotation.y=PI/2;
  if(axis==='y')m.rotation.x=PI/2;
  return m;
}
export function ball(p,c,r,x,y,z){
  return mesh(p,geo('s'+r,()=>new T.SphereGeometry(r,20,12)),c,x,y,z);
}
export function bolt(p,x,y,z,r=2.7,axis='y',s=1){
  const offset=(l)=>[x+(axis==='x'?s*l:0),y+(axis==='y'?s*l:0),z+(axis==='z'?s*l:0)];
  cyl(p,C.steel,r*1.1,r*.27,x,y,z,axis);
  cyl(p,C.alloy,r*.86,r*.55,...offset(r*.34),axis,r*.82,12);
  cyl(p,C.black,r*.48,.15,...offset(r*.64),axis,r*.48,6);
}
export function cable(p,c,r,points){
  const line=new T.CatmullRomCurve3(points.map(a=>v(...a)));
  return mesh(p,new T.TubeGeometry(line,Math.max(12,points.length*4),r,7,false),c);
}
// Rounded, through-cut CNC plates. Each hole is a real opening even at low viewing angles.
export function plate(p,c,w,d,h,x,y,z,r=8,holes=[]){
  const outline=new T.Shape();
  function path(path,cx,cy,a,b,r){
    const l=cx-a/2,u=cy+b/2,q=cx+a/2,bottom=cy-b/2;
    path.moveTo(l+r,u);path.lineTo(q-r,u);path.quadraticCurveTo(q,u,q,u-r);
    path.lineTo(q,bottom+r);path.quadraticCurveTo(q,bottom,q-r,bottom);
    path.lineTo(l+r,bottom);path.quadraticCurveTo(l,bottom,l,bottom+r);
    path.lineTo(l,u-r);path.quadraticCurveTo(l,u,l+r,u);
  }
  path(outline,0,0,w,d,r);
  for(const [a,b,dia,len] of holes){
    const hole=new T.Path();
    if(len)path(hole,a,-b,dia,len,dia*.49);
    else hole.absarc(a,-b,dia/2,0,tau,false);
    outline.holes.push(hole);
  }
  const g=new T.ExtrudeGeometry(outline,{depth:h-.6,bevelSegments:1,steps:1,
    bevelThickness:.3,bevelSize:.32,curveSegments:4});
  g.rotateX(-PI/2);
  return mesh(p,g,c,x,y-h/2+.3,z);
}
export function mark(p,text,x,y,z,w,h,face='top',color='#eff3f6',bg=null){
  const cv=document.createElement('canvas');cv.width=512;cv.height=Math.max(48,Math.round(512*h/w));
  const ctx=cv.getContext('2d');
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,cv.width,cv.height);}
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(cv.height*.78)+'px Arial';
  ctx.fillText(text,256,cv.height*.52,490);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=mesh(p,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,
    roughness:.61,polygonOffset:true,polygonOffsetFactor:-1}),x,y,z);
  if(face==='top')m.rotation.x=-PI/2;
  if(face==='rear')m.rotation.y=PI;
  if(face==='right')m.rotation.y=-PI/2;
  if(face==='left')m.rotation.y=PI/2;
  m.castShadow=false;return m;
}
// Batch only static surfaces under the same parent. Hubs, legs, optical frames and
// articulated or user-defined joints remain independent transform nodes.
export function pack(root){
  root.traverse(g=>{
    if(!g.isGroup||g.userData.raw)return;
    const bins=new Map();
    for(const o of g.children) {
      if(!o.isMesh||o.isInstancedMesh||o.name||o.material.map||Array.isArray(o.material))continue;
      if(!bins.has(o.material))bins.set(o.material,[]);
      bins.get(o.material).push(o);
    }
    for(const [m,list] of bins){
      if(list.length<2)continue;
      const shapes=list.map(n=>{
        n.updateMatrix();
        const a=n.geometry.index?n.geometry.toNonIndexed():n.geometry.clone();
        a.deleteAttribute('uv');a.deleteAttribute('color');a.applyMatrix4(n.matrix);return a;
      });
      const combined=mergeGeometries(shapes);
      if(combined){g.remove(...list);mesh(g,combined,m);}
      for(const a of shapes)a.dispose();
    }
  });
  return root;
}
export function studioLight(scene,renderer){
  const sky=new T.HemisphereLight(0xf4f7ff,0xb3becd,.96);
  scene.add(sky);
  const key=add(scene,new T.DirectionalLight(0xfff5e6,2.08),340,630,370);
  const rim=add(scene,new T.DirectionalLight(0xf0f6ff,1.65),-320,340,-500);
  const soft=add(scene,new T.DirectionalLight(0xe1edff,.60),-500,180,200);
  key.shadow.mapSize.set(2048,2048);
  key.shadow.bias=-.00016; key.shadow.normalBias=.38;
  scene.add(key.target);
  scene.environmentIntensity=.84;
  return {key,rim,soft,sky};
}
