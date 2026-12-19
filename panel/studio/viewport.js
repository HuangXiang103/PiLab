import * as T from 'three';
import {t,locale} from '../i18n/locale.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { v,add,studioLight } from './metal.js';
import { mount,applyPose,wheelKinds } from './parts.js';
import { studioMap,cameraDistance } from './previews.js';

const {clamp,radToDeg}=T.MathUtils;
function boxOf(node){
  const b=new T.Box3().setFromObject(node,node.name==='leg'||!!node.userData.go2);
  if(b.isEmpty())b.expandByPoint(node.getWorldPosition(v()));
  return b;
}
const dims=b=>b.getSize(v()),center=b=>b.getCenter(v());
export const round=n=>Math.round(n*100)/100;
const ISO=v(1.12,.92,1.28).normalize();
const faces=[['上',0,1,0],['下',0,-1,0],['前',0,0,1],['后',0,0,-1],['左',1,0,0],['右',-1,0,0]];
const readable=n=>Number(n.toFixed(1));
function viewCube(canvas,camera,show){
  const ctx=canvas.getContext('2d');
  canvas.width=canvas.height=204;let polys=[];
  function draw(){
    const q=camera.quaternion.clone().invert();
    const project=p=>p.applyQuaternion(q);
    ctx.setTransform(2,0,0,2,102,102);
    ctx.clearRect(-51,-51,102,102);polys=[];
    for(const [text,x,y,z] of faces){
      const n=v(x,y,z),out=project(n.clone());
      if(out.z<.04)continue;
      const tangent=y?v(1,0,0):v(z,0,-x),up=v().crossVectors(n,tangent);
      const path=new Path2D();
      const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>project(n.clone().addScaledVector(tangent,a).addScaledVector(up,b)));
      corners.forEach((p,i)=>path[i?'lineTo':'moveTo'](p.x*24,-p.y*24));path.closePath();
      ctx.fillStyle=y?'#ffffff':x?'#dbe2ed':'#edf1f7';ctx.strokeStyle='#a7b4c6';ctx.lineWidth=1;
      ctx.fill(path);ctx.stroke(path);
      if(out.z>.33){
        ctx.font='600 '+(locale()==='en'?'9':'11')+'px "Microsoft YaHei UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#415068';ctx.fillText(t(text),out.x*24,-out.y*24,Math.min(32,44*out.z));
      }
      polys.push({path,n});
    }
    ctx.setTransform(1,0,0,1,0,0);
  }
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect();ctx.setTransform(2,0,0,2,102,102);
    const hit=polys.find(p=>ctx.isPointInPath(p.path,(e.clientX-r.left)*204/r.width,(e.clientY-r.top)*204/r.height));
    show(hit?.n??ISO);
  };
  return draw;
}
function makeGrid(){
  const plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
  return new T.Mesh(plane,new T.ShaderMaterial({
    uniforms:{spacing:{value:20},reach:{value:650},centre:{value:new T.Vector2()}},
    vertexShader:`varying vec3 ground;void main(){vec4 t=modelMatrix*vec4(position,1.);ground=t.xyz;gl_Position=projectionMatrix*viewMatrix*t;}`,
    fragmentShader:`varying vec3 ground;
      uniform float spacing,reach;
      uniform vec2 centre;
      float line(vec2 p,float thick){
        vec2 width=max(fwidth(p),vec2(.0001));
        vec2 a=abs(fract(p-.5)-.5)/width;
        return max(0.,1.-min(a.x,a.y)/thick)*(1.-smoothstep(.35,1.,max(width.x,width.y)));
      }
      void main(){
        vec2 p=ground.xz/spacing;
        float f=1.-smoothstep(.29,1.25,length(ground.xz-centre)/reach);
        float opacity=(.14*line(p,.75)+.175*line(p/5.,1.05))*f;
        gl_FragColor=vec4(.34,.44,.57,opacity);
      }`,
    side:T.DoubleSide,transparent:true,depthWrite:false
  }));
}
function contactTexture(){
  const cv=document.createElement('canvas');cv.width=cv.height=192;
  const c=cv.getContext('2d'),grad=c.createRadialGradient(96,96,0,96,96,96);
  grad.addColorStop(0,'#142033ac');grad.addColorStop(.45,'#23314b63');
  grad.addColorStop(.76,'#28334820');grad.addColorStop(1,'#17233600');
  c.fillStyle=grad;c.fillRect(0,0,192,192);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;return map;
}
function selectionCorners(){
  const geo=new T.BufferGeometry(),pos=[];
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])for(const a of ['x','y','z']){
    const p=v(x,y,z);pos.push(...p.toArray());p[a]*=.63;pos.push(...p.toArray());
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const corners=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x2366fa,
    transparent:true,opacity:.9,depthTest:false,depthWrite:false}));
  corners.renderOrder=20;return corners;
}
export function createViewport(slot,cb){
  const canvas=slot.querySelector('.ws-canvas'),scene=new T.Scene();
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  const env=studioMap(renderer);scene.environment=env.texture;
  const lights=studioLight(scene,renderer);lights.key.castShadow=true;
  lights.key.intensity=1.8;lights.rim.intensity=1.19;
  scene.environmentIntensity=.62;
  const body=new T.Group();scene.add(body);
  const grid=makeGrid();scene.add(grid);grid.renderOrder=-3;
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({color:0x26334c,opacity:.20,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true;shadow.renderOrder=-2;scene.add(shadow);
  const aoMap=contactTexture(),contacts=new T.Group(),aoPlane=new T.PlaneGeometry(1,1);
  scene.add(contacts);
  const camera=new T.PerspectiveCamera(32,1,.5,20000);
  camera.position.copy(ISO).multiplyScalar(1000);
  const orbit=new OrbitControls(camera,canvas);
  orbit.enableDamping=true;orbit.dampingFactor=.17;orbit.zoomToCursor=true;orbit.maxDistance=27000;orbit.minDistance=14;
  const gizmo=new TransformControls(camera,canvas);
  gizmo.setSize(.79);const helper=gizmo.getHelper();scene.add(helper);
  const corners=selectionCorners();scene.add(corners);
  const ray=new T.Raycaster(),items=new Map(),plane=new T.Plane(v(0,1,0),0);
  const callouts=slot.querySelector('.ws-labels');
  const ruler=slot.querySelector('.ws-ruler'),markers=ruler.querySelectorAll('i'),segment=ruler.querySelector('b');
  const points=[];
  function updateRuler(){
    if(mode!=='measure')return;
    const screen=points.map(p=>{
      const q=p.clone().project(camera);
      return {x:(q.x+1)*slot.clientWidth*.5,y:(1-q.y)*slot.clientHeight*.5,visible:Math.abs(q.z)<1};
    });
    markers.forEach((el,i)=>{
      const s=screen[i];el.hidden=!s?.visible;
      if(!el.hidden)el.style.transform=`translate(${s.x}px,${s.y}px)`;
    });
    segment.hidden=!(screen[0]?.visible&&screen[1]?.visible);
    if(!segment.hidden){
      const [a,b]=screen,dx=b.x-a.x,dy=b.y-a.y;
      segment.style.width=Math.hypot(dx,dy)+'px';
      segment.style.transform=`translate(${a.x}px,${a.y}px) rotate(${Math.atan2(dy,dx)}rad)`;
    }
  }
  function measure(point){
    if(points.length===2||!point)points.length=0;
    if(point)points.push(point.clone());
    ruler.hidden=mode!=='measure';
    if(ruler.hidden)return;
    const delta=points.length===2?points[1].clone().sub(points[0]):points[0];
    ruler.querySelector('strong').textContent=points.length===2?delta.length().toFixed(2)+' mm':
      points.length?'选择第二点':'点击模型表面选择起点';
    ruler.querySelector('small').textContent=delta?delta.toArray().map((d,i)=>
      (points.length===2?'Δ':'')+'XYZ'[i]+' '+round(d)).join('   '):'拖动旋转视角 · Esc 退出';
    request();
  }
  const readout=slot.querySelector('.ws-scale b'),bar=slot.querySelector('.ws-scale i');
  const cube=viewCube(slot.querySelector('.ws-cube'),camera,dir=>frame(dir,false,true));
  let bounds,selected=null,mode='select',down=null,timer=0,spacing=5,explosion=0,ghost,labels=true;
  let guides=[],annotation=[],extent=400,initial=true,dragGhost,animate=null,flight=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  window.addEventListener('pilab-language',()=>request());
  const interrupt=()=>{flight=null;};
  orbit.addEventListener('start',interrupt);
  canvas.addEventListener('pointerdown',interrupt,true);
  const focusDir=()=>camera.position.clone().sub(orbit.target).normalize();
  const visible=()=>slot.clientWidth>0 && slot.clientHeight>0 && !document.hidden;
  const dist=()=>camera.position.distanceTo(orbit.target);
  function request(shading=false){
    if(shading===true)renderer.shadowMap.needsUpdate=true;
    if(!timer)timer=requestAnimationFrame(draw);
  }
  function adjustClipping(){
    const d=dist();
    camera.near=Math.max(.18,d/3600);
    camera.far=Math.max(2000,d+extent*5,d*5);
    camera.updateProjectionMatrix();
  }
  function draw(now){
    timer=0;
    if(!visible())return;
    if(animate){
      const u=clamp((now-animate.t)/300,0,1),t=1-(1-u)**3;
      explode(animate.a+(animate.b-animate.a)*t,true);
      if(u>=1)animate=null;else request();
    }
    if(flight){
      const f=flight,u=clamp((now-f.time)/340,0,1),k=u*u*(3-2*u);
      orbit.target.lerpVectors(f.start,f.end,k);
      const radius=f.a.radius*Math.pow(f.b.radius/f.a.radius,k);
      camera.position.setFromSphericalCoords(radius,T.MathUtils.lerp(f.a.phi,f.b.phi,k),f.a.theta+f.turn*k).add(orbit.target);
      if(u===1||reduced.matches){
        camera.position.copy(f.position);orbit.target.copy(f.end);flight=null;
      }else request();
    }
    orbit.update();adjustClipping();
    const mm=2*dist()*Math.tan(Math.PI*camera.fov/360)/slot.clientHeight;
    const order=10**Math.floor(Math.log10(mm*72)),s=[1,2,5,10].map(n=>n*order).find(n=>n>=mm*44)??order*10;
    readout.textContent=readable(s)+' mm';bar.style.width=(s/mm)+'px';
    const u=grid.material.uniforms;u.spacing.value=s/2;u.reach.value=mm*Math.max(slot.clientHeight,slot.clientWidth)*.87;
    u.centre.value.set(orbit.target.x,orbit.target.z);
    if(mode==='rotate'&&gizmo.object)gizmo.setSpace('local');else gizmo.setSpace('world');
    renderer.render(scene,camera);cube();placeTags();updateRuler();
  }
  const shadowMat=new T.MeshBasicMaterial({map:aoMap,depthWrite:false,transparent:true,opacity:.46});
  function contact(x,z,w,d,y=0){
    const obj=new T.Mesh(aoPlane,shadowMat);obj.rotation.x=-Math.PI/2;
    obj.scale.set(w,d,1);obj.renderOrder=-1;
    add(contacts,obj,x,y+.05,z);
  }
  function metrics(){
    const points=[...items.values()].filter(o=>o.node.visible);
    bounds=new T.Box3();contacts.clear();
    for(const item of points){
      item.bounds=boxOf(item.node);bounds.union(item.bounds);
    }
    if(bounds.isEmpty())bounds.set(v(-170,0,-170),v(170,60,170));
    const size=dims(bounds),c=center(bounds);
    extent=Math.max(50,size.length());
    const g=Math.min(0,bounds.min.y);
    grid.scale.setScalar(Math.max(4000,extent*25));grid.position.set(c.x,g-.16,c.z);
    shadow.scale.setScalar(extent*10);shadow.position.set(c.x,g-.09,c.z);
    for(const {bounds:b} of points){
      const cc=center(b),d=dims(b);
      if(b.min.y-g<extent*.12)contact(cc.x,cc.z,d.x*1.5+12,d.z*1.35+12,g);
    }
    if(points.length)contact(c.x,c.z,size.x*1.78,size.z*1.8,g);
    const key=lights.key;
    key.target.position.copy(c);
    key.position.set(.56,1.33,.71).multiplyScalar(extent*1.6).add(c);
    Object.assign(key.shadow.camera,{left:-extent*.68,right:extent*.68,top:extent*.68,bottom:-extent*.68,
      near:.1,far:extent*5});
    key.shadow.normalBias=extent*.00053;key.shadow.camera.updateProjectionMatrix();
    request(true);
  }
  function frame(dir=focusDir(),one=false,smooth=false){
    if(!bounds||!visible())return;
    const b=one&&selected&&items.has(selected)?items.get(selected).bounds:bounds,c=center(b);
    const size=dims(b),d=dir.clone().normalize();
    if(Math.abs(d.y)>.999)d.z=-.00002;
    const extra=slot.clientHeight<460?1.23:1.16;
    const distance=cameraDistance(b,camera,d,extra);
    flight=null;
    if(smooth&&!reduced.matches&&!animate&&dist()>0){
      // Interpolate elevation and the shorter azimuth arc. A straight line
      // between opposite views would fly through the selected part.
      const a=new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      const b=new T.Spherical().setFromVector3(d.clone().multiplyScalar(distance));
      const turn=Math.atan2(Math.sin(b.theta-a.theta),Math.cos(b.theta-a.theta));
      flight={start:orbit.target.clone(),end:c,position:c.clone().addScaledVector(d,distance),a,b,turn,time:performance.now()};
    }
    orbit.maxDistance=Math.max(8000,distance*10);
    orbit.minDistance=Math.max(2,Math.min(24,size.length()*.045));
    if(flight){request();return;}
    orbit.target.copy(c);
    camera.position.copy(c).addScaledVector(d,distance);
    orbit.update();adjustClipping();request();
  }
  function resize(){
    const w=slot.clientWidth,h=slot.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    if(initial&&bounds){frame(ISO);initial=false;}
    request();
  }
  new ResizeObserver(resize).observe(slot);
  orbit.addEventListener('change',()=>request());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)request();});
  const labelsFor=['lidar','camera','pi','arm','gimbal','leg','wheel','sonar','prop','lift','gantry','scara','belt','s3wroom','track','pan','omni','steer','motor'];
  function makeTags(){
    callouts.replaceChildren();annotation=[];
    if(!labels||!items.size)return;
    const candidates=[...items.values()].filter(o=>o.node.visible);
    const chosen=[];
    if(selected && items.get(selected)?.node.visible)chosen.push(items.get(selected));
    if(!selected||explosion){
      for(const k of labelsFor){
        const item=candidates.find(o=>o.part.kind===k);
        if(item&&!chosen.includes(item))chosen.push(item);
        if(chosen.length>=(explosion?7:3))break;
      }
    }
    for(const item of chosen){
      const b=document.createElement('button'),line=document.createElement('i');
      b.toggleAttribute('data-verbatim',!!item.part.customName||!!item.part.file);
      b.textContent=item.part.name;b.className='ws-tag'+(item.part.id===selected?' is-selected':'');
      line.className='ws-line';callouts.append(line,b);
      b.onclick=()=>cb.select(item.part.id);
      annotation.push({b,line,item});
    }
  }
  function placeTags(){
    if(!annotation.length)return;
    const w=slot.clientWidth,h=slot.clientHeight,used=[];
    for(const {item,b,line} of annotation){
      const a=center(item.bounds);a.y+=dims(item.bounds).y*.32;
      a.project(camera);const x=w*(a.x+1)*.5,y=h*(1-a.y)*.5;
      const selectedTag=selected===item.part.id;
      const omit=a.z>=1||a.z<=-1||x<0||x>w||y<0||y>h||(w<505&&!selectedTag)||!!down||gizmo.dragging;
      b.hidden=line.hidden=omit;if(omit)continue;
      const width=b.offsetWidth,sign=x>w/2?1:-1;
      const offset=item.part.kind==='pi' ? .21 : .135;
      let tx=clamp(x+sign*w*offset+(sign<0?-width:0),15,w-width-15);
      let ty=clamp(y+(y<h*.60?-1:1)*h*.128-13,78,h-80);
      if(tx+width>w-110&&ty<119)ty=119;
      for(let tries=0;tries<5&&used.some(p=>p.x<tx+width+6&&tx<p.x+p.width+6&&Math.abs(ty-p.y)<34);tries++)ty+=36;
      b.hidden=line.hidden=ty>h-60;if(b.hidden)continue;
      used.push({x:tx,y:ty,width});b.style.transform='translate('+tx+'px,'+ty+'px)';
      const dx=tx+width*.5-x,dy=ty+13-y;
      line.style.transform='translate('+x+'px,'+y+'px) rotate('+Math.atan2(dy,dx)+'rad)';
      line.style.width=Math.hypot(dx,dy)+'px';
    }
  }
  function updateSelection(){
    const raw=items.get(selected),item=raw?.node.visible?raw:null;
    corners.visible=!!item;
    if(item) {
      const s=dims(item.bounds);corners.position.copy(center(item.bounds));
      corners.scale.copy(s).multiplyScalar(.5).addScalar(Math.max(1.25,s.length()*.027));
    }
    if(!gizmo.dragging){
      if(item&&!item.part.locked&&!explosion&&['move','rotate'].includes(mode)){
        gizmo.setMode(mode==='move'?'translate':'rotate');
        if(gizmo.object!==item.node)gizmo.attach(item.node);
      }else gizmo.detach();
    }
    request();
  }
  function explode(value,during=false){
    explosion=value;
    for(const l of guides){l.removeFromParent();l.geometry.dispose();l.material.dispose();}
    guides=[];
    for(const item of items.values()){
      const {node,part}=item;applyPose(node,part);
      if(!explosion||!node.visible)continue;
      const start=node.position.clone(),s=start.x>=0?1:-1;
      const delta=v(start.x*.56,0,start.z*.48);
      if(wheelKinds.includes(part.kind)||part.kind==='leg')delta.x+=s*81;
      else if(['frame','deck','dog','drone','base'].includes(part.kind))delta.y=0;
      else if(part.kind==='battery'||part.kind==='caster')delta.y=-95;
      else delta.y=100+Math.abs(start.z)*.21+Math.abs(start.x)*.47;
      node.position.addScaledVector(delta,value);
      const l=new T.Line(new T.BufferGeometry().setFromPoints([start,node.position]),
        new T.LineDashedMaterial({color:0x5384c2,dashSize:5,gapSize:4,transparent:true,opacity:.67}));
      l.computeLineDistances();scene.add(l);guides.push(l);
    }
    metrics();updateSelection();
    if(!during||value===0||value===1)makeTags();
    if(during)frame();request(true);
  }
  function toggleExplosion(open){
    flight=null;
    if(!visible()||reduced.matches){animate=null;explode(open?1:0);frame();return;}
    animate={a:explosion,b:open?1:0,t:performance.now()};request();
  }
  function sync(parts,id,fit=false){
    if(points.length)measure();
    const ids=new Set(parts.map(p=>p.id));selected=id;
    for(const [key,o] of items)if(!ids.has(key)){body.remove(o.node);items.delete(key);}
    for(const p of parts){
      const key=[p.kind,p.color,p.kind==='leg'&&p.p[0]<0].join('/');
      let item=items.get(p.id);
      if(!item||item.key!==key||item.asset!==p.asset){
        if(item)body.remove(item.node);
        const node=mount(p);
        node.position.set(0,0,0);node.scale.set(1,1,1);node.rotation.set(0,0,0);
        item={key,node,asset:p.asset,baseSize:dims(boxOf(node)).toArray()};
        items.set(p.id,item);body.add(item.node);
      }
      item.part=p;item.node.visible=!p.hide;
      applyPose(item.node,p);item.bounds=boxOf(item.node);
    }
    if(explosion)explode(explosion);else metrics();
    updateSelection();makeTags();
    if(fit||initial){resize();frame(ISO);}
    request(true);
  }
  function pick(e,ignore=null){
    const b=canvas.getBoundingClientRect();
    const pt=new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(pt,camera);
    const targets=[...items.values()].filter(n=>n.node.visible&&n.part.id!==ignore).map(n=>n.node);
    for(const hit of ray.intersectObjects(targets,true)){
      let p=hit.object;
      while(p&&!p.userData.pid)p=p.parent;
      if(p)return {id:p.userData.pid,point:hit.point,normal:hit.face?.normal?.clone().transformDirection(hit.object.matrixWorld)};
    }
  }
  function snap(n,e){return spacing&&!e.altKey?Math.round(n/spacing)*spacing:round(n);}
  function planePoint(e,y){
    plane.constant=-y;
    return ray.ray.intersectPlane(plane,v());
  }
  gizmo.addEventListener('dragging-changed',e=>{
    orbit.enabled=!e.value;
    if(e.value)cb.begin();else{cb.commit();updateSelection();}
  });
  gizmo.addEventListener('objectChange',()=>{
    const n=gizmo.object;if(!n||!gizmo.dragging)return;
    cb.drag(n.userData.pid,n.position.toArray().map(round),n.rotation.toArray().slice(0,3).map(n=>round(radToDeg(n))));
    request(true);
  });
  gizmo.addEventListener('change',()=>request());
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.isPrimary===false||gizmo.axis||gizmo.dragging)return;
    const hit=pick(e);
    down={x:e.clientX,y:e.clientY,id:hit?.id,ptr:e.pointerId,point:hit?.point};
    const item=items.get(hit?.id);
    if(!item||explosion||mode!=='select'||item.part.locked||e.shiftKey||e.altKey)return;
    down.start=hit.point.clone();down.p=item.part.p.slice();
    e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(e.isPrimary===false||gizmo.dragging)return;
    if(!down){
      if(e.buttons||e.pointerType==='touch')return;
      const item=items.get(pick(e)?.id);
      canvas.style.cursor=mode==='measure'?'crosshair':gizmo.axis?'move':item?(item.part.locked?'pointer':mode==='select'?'grab':'pointer'):'default';
      return;
    }
    if(down.ptr!==e.pointerId)return;
    if(!down.moved&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)down.moved=true;
    if(!down.moved||!down.start)return;
    if(!down.dragging){down.dragging=true;cb.select(down.id);cb.begin();}
    pick(e,down.id);
    const p=planePoint(e,down.start.y);
    if(!p)return;
    const d=p.sub(down.start);
    cb.drag(down.id,[snap(down.p[0]+d.x,e),down.p[1],snap(down.p[2]+d.z,e)]);
    canvas.style.cursor='grabbing';
  });
  function release(e){
    if(!down||down.ptr!==e.pointerId)return;
    const drag=down;down=null;
    if(drag.dragging)cb.commit();
    else if(!drag.moved&&e.type==='pointerup'&&mode==='measure'){if(drag.point)measure(drag.point);}
    else if(!drag.moved&&e.type==='pointerup')cb.select(drag.id??null);
    canvas.style.cursor='default';request();
  }
  for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,release);
  canvas.addEventListener('dblclick',e=>{if(mode==='measure')return;const hit=pick(e);if(hit){cb.select(hit.id);frame(focusDir(),true,true);}else frame(ISO,false,true);});
  function dropPosition(e,p){
    const hit=pick(e),item=items.get(hit?.id),pt=hit?.point||planePoint(e,0);
    if(!pt)return p.p;
    const support=({frame:119,deck:85,drone:109,dog:330,leg:330,bumper:65,lift:26})[p.kind]??0;
    const y=wheelKinds.includes(p.kind)?p.p[1]:item?
      (hit.normal?.y>.63?hit.point.y:item.bounds.max.y)+(['deck','frame'].includes(p.kind)?5:0):support;
    return [snap(pt.x,e),round(y),snap(pt.z,e)];
  }
  function removeGhost(){
    if(ghost){ghost.removeFromParent();ghost=undefined;dragGhost=null;request();}
  }
  function ghostAt(e,p){
    if(!ghost||dragGhost!==p){
      removeGhost();ghost=mount(p);dragGhost=p;
      ghost.traverse(o=>{if(o.isMesh){o.material=ghostMat;o.castShadow=false;}});
      scene.add(ghost);
    }
    ghost.position.fromArray(dropPosition(e,p));request();
  }
  const ghostMat=new T.MeshBasicMaterial({color:0x246afe,opacity:.39,transparent:true,depthWrite:false});
  function setSnap(n){spacing=n;gizmo.setTranslationSnap(n||null);gizmo.setRotationSnap(n?Math.PI/12:null);}
  setSnap(5);resize();
  return {items,sync,resize,request,frame,dropPosition,ghostAt,removeGhost,
    get bounds(){return bounds;},get direction(){return focusDir();},
    setSnap,toggleExplosion,collapse(){animate=null;explode(0);},
    zoom(f){flight=null;camera.position.sub(orbit.target).multiplyScalar(f).add(orbit.target);orbit.update();request();},
    home:()=>frame(ISO,false,true),top:()=>frame(v(0,1,-.0001),false,true),focus:()=>frame(focusDir(),true,true),
    mode(k){mode=k;measure();callouts.hidden=k==='measure';canvas.style.cursor=k==='measure'?'crosshair':'';updateSelection();},
    select(id){selected=id;updateSelection();makeTags();},
    labels(on){labels=on;makeTags();request();},grid(on){grid.visible=on;request();}
  };
}
