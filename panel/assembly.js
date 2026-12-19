import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createPi } from './board.js';
import {catalog,component} from './studio/parts.js';
import {choose} from './library/picker.js';
import {icon as libIcon} from './studio/ui.js';

const vec = (...a) => new T.Vector3(...a);
const {degToRad, radToDeg, clamp} = T.MathUtils;
const sizeOf = node => new T.Box3().setFromObject(node);
const dims = box => box.getSize(vec());
const mm = n => Number(n.toFixed(2));
const axle = 164, radius = 32.5;
const dark = 0x212f38, silver = 0xc5cdd4, gold = 0xe7b34a, blue = 0x2778c7;
const modules = {
  pi: ['树莓派 4B','主控板','#168354'],
  esp: ['ESP32','DevKit','#334356'],
  drive: ['减速电机','TT · 轮组','#dfa01e'],
  servo: ['微型舵机','SG90','#316ed2'],
  sonar: ['超声波','HC-SR04','#139584'],
  base: ['双轮底盘','示例','#465462'],
  file: ['外部模型','CAD','#83a6b7']
};
const icons = {
  load:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  save:'M4 3h13l4 4v14H4ZM8 3v6h8V3M8 21v-8h9v8',
  fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M3 15v6h6',
  top:'M4 4h16v16H4zM4 12h16m-8-8v16',
  undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v2',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hide:'M3 3l18 18M3 12l3-4m4-3q7-1 12 7l-3 4m-4 2q-7 3-12-6',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  rotate:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  drop:'M3 21h18M12 15V3m-5 7 5 5 5-5',
  pin:'M12 21s7-7 7-12A7 7 0 0 0 5 9c0 5 7 12 7 12ZM14 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  reset:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M8 12h8m-4-4v8',
  bin:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  plus:'M4 12h16M12 4v16',
  cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M8 5l9 5'
};
const icon = key => `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const button = (cmd,label,key=cmd,title=label) =>
  `<button type="button" data-a="${cmd}" title="${title}" aria-label="${title}">${icon(key)}${label}</button>`;
const fields = (name,label,step) => `<div class="a-prop">${label}</div><div class="a-xyz">${['X','Y','Z'].map(a=>
  `<label>${a}<input aria-label="${label} ${a}" type="number" step="${step}" data-field="${name}-${a.toLowerCase()}"></label>`).join('')}</div>`;
const cards = {
  pi:'<rect x="2" y="5" width="42" height="30" rx="3" fill="#188759"/><path stroke="#dcb557" stroke-width="3" stroke-dasharray="1 1" d="M6 9h24"/><path fill="#d9e1de" d="M12 15h9v9h-9zM34 6h11v8H34zm3 10h8v8h-8zm0 10h8v8h-8zM7 32h5v4H7zM17 32h5v4h-5z"/><path fill="#24343d" d="M23 15h7v10h-7z"/>',
  esp:'<rect x="1" y="7" width="44" height="26" rx="2" fill="#1e2f38"/><path stroke="#ecbd65" stroke-width="2" stroke-dasharray="1 2" d="M4 10h39M4 30h39"/><rect x="8" y="13" width="16" height="14" rx="1" fill="#b8c4cb"/><path fill="#dae2e1" d="M38 16h8v8h-8zM31 12h4v4h-4zm0 12h4v4h-4z"/>',
  drive:'<rect x="1" y="13" width="29" height="15" rx="3" fill="#ecaf24"/><path fill="#9eabb1" d="M1 13h11v15H1Z"/><rect x="24" y="3" width="19" height="34" rx="5" fill="#222e37"/><path stroke="#5c656b" stroke-width="1.5" d="M25 10h17m-17 5h17m-17 5h17m-17 5h17m-17 5h17"/>',
  servo:'<rect x="9" y="12" width="28" height="25" rx="2" fill="#2362b9"/><path stroke="#4887ca" stroke-width="4" d="M4 21h38"/><rect x="13" y="7" width="12" height="7" fill="#498fd8"/><path stroke="#9aa6b3" stroke-width="5" stroke-linecap="round" d="M5 5h28"/><circle cx="19" cy="5" r="3" fill="#34474e"/>',
  sonar:'<rect x="1" y="9" width="44" height="22" rx="2" fill="#187b98"/><g stroke="#c3cdd0" stroke-width="3" fill="#22313a"><circle cx="12" cy="20" r="8"/><circle cx="34" cy="20" r="8"/></g>'
};
const tray = Object.keys(cards).map(k=>`<button data-part="${k}"><svg viewBox="0 0 46 40" aria-hidden="true">${cards[k]}</svg><span>${modules[k][0]}<small>${modules[k][1]}</small></span></button>`).join('');

function layout() {
  return `<section class="a-work">
  <div class="a-tools">
    ${button('load','导入模型') }${button('save','保存装配') }${button('undo','撤销')}
    <button data-a="workshop" title="作为新的机器人项目打开">送到机器人工作台</button>
    <input type="file" multiple accept=".step,.stp,.stl,.obj,.glb,.json,.sldasm,.sldprt" hidden>
    <span></span>
    ${button('top','俯视')}${button('fit','适应窗口')}${button('home','等轴测','cube')}
  </div>
  <div class="a-view">
    <div class="a-caption"><b></b><small></small></div>
    <canvas class="a-axis" width="184" height="184" aria-label="XYZ 坐标朝向"></canvas>
    <div class="a-status" role="status"></div>
    <div class="a-zoom"><button data-a="in" aria-label="放大">+</button><button data-a="out" aria-label="缩小">−</button></div>
    <div class="a-drag" hidden>松开以导入模型</div>
  </div>
  <div class="a-tray"><button data-a="inventory">${libIcon('parts')}<span>器件库<small>${Object.keys(catalog).length}</small></span></button>${tray}</div>
  </section>
  <section class="a-side">
    <div class="a-head"><b>装配树 <small class="a-count"></small></b><button data-a="demo">示例</button><button data-a="clear">清空</button></div>
    <div class="a-list"></div>
    <div class="a-inspect">
      <div class="a-bar"><b>布局</b><label title="移动步长 1 mm，旋转步长 15°"><input type="checkbox" class="a-snap"> 步进</label></div>
      <div class="a-nothing">点选器件，拖动坐标轴调整位置。<br>按住右键平移，滚轮缩放，双击聚焦。</div>
      <fieldset>
        <div class="a-pair">${button('move','移动')}${button('rotate','旋转')}</div>
        ${fields('p','位置 / mm',1)}${fields('r','旋转 / °',5)}
        <div class="a-size"><span></span><label>倍率 <input aria-label="缩放倍率" type="number" min="0.000001" step="0.1" value="1" class="a-scale"></label></div>
        <div class="a-actions">${button('pin','贴放','pin','选择另一个零件的表面，将所选器件放在点击位置上方')}${button('drop','落地')}${button('bin','移除')}</div>
      </fieldset>
    </div>
    <div class="a-drive"><div class="a-bar"><b>底盘运动</b><button data-a="reset">回到原位</button></div><div id="drive-slot"></div></div>
    <div class="a-help">支持 STEP、STL、OBJ、GLB 和已保存的装配。SolidWorks 可另存为 STEP 后拖入，模型在本机解析。</div>
  </section>`;
}

// The geometry is in millimetres. Collate repeated details by shape and finish.
function parts() {
  const group = new T.Group(), batches = new Map();
  const cuboid = new T.BoxGeometry(), round = new T.CylinderGeometry(1,1,1,36);
  function add(geometry,color,x,y,z,w,h,d,rx,rz) {
    const shiny = [silver,gold].includes(color), key = geometry.uuid + shiny;
    if (!batches.has(key)) batches.set(key,{geometry,shiny,items:[]});
    const mat = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,0,rz));
    mat.scale(vec(w,h,d)).setPosition(x,y,z);
    batches.get(key).items.push([mat,new T.Color(color)]);
  }
  function box(x,y,z,w,h,d,color,rx=0,rz=0) {
    add(cuboid,color,x,y,z,w,h,d,rx,rz);
  }
  function cyl(x,y,z,r,h,color,axis='y') {
    add(round,color,x,y,z,r,h,r,axis==='z'?Math.PI/2:0,axis==='x'?Math.PI/2:0);
  }
  function done() {
    for (const {geometry,shiny,items} of batches.values()) {
      const mat = new T.MeshStandardMaterial({roughness:shiny?0.34:0.67, metalness:shiny?0.37:0.07});
      const mesh = new T.InstancedMesh(geometry,mat,items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      group.add(mesh);
    }
    return group;
  }
  return {box,cyl,group,done};
}

function devkit() {
  const {box,cyl,done} = parts();
  box(0,-0.8,0,27.8,1.6,51,0x16242d);
  box(0,0.57,-9,18,1.14,25,0x242527);
  box(0,1.85,-6.2,16.7,1.65,17.8,silver);
  for (let i=0;i<6;i++) {
    box(-7.5+3*i,1.23,-18.3,0.5,0.16,4.7,gold);
    box(-6.1+3*i,1.23,i%2?-16:-20.6,3.1,0.16,0.5,gold);
  }
  for (const s of [-1,1]) {
    for (let j=0;j<19;j++) {
      const z = (j-9)*2.54;
      cyl(s*12.68,0.15,z,0.91,0.32,gold);
      box(s*12.68,-4.2,z,0.64,10.6,0.64,silver);
      box(s*12.68,-2.8,z,2.36,2.4,2.45,dark);
      if(j<10)box(s*9,1.15,z+3.8,1.1,0.18,0.84,silver);
    }
    box(s*8,0.9,20.6,4.2,1.8,3.5,silver);
    cyl(s*8,2.06,20.6,1.26,0.92,dark);
    for(let i=0;i<5;i++)box(s*6,0.32,5+i*1.9,1.2,0.63,1.15,i%2?gold:silver);
  }
  box(0,0.74,9,4.8,1.48,4.8,0x080d13);
  box(0,1.7,23.8,8.8,3.4,6.3,silver);
  box(0,1.68,27,7.4,2.44,0.2,dark);
  box(0,1.68,27.12,6.1,0.4,0.2,0xb0bac1);
  box(4.1,0.52,15,1.3,1.04,2.3,0xec4623);
  return done();
}

function sensor() {
  const {box,cyl,done} = parts();
  box(0,0,0,45,20,1.6,0x13789d);
  for(const s of [-1,1]) {
    cyl(s*13,0,6.8,8,12,silver,'z');
    cyl(s*13,0,12.87,6.94,0.2,dark,'z');
    for(let j=-4;j<=4;j++) box(s*13,1.33*j,13,2*Math.sqrt(37-j*j*1.77),0.35,0.1,0x667782);
    for(const t of [-1,1])cyl(s*20.7,t*8.4,0.86,1,0.14,gold,'z');
    box(s*11.6,0,-1.5,9.6,5.5,1.5,dark);
  }
  box(0,-8,1.88,10.2,2.6,2.2,dark);
  for(let i=0;i<4;i++)box(2.54*(i-1.5),-12.7,1.88,0.64,7,0.64,gold);
  return done();
}

function servo() {
  const {box,cyl,done} = parts();
  box(0,0,0,22.8,22.2,12.2,blue);
  box(0,4.72,0,32.6,2.3,12.2,0x1766ae);
  for(const x of [-13.7,13.7])cyl(x,5.93,0,1.38,0.23,dark);
  cyl(-5.5,12.2,0,6,4.2,0x1a64b7);
  cyl(-5.5,15.6,0,2.5,3,0xf4efe6);
  box(-5.5,17,0,33,2,4.4,0xeee9dc);
  cyl(-5.5,17,0,3.8,2.6,0xf4efe6);
  cyl(-5.5,18.4,0,1.62,0.48,silver);
  for(let i=-5;i<=5;i++) if(Math.abs(i)>1)cyl(-5.5+i*2.7,18.04,0,0.57,0.12,dark);
  return done();
}

function motor() {
  const {box,cyl,group,done} = parts();
  const w = parts();
  w.cyl(0,0,0,30.8,23,0x202831,'x');
  const tire = new T.Mesh(new T.TorusGeometry(26.5,4.85,12,60),new T.MeshStandardMaterial({color:0x202831}));
  tire.rotation.y=Math.PI/2;
  for (const s of [-1,1]) {
    const rim = tire.clone();
    rim.position.x=s*7.6;
    w.group.add(rim);
    w.cyl(11.7*s,0,0,21.6,2.26,0xe5a020,'x');
    w.cyl(13*s,0,0,17.6,0.58,0xa66b11,'x');
    w.cyl(14.3*s,0,0,7.1,3,0xf9b729,'x');
    w.cyl(16*s,0,0,3,1,silver,'x');
    for(let j=0;j<7;j++){
      const a=j*2*Math.PI/7;
      w.box(13.5*s,11.6*Math.cos(a),11.6*Math.sin(a),1.5,15.4,4.25,0xf6ad21,a);
    }
    for(let j=0;j<34;j++){
      const a=(j+s*0.12)*2*Math.PI/34;
      w.box(s*5.76,31.42*Math.cos(a),31.42*Math.sin(a),11.3,2.16,3.33,0x2e3641,a);
    }
  }
  const wheel=w.done();
  wheel.name='Tread';
  group.add(wheel);
  box(28.5,0,9,22.3,18.5,39,0xffbc23);
  box(28.5,0,-20,21,17,21,0xfacc39);
  cyl(28.5,0,-38,9,21,silver,'z');
  cyl(28.5,0,-49,6.5,2.3,0x252f39,'z');
  cyl(20,0,0,3,23,silver,'x');
  for (const z of [9,-17])box(28.5,10,z,23,9,3.6,dark);
  return done();
}

function chassis() {
  const {box,cyl,group,done} = parts();
  const shape = new T.Shape();
  shape.moveTo(-50,-103);
  shape.lineTo(50,-103); shape.quadraticCurveTo(67,-103,67,-86);
  shape.lineTo(67,65); shape.lineTo(51,81);
  shape.lineTo(-51,81); shape.lineTo(-67,65);
  shape.lineTo(-67,-86); shape.quadraticCurveTo(-67,-103,-50,-103);
  for(const s of [-1,1]) {
    for(const z of [-60,-33,-6,21,48,75]) {
      const slot=new T.Path(), x=s*56;
      slot.moveTo(x-3,z-6);slot.lineTo(x-3,z+6);slot.absarc(x,z+6,3,Math.PI,0,true);
      slot.lineTo(x+3,z-6);slot.absarc(x,z-6,3,0,-Math.PI,true);
      shape.holes.push(slot);
    }
  }
  const plate = new T.Mesh(new T.ExtrudeGeometry(shape,{depth:4,bevelEnabled:true,bevelSize:0.8,bevelThickness:0.65,bevelSegments:2}),
    new T.MeshStandardMaterial({color:0x2b424a,metalness:0.27,roughness:0.49}));
  plate.rotation.x=-Math.PI/2;plate.position.y=-4.65;
  group.add(plate);
  for(const x of [-39,19])for(const z of [-42.5,6.5]) cyl(x,5,z,2.75,10,gold);
  for(const s of [-1,1]) {
    box(64*s,-2,8,1.64,1.33,150,0x43d6ab);
    for(const z of [-55,82]) {
      cyl(s*48,0.56,z,3.1,1.12,silver);
      box(s*48,1.14,z,3.65,0.18,0.7,dark);
    }
    for(const z of [32,56]) cyl(6+s*22.8,6,z,2,12,gold);
    box(s*16,5,88,4.5,10,5.5,silver);
  }
  box(0,2.3,88,40,4.6,7,silver);
  cyl(0,-9,66,15,15,silver);
  cyl(0,-24,66,10,18,dark);
  const caster=new T.Mesh(new T.SphereGeometry(13,24,16),new T.MeshStandardMaterial({color:silver,metalness:0.33}));
  caster.position.set(0,-38,66);
  group.add(caster);
  box(0,-13,21,73,17,41,0x18232c);
  box(0,-13,42,68,12,1.5,0x1e6770);
  for (const x of [-29,29]) box(x,-13,43,7.5,4.3,1.5,silver);
  return done();
}
const factory = {pi:createPi,esp:devkit,drive:motor,sonar:sensor,servo,base:chassis};


const espNames = {s3wroom:'ESP32-S3-WROOM',s3mini:'S3 SuperMini',c3mini:'C3 Mini',lolin32:'LOLIN32'};
const espSize = {s3wroom:[25.4,63],s3mini:[18,23],c3mini:[18,22.5],lolin32:[25.5,57],esp:[27.8,51]};
for(const [id,name] of Object.entries(espNames))modules[id]=[name,'参考外形','#394862'];
for(const p of Object.values(catalog))modules['lib_'+p.kind]=[p.name,'三维装配',p.finish||'#5276a8'];
const material = (color,extra={}) => new T.MeshStandardMaterial({
  color,metalness:0.15,roughness:0.52,side:T.DoubleSide,...extra
});
let cadWorker,jobId=0;
const jobs=new Map();
async function parseStepAsync(buffer){
  if(!cadWorker){
    cadWorker=new Worker('/studio/cad-worker.js');
    cadWorker.onmessage=({data})=>{
      const job=jobs.get(data.id);
      if(!job)return;
      jobs.delete(data.id);
      if(data.error)job.reject(Error(data.error));else job.resolve(data.result);
    };
    cadWorker.onerror=()=>{
      for(const job of jobs.values())job.reject(Error('STEP 解析器启动失败，请重新打开工作台。'));
      jobs.clear();cadWorker.terminate();cadWorker=null;
    };
  }
  return new Promise((resolve,reject)=>{
    const id=++jobId;jobs.set(id,{resolve,reject});cadWorker.postMessage({id,buffer},[buffer]);
  });
}
async function stepGeometry(buffer) {
  const result=await parseStepAsync(buffer);
  if(!result.success || !result.meshes?.length)throw Error('STEP 文件未包含可显示的实体。');
  const group=new T.Group();
  const names=new Map();
  function groupNames(node,key){
    if(!node)return;
    for(const i of node.meshes||[])names.set(i,{stepGroup:key,stepName:String(node.name||'')});
    node.children?.forEach((c,i)=>groupNames(c,key+'_'+i));
  }
  groupNames(result.root,'s');
  for(const [i,data] of result.meshes.entries()) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(data.attributes.position.array,3));
    if (data.attributes.normal)geo.setAttribute('normal',new T.Float32BufferAttribute(data.attributes.normal.array,3));
    geo.setIndex(new T.BufferAttribute(data.index.array,1));
    if(!data.attributes.normal)geo.computeVertexNormals();
    const c=data.color?new T.Color().fromArray(data.color):new T.Color(0xa1b6c4);
    // Retain face colours without creating a separate draw call per CAD face.
    const painted=data.brep_faces?.filter(face=>face.color);
    if(painted?.length) {
      const colors=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
      for(let j=0;j<colors.count;j++) colors.setXYZ(j,c.r,c.g,c.b);
      for(const face of painted) {
        for(let j=face.first*3;j<(face.last+1)*3;j++)colors.setXYZ(geo.index.getX(j),...face.color);
      }
      geo.setAttribute('color',colors);
    }
    const mesh=new T.Mesh(geo,painted?.length?material(0xffffff,{vertexColors:true}):material(c));
    mesh.name=data.name;
    mesh.userData={stepId:i,...names.get(i)};
    group.add(mesh);
  }
  return group;
}

async function parseCAD(file) {
  const ext=file.name.split('.').pop().toLowerCase();
  if(['sldasm','sldprt'].includes(ext))throw Error('原生 SOLIDWORKS 文件需要有效许可。用 PiLab/solidworks/convert.cmd 转换，或从有许可的电脑导出 STEP，再拖入此处。');
  const buffer=await file.arrayBuffer();
  let model;
  if(ext==='step'||ext==='stp') {
    model=await stepGeometry(buffer);
  } else if(ext==='stl') {
    const geo=new STLLoader().parse(buffer);
    if(!geo.attributes.normal)geo.computeVertexNormals();
    model=new T.Mesh(geo,geo.hasColors?material(0xffffff,{vertexColors:true}):material(0x8fa8b9));
  } else if(ext==='obj') {
    model=new OBJLoader().parse(new TextDecoder().decode(buffer));
    model.traverse(o=>{if(o.isMesh)o.material=material(0x91a8ba,{vertexColors:!!o.geometry.attributes.color});});
  } else if(ext==='glb') {
    const manager=new T.LoadingManager();
    manager.setURLModifier(url=>{
      if(!/^(data:|blob:)/.test(url))throw Error('GLB 必须将材质与资源内嵌在文件中。');
      return url;
    });
    const gltf=await new GLTFLoader(manager).parseAsync(buffer,'');
    model=gltf.scene;
    model.scale.multiplyScalar(1000); // glTF uses metres
    model.position.multiplyScalar(1000);
    model.traverse(o=>{if(o.isLight)o.visible=false;});
  } else {
    throw Error('请选择 STEP、STL、OBJ、GLB 模型或 PiLab 装配文件。');
  }
  const bounds=sizeOf(model), length=dims(bounds).length();
  if(!Number.isFinite(length)||length<1e-7)throw Error('未读到有效几何体，请检查导出设置。');
  model.position.sub(bounds.getCenter(vec()));
  return model;
}

export async function make(kind, label, file) {
  let content;
  if(typeof kind!=='string'||!Object.hasOwn(modules,kind))throw Error('装配里包含无法识别的器件。');
  if(kind==='file')content=await parseCAD(file);
  else if(kind.startsWith('lib_'))content=component({kind:kind.slice(4),p:[0,0,0]});
  else if(Object.hasOwn(espNames,kind))content=(await import('./esp-models.js')).createESP(kind);
  else if(Object.hasOwn(factory,kind))content=factory[kind]();
  else throw Error('装配里包含无法识别的器件。');
  const node=new T.Group();
  node.add(content);
  node.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  node.name=String(label||modules[kind][0]);
  const initial=dims(sizeOf(node));
  if(espSize[kind]) [initial.x,initial.z]=espSize[kind];
  return {kind,node,file,initial,wheel:kind==='drive'?node.getObjectByName('Tread'):null};
}

const pose = ({node})=>({position:node.position.toArray(),rotation:node.rotation.toArray().slice(0,3),
  scale:node.scale.toArray(),visible:node.visible});
function setPose({node},s) {
  if(![s.position,s.rotation,s.scale].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))||
      s.scale.some(n=>n<=0)) throw Error('装配坐标格式有误。');
  node.position.fromArray(s.position);
  node.rotation.set(...s.rotation);
  node.scale.fromArray(s.scale);
  node.visible=s.visible!==false;
}
function encoded(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}
export async function openProject(file) {
  const data=JSON.parse(await file.text());
  if(data.format!=='pilab-assembly-v1'||!Array.isArray(data.parts)||data.parts.length>180)throw Error('请选择 PiLab 保存的装配 JSON（最多 180 件）。');
  const parts=[];
  for(const record of data.parts){
    let src;
    if(record.kind==='file'){
      const bytes=Uint8Array.from(atob(record.body),v=>v.charCodeAt(0));
      src=new File([bytes],record.filename);
    }
    const item=await make(record.kind,record.name,src);
    if(record.kind==='drive'&&record.mirror)item.node.children[0].scale.x=-1;
    setPose(item,record);
    parts.push(item);
  }
  return parts;
}
async function saveProject(parts,asFile=false) {
  const records=[];
  for(const item of parts) {
    const rec={kind:item.kind,name:item.node.name,...pose(item)};
    if(item.kind==='drive')rec.mirror=item.node.children[0].scale.x<0;
    if(item.file){rec.filename=item.file.name;rec.body=await encoded(item.file);}
    records.push(rec);
  }
  const blob=new Blob([JSON.stringify({format:'pilab-assembly-v1',unit:'mm',parts:records})],{type:'application/json'});
  if(asFile)return new File([blob],'我的装配.pilab.json',{type:blob.type});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='PiLab-装配.pilab.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

export function createAssembly(root) {
  root.innerHTML=layout();
  const pick=s=>root.querySelector(s), cmd=k=>pick('[data-a="'+k+'"]');
  const view=pick('.a-view'),status=pick('.a-status'),list=pick('.a-list');
  const fileInput=pick('input[type=file]'), scaleInput=pick('.a-scale');
  const espDialog=document.createElement('dialog');
  espDialog.className='a-esp';
  espDialog.innerHTML=`<div class="a-bar"><b>选择 ESP32 开发板</b><button aria-label="关闭">×</button></div>
    <p>以下为参考尺寸，可在布局中修改长宽。装配前请核对实物图纸。</p>
    ${Object.entries({...espNames,esp:'ESP32 DevKit'}).map(([key,name],i)=>
      `<button data-esp="${key}">${name}<small>${['25.4 × 63','18 × 23','18 × 22.5','25.5 × 57','27.8 × 51'][i]} mm</small></button>`).join('')}`;
  root.append(espDialog);
  espDialog.querySelector('.a-bar button').onclick=()=>espDialog.close();
  const scene=new T.Scene(), body=new T.Group();
  scene.add(body);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','三维装配视图');
  canvas.className='a-canvas';
  view.prepend(canvas);
  const camera=new T.PerspectiveCamera(33,1,0.1,6000);
  const orbit=new OrbitControls(camera,canvas);
  orbit.zoomToCursor=true;
  orbit.screenSpacePanning=true;
  const gizmo=new TransformControls(camera,canvas);
  gizmo.setSize(0.81);
  scene.add(gizmo.getHelper());
  const helper=new T.Box3Helper(new T.Box3(),0x0c9778);
  helper.material.depthTest=false;
  helper.material.transparent=true;
  helper.material.opacity=0.62;
  helper.renderOrder=4;
  helper.visible=false;
  scene.add(helper);
  const grid=new T.GridHelper(2000,200,0x6e958e,0x92aca9);
  Object.assign(grid.material,{opacity:0.23,transparent:true,depthWrite:false});
  grid.position.y=-0.2;
  scene.add(grid);
  const ground=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.ShadowMaterial({opacity:0.135}));
  ground.rotation.x=-Math.PI/2;
  ground.position.y=-0.15;
  ground.receiveShadow=true;
  scene.add(ground);
  const key=new T.DirectionalLight(0xfff7ec,2.4);
  key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);
  key.shadow.bias=-0.0003;
  const fill=new T.DirectionalLight(0xd3e8fa,0.52);
  fill.position.set(-2,0.4,-1);
  scene.add(key,key.target,fill,new T.HemisphereLight(0xf6fcff,0xe8eef2,1.76));

  let parts=[],selected=null,history=[],untouched=true,locked=false,placing=false;
  let pending=0,lastWidth=0,lastHeight=0;
  const widgets=[...root.querySelectorAll('[data-field]')];
  const direction=vec(0.68,0.92,1.34).normalize();
  let noticeTimer;
  const hint=()=>placing?'点击目标表面，将器件底部放到该点上方，Esc 取消。':
    (untouched?'将 STEP、STL、OBJ 或 GLB 拖入这里，替换示例。':
      '拖动旋转 · 滚轮缩放 · 右键平移 · 双击聚焦');
  function notice(message='',error=false) {
    clearTimeout(noticeTimer);
    status.classList.toggle('a-error',error);
    status.textContent=message||hint();
    if(message&&!locked)noticeTimer=setTimeout(()=>notice(),error?13000:5200);
  }
  function axis() {
    const ctx=pick('.a-axis').getContext('2d');
    ctx.clearRect(0,0,184,184);
    const q=camera.quaternion.clone().invert();
    const axes=[vec(1,0,0),vec(0,1,0),vec(0,0,1)].map((p,i)=>({p:p.applyQuaternion(q),i}));
    for (const {p,i} of axes.sort((a,b)=>a.p.z-b.p.z)) {
      ctx.strokeStyle=ctx.fillStyle=['#b6483a','#07815d','#346db7'][i];
      ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(92,92);
      ctx.lineTo(92+p.x*52,92-p.y*52);ctx.stroke();
      ctx.font='bold 23px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('XYZ'[i],92+p.x*68,92-p.y*68);
    }
  }
  function draw() {
    if(pending||root.hidden)return;
    pending=requestAnimationFrame(()=>{
      pending=0;
      if(!view.clientWidth||root.hidden)return;
      renderer.render(scene,camera);
      axis();
    });
  }
  orbit.addEventListener('change',draw);
  gizmo.addEventListener('change',draw);
  function bounds(items=parts) {
    const box=new T.Box3();
    body.updateMatrixWorld(true);
    for(const {node} of items)if(node.visible)box.expandByObject(node);
    return box.isEmpty()?new T.Box3(vec(-65,0,-55),vec(65,32,55)):box;
  }
  function illumination() {
    const box=bounds(),center=box.getCenter(vec());
    const r=Math.max(0.1,dims(box).length()*0.66);
    key.target.position.copy(center);
    key.position.copy(center).addScaledVector(vec(0.8,2,1.4),r);
    Object.assign(key.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:r*0.02,far:r*6});
    key.shadow.normalBias=r*0.0006;
    key.shadow.camera.updateProjectionMatrix();
    const step=Math.pow(10,Math.round(Math.log10(r/18)));
    grid.scale.setScalar(step/10);
    grid.position.y=-0.02*step;
    ground.position.y=-0.016*step;
    ground.scale.setScalar(step/10);
    grid.position.x=ground.position.x=Math.round(center.x/step)*step;
    grid.position.z=ground.position.z=Math.round(center.z/step)*step;
    const title=parts.some(p=>p.kind==='base')?'双轮机器人':parts.find(p=>p.kind==='file')?.node.name||'装配工作台';
    pick('.a-caption b').toggleAttribute('data-verbatim',!parts.some(p=>p.kind==='base')&&parts.some(p=>p.kind==='file'));    pick('.a-caption b').textContent=title;
    pick('.a-caption small').textContent='网格 '+step+' mm   ·   Y 轴向上';
    draw();
  }
  function fit(dir=camera.position.clone().sub(orbit.target).normalize(),items=parts) {
    const box=bounds(items),center=box.getCenter(vec());
    const size=Math.max(0.001,dims(box).length());
    const top=dir.y>0.99998;
    camera.up.set(0,1,0);
    camera.position.copy(center).addScaledVector(dir,size);
    camera.lookAt(center);
    const inv=camera.quaternion.clone().invert();
    let distance=0;
    const t=Math.tan(degToRad(camera.fov/2));
    for (const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const p=vec(x,y,z).sub(center).applyQuaternion(inv);
      distance=Math.max(distance,p.z+Math.max(Math.abs(p.x)/camera.aspect,Math.abs(p.y))/t);
    }
    distance*=top?1.25:untouched&&items===parts&&items.length===6&&camera.aspect>1?0.88:1.14;
    camera.near=size*0.0002;
    camera.far=Math.max(size,dims(bounds()).length())*180;
    camera.position.copy(center).addScaledVector(dir,Math.max(size*0.75,distance));
    camera.updateProjectionMatrix();
    orbit.target.copy(center);
    orbit.minDistance=size*0.005;orbit.maxDistance=camera.far/3;
    orbit.update();
    illumination();
  }
  function resize() {
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    if(!lastWidth)fit(direction);
    else if(Math.abs(w/h-lastWidth/lastHeight)>0.12)fit();
    lastWidth=w;lastHeight=h;
    draw();
  }
  new ResizeObserver(resize).observe(view);


  // Drive pose is independent of editable part transforms. The robot faces +Z.
  let driving=false, motors=[0,0], lastPacket=0, prevTime=0, frame=0;
  const isRobot=()=>parts.some(p=>p.kind==='base'&&p.node.visible);
  function stop() {
    motors=[0,0]; cancelAnimationFrame(frame); frame=0;
  }
  function driveFrame(now) {
    frame=0;
    if(!driving||root.hidden||now-lastPacket>700){stop();return;}
    const dt=clamp((now-prevTime)/1000,0,0.07);
    prevTime=now;
    const [left,right]=motors,theta=(right-left)*dt/axle;
    const travel=(left+right)*dt/2;
    const turn=body.rotation.y+theta/2;
    const delta=vec(Math.sin(turn)*travel,0,Math.cos(turn)*travel);
    body.position.add(delta);
    body.rotation.y+=theta;
    for(const part of parts)if(part.wheel) {
      const side=part.node.position.x>0?0:1;
      part.wheel.rotation.x+=motors[side]*dt/radius;
    }
    camera.position.add(delta);orbit.target.add(delta);
    illumination();
    orbit.update();
    draw();
    frame=requestAnimationFrame(driveFrame);
  }
  function drive(left,right) {
    if(!isRobot()||locked||gizmo.dragging||root.hidden||![left,right].every(Number.isFinite))return false;
    if(!left&&!right){stop();return true;}
    if(!driving) {
      driving=true;
      select(null);
      notice('差速运动预览 · 选择器件可返回装配原位');
    }
    motors=[clamp(left,-200,200),clamp(right,-200,200)];
    lastPacket=performance.now();
    if(!frame){prevTime=lastPacket;frame=requestAnimationFrame(driveFrame);}
    return true;
  }
  function resetPose() {
    stop();
    if(!driving)return;
    driving=false;
    camera.position.sub(body.position);
    orbit.target.sub(body.position);
    body.position.set(0,0,0);body.rotation.set(0,0,0);
    for(const p of parts)if(p.wheel)p.wheel.rotation.x=0;
    orbit.update();illumination();notice();
  }
  function renderList() {
    list.replaceChildren();
    for (const item of parts) {
      const row=document.createElement('div');
      row.className='a-entry'+(selected===item?' a-sel':'')+(item.node.visible?'':' a-dim');
      row.style.setProperty('--part',modules[item.kind][2]);
      row.innerHTML=`<button><i></i><span></span></button><button aria-label="${item.node.visible?'隐藏':'显示'}">${icon(item.node.visible?'eye':'hide')}</button>`;
      row.querySelector('span').textContent=item.node.name;
      row.title=item.node.name;row.toggleAttribute('data-verbatim',item.kind==='file');
      row.firstChild.onclick=()=>{
        if(locked)return;
        resetPose();
        if(!item.node.visible){remember();item.node.visible=true;illumination();}
        select(item);
      };
      row.lastChild.onclick=()=>{
        if(locked)return;
        resetPose();remember();
        item.node.visible=!item.node.visible;
        select(item.node.visible?item:item===selected?null:selected);
        illumination();
      };
      list.append(row);
    }
    pick('.a-count').textContent=parts.length;
    if(!parts.length)list.textContent='尚未放置器件';
    pick('.a-drive').hidden=!isRobot();
    cmd('save').disabled=!parts.length;
    cmd('clear').disabled=!parts.length;
    cmd('undo').disabled=!history.length;
  }
  function updateFields() {
    if(!selected)return;
    const node=selected.node;
    const box=sizeOf(node);
    helper.box.copy(box);
    for(const field of widgets) {
      const [p,a]=field.dataset.field.split('-');
      if(document.activeElement!==field)field.value=mm(p==='p'?node.position[a]:radToDeg(node.rotation[a]));
    }
    const current=selected.initial.clone().multiply(node.scale);
    scaleInput.value=node.scale.toArray().every(n=>n===node.scale.x)?Number(node.scale.x.toPrecision(6)):'';
    pick('.a-size span').textContent=current.toArray().map(mm).join(' × ')+' mm';
    pick('.a-size span').title='器件本地 X × Y × Z 外包尺寸';
    const board=Object.hasOwn(espNames,selected.kind)||selected.kind==='esp';
    pick('.a-adjust').hidden=!board;
    if(board)for(const field of root.querySelectorAll('[data-dim]'))field.value=mm(current[field.dataset.dim]);
    draw();
  }
  const adjust=document.createElement('div');
  adjust.className='a-adjust';
  adjust.innerHTML='参考板型 · 按实测修正外形（mm）<div><label>宽 <input type="number" data-dim="x" min="0.01" step="0.1"></label><label>长 <input type="number" data-dim="z" min="0.01" step="0.1"></label></div>';
  pick('.a-size').after(adjust);
  function select(item) {
    selected=item;
    placing=false;
    canvas.style.cursor='';
    cmd('pin').classList.remove('active');
    gizmo.detach();
    if(selected)gizmo.attach(selected.node);
    helper.visible=!!selected;
    pick('fieldset').hidden=!item;
    pick('.a-nothing').hidden=!!item;
    renderList();
    updateFields();
    notice();
    draw();
  }
  function snapshot() {
    return {entries:parts.map(item=>({item,state:pose(item)})),selected,untouched};
  }
  function release(items) {
    const used=new Set([...parts,...history.flatMap(s=>s.entries.map(e=>e.item))]);
    const resources=new Set();
    for(const item of items)if(!used.has(item)&&!item.kind.startsWith('lib_'))item.node.traverse(node=>{
      if(node.geometry)resources.add(node.geometry);
      if(node.isInstancedMesh)resources.add(node);
      for(const m of [node.material].flat())if(m){
        resources.add(m);
        for(const v of Object.values(m))if(v?.isTexture)resources.add(v);
      }
    });
    resources.forEach(r=>r.dispose());
  }
  function remember(s=snapshot()) {
    history.push(s);
    if(history.length>16)release(history.shift().entries.map(e=>e.item));
    cmd('undo').disabled=false;
  }
  function replace(items,focus=null,viewDir=direction) {
    const prev=parts;
    body.clear();
    parts=items;
    for(const p of parts)body.add(p.node);
    select(focus);
    fit(viewDir);
    release(prev);
  }
  function undo() {
    if(!history.length||locked||gizmo.dragging)return;
    resetPose();
    const s=history.pop();
    for(const {item,state} of s.entries)setPose(item,state);
    untouched=s.untouched;
    replace(s.entries.map(e=>e.item),s.selected,camera.position.clone().sub(orbit.target).normalize());
  }
  function change(fn) {
    if(!selected||locked)return;
    resetPose();remember();fn(selected.node);
    updateFields();illumination();
  }
  for(const field of widgets)field.onchange=()=>{
    if(!selected)return;
    const [p,a]=field.dataset.field.split('-'),n=field.valueAsNumber;
    if(Number.isFinite(n))change(node=>{if(p==='p')node.position[a]=n;else node.rotation[a]=degToRad(n);});
    else {field.blur();updateFields();}
  };
  scaleInput.onchange=()=>{
    const n=scaleInput.valueAsNumber;
    if(n>0&&Number.isFinite(n)){change(node=>node.scale.setScalar(n));fit();}
    else updateFields();
  };
  for(const input of root.querySelectorAll('[data-dim]'))input.onchange=()=>{
    const a=input.dataset.dim,n=input.valueAsNumber;
    if(n>0&&Number.isFinite(n))change(node=>{node.scale[a]=n/selected.initial[a];});
    else updateFields();
  };
  function mode(name) {
    gizmo.setMode(name);
    cmd('move').classList.toggle('active',name==='translate');
    cmd('rotate').classList.toggle('active',name==='rotate');
  }
  function remove() {
    if(!selected||locked)return;
    resetPose();remember();
    body.remove(selected.node);
    parts=parts.filter(p=>p!==selected);
    select(null);illumination();
  }
  pick('.a-snap').onchange=e=>{
    gizmo.setTranslationSnap(e.target.checked?1:null);
    gizmo.setRotationSnap(e.target.checked?Math.PI/12:null);
  };
  let dragState,pressed;
  gizmo.addEventListener('dragging-changed',e=>{orbit.enabled=!e.value;});
  gizmo.addEventListener('mouseDown',()=>{dragState=snapshot();pressed=null;});
  gizmo.addEventListener('objectChange',updateFields);
  gizmo.addEventListener('mouseUp',()=>{
    if(dragState)remember(dragState);
    dragState=null;
    illumination();
  });
  function hit(e) {
    const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    const mouse=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(mouse,camera);
    body.updateMatrixWorld(true);
    const objects=parts.filter(p=>p.node.visible&&(!placing||p!==selected));
    const result=ray.intersectObjects(objects.map(o=>o.node),true)[0];
    if(!result)return null;
    let root=result.object;
    while(root.parent&&root.parent!==body)root=root.parent;
    return {item:objects.find(p=>p.node===root),point:result.point};
  }
  canvas.addEventListener('pointerdown',e=>{
    pressed=e.button===0&&!gizmo.dragging&&!locked?[e.clientX,e.clientY]:null;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!pressed||Math.hypot(e.clientX-pressed[0],e.clientY-pressed[1])>5)return;
    pressed=null;
    const result=hit(e);
    if(placing&&selected) {
      if(!result){notice('请点击另一个零件的表面。');return;}
      change(node=>{
        const center=sizeOf(node).getCenter(vec());
        node.position.x+=result.point.x-center.x;
        node.position.z+=result.point.z-center.z;
        node.position.y+=result.point.y-sizeOf(node).min.y;
      });
      select(selected);
      notice('已沿 Y 轴贴放，可在布局中微调间隙。');
      return;
    }
    resetPose();
    select(result?.item||null);
  });
  canvas.addEventListener('dblclick',e=>{
    const result=hit(e);
    if(result)fit(undefined,[result.item]);
  });
  document.addEventListener('keydown',e=>{
    if(root.hidden||locked||e.target.closest('input,textarea,dialog')||espDialog.open)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();}
    else if(e.key==='Delete')remove();
    else if(e.key==='Escape'){if(gizmo.dragging)gizmo.reset();else select(placing?selected:null);}
  });
  function uniqueName(kind) {
    const base=modules[kind][0];
    if(!parts.some(p=>p.node.name===base))return base;
    let n=2;
    while(parts.some(p=>p.node.name===base+' '+n))n++;
    return base+' '+n;
  }
  async function addPart(kind) {
    if(locked)return;
    if(parts.length>=180){notice('每份装配最多 180 件。',true);return;}
    try {
      const item=await make(kind,uniqueName(kind));
      resetPose();
      remember();
      const b=bounds();
      item.node.position.set(parts.length?b.max.x+item.initial.x/2+12:0,-sizeOf(item.node).min.y,0);
      if(parts.length)item.node.position.x-=sizeOf(item.node).getCenter(vec()).x-item.node.position.x;
      body.add(item.node);parts.push(item);
      untouched=false;
      select(item);mode('translate');fit();
      list.scrollTop=list.scrollHeight;
      notice('已添加 '+item.node.name+'，可拖动坐标轴，或选择「贴放」后点击目标表面。');
    }catch(error){notice(error.message,true);}
  }
  async function demo(initial=false) {
    resetPose();
    const items=[];
    for(const [kind,name,x,y,z,angle] of [
      ['base','双轮底盘',0,51,0,0],['drive','左轮电机',82,32.5,0,0],
      ['drive','右轮电机',-82,32.5,0,0],['pi','Raspberry Pi 4B',0,62.6,-18,0],
      ['esp','ESP32 DevKit',6,64.6,44,Math.PI/2],['sonar','HC-SR04',0,71,88,0]
    ]) {
      const item=await make(kind,name);
      item.node.position.set(x,y,z);
      item.node.rotation.y=angle;
      if(name==='左轮电机')item.node.children[0].scale.x=-1;
      items.push(item);
    }
    if(!initial)remember();
    untouched=true;
    replace(items);
  }

  async function importFiles(files) {
    if(!files.length||locked)return;
    resetPose();
    locked=true;
    root.classList.add('a-loading');
    let message,err=false;
    try {
      const project=files.some(f=>/\.json$/i.test(f.name));
      if(project&&files.length!==1)throw Error('请单独打开一个 PiLab 装配文件。');
      if(project) {
        notice('正在打开装配…');
        const items=await openProject(files[0]);
        remember();
        untouched=false;
        replace(items);
        message='装配已打开，共 '+items.length+' 个零件。';
      } else {
        const items=untouched?[]:parts.slice();
        for(const file of files) {
          notice('正在解析 '+file.name+'…');
          await new Promise(r=>setTimeout(r,35));
          const item=await make('file',file.name,file);
          const b=sizeOf(item.node);
          item.node.position.y=-b.min.y;
          if(items.length)item.node.position.x=bounds(items).max.x+item.initial.x/2+10;
          items.push(item);
        }
        remember();
        untouched=false;
        replace(items,items.at(-1));
        mode('translate');
        const unit=/\.(obj|stl)$/i.test(files.at(-1).name)?'，按毫米读取，尺寸不符时可修改倍率':'';
        message='已导入 '+files.length+' 个模型'+unit+'。';
      }
    }catch(error){
      message='导入失败 · '+(error?.message||'文件格式不受支持，请检查模型。'); err=true;
    }finally{
      locked=false;
      root.classList.remove('a-loading');
      notice(message,err);
    }
    return !err;
  }
  fileInput.onchange=()=>{importFiles([...fileInput.files]);fileInput.value='';};
  const cover=pick('.a-drag');
  root.addEventListener('dragover',e=>{e.preventDefault();cover.hidden=false;});
  root.addEventListener('dragleave',e=>{if(!root.contains(e.relatedTarget))cover.hidden=true;});
  root.addEventListener('drop',e=>{
    e.preventDefault();cover.hidden=true;importFiles([...e.dataTransfer.files]);
  });
  function zoom(k) {
    camera.position.sub(orbit.target).multiplyScalar(k).add(orbit.target);orbit.update();draw();
  }
  const commands={
    load:()=>fileInput.click(),
    save:async()=>{await saveProject(parts);notice('已生成包含模型和布局的装配文件，可通过「导入模型」重新打开。');},
    fit:()=>fit(),top:()=>fit(vec(0,1,0.00001)),home:()=>fit(direction),
    in:()=>zoom(0.78),out:()=>zoom(1/0.78),undo,reset:resetPose,demo:()=>demo(),
    clear:()=>{resetPose();remember();untouched=false;replace([]);},
    bin:remove,move:()=>{select(selected);mode('translate');},rotate:()=>{select(selected);mode('rotate');},
    pin:()=>{
      placing=!placing;
      if(placing)gizmo.detach();else gizmo.attach(selected.node);
      canvas.style.cursor=placing?'crosshair':'';
      cmd('pin').classList.toggle('active',placing);
      notice();draw();
    },
    drop:()=>change(node=>{node.position.y-=sizeOf(node).min.y;})
  };
  for (const [name,action] of Object.entries(commands))cmd(name).onclick=async()=>{
    if(!locked)try{await action();}catch(error){notice(error.message,true);}
  };
  cmd('inventory').onclick=()=>choose({mode:'assembly',onAdd:k=>addPart('lib_'+k)});
  for(const b of root.querySelectorAll('[data-part]'))b.onclick=()=>{
    if(b.dataset.part==='esp')espDialog.showModal();else addPart(b.dataset.part);
  };
  for(const b of espDialog.querySelectorAll('[data-esp]'))b.onclick=()=>{
    espDialog.close();addPart(b.dataset.esp);
  };
  mode('translate');
  resize();
  const ready=demo(true);
  return {ready,drive,stop,resetPose,isRobot,fit:()=>fit(),toFile:()=>saveProject(parts,true),importFile:async file=>{await ready;return importFiles([file]);}};
}
