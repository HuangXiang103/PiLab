import * as T from 'three';
import {catalog,kindName,cadKind,wheelKinds} from './parts.js';
import {kit,part,dupName,snapshot,kitInfo,siteForKit} from './kits.js';
import {subassembly} from './step.js';
import {devices} from '../library/definitions.js';
import {copyPoses} from './poses.js';
import {go2Legs,prepareGo2} from './go2.js';
import {plateDetails} from './plate-design.js';
import {copyTerrain,oldTerrain,blankTerrain} from './terrain.js';
import {hasManifest,pack,unpack,useArchive} from './archive.js';

const {radToDeg,clamp}=T.MathUtils;
const format='pilab-robot-v2';
const legacy={base:'base',drive:'drive',esp:'esp',legacyPi:'pi',legacySonar:'sonar',legacyServo:'servo',file:'file'};
const fileLimit=90*1024*1024;
export const limit=180;
export const jointTypes=['fixed','revolute','prismatic','wheel','camera','lidar'];
export const uid=()=>crypto.randomUUID();
const copyProgram=program=>program?.map(({op,value})=>({op,value}));
export const copy=d=>({...d,parts:d.parts.map(snapshot),program:copyProgram(d.program),poses:copyPoses(d.poses),terrain:copyTerrain(d.terrain)});
export const cleanName=(name,alt='机器人')=>String(name??'').replace(/[\x00-\x1F\\/:*?"<>|]/g,' ').trim().slice(0,64)||alt;
export const saveBlob=(blob,name)=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
export const fresh=id=>({...kit(id),id:uid(),terrain:blankTerrain(siteForKit[id]??0)});
export function descendants(parts,id){
  const found=new Set([id]);
  for(let i=0;i<parts.length;i++){
    const size=found.size;
    for(const p of parts)if(found.has(p.parent))found.add(p.id);
    if(found.size===size)break;
  }
  return found;
}
export function relationOK(parts){
  const parent=new Map(parts.map(p=>[p.id,p.parent]));
  if(parent.size!==parts.length)return false;
  for(const p of parts){
    let current=p;const visited=new Set();
    while(current?.parent){
      if(!parent.has(current.parent)||visited.has(current.parent))return false;
      visited.add(current.parent);current={parent:parent.get(current.parent)};
    }
  }
  return true;
}
function transform(p){
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...p.r.map(T.MathUtils.degToRad)));
  return m.setPosition(...p.p);
}
export function changePose(parts,id,p,r,relatives=parts.map(snapshot)){
  const original=relatives.find(q=>q.id===id),node=parts.find(q=>q.id===id);
  if(!original||!node)return;
  const valid=n=>Number.isFinite(n)&&Math.abs(n)<=100000;
  if(p?.every(valid))node.p=[...p];
  if(r?.every(valid))node.r=[...r];
  const targets=descendants(parts,id);if(targets.size===1)return;
  const delta=transform(node).multiply(transform(original).invert());
  for(const child of parts)if(child.id!==id&&targets.has(child.id)){
    const src=relatives.find(q=>q.id===child.id);
    if(!src)continue;
    const out=delta.clone().multiply(transform(src));
    child.p=new T.Vector3().setFromMatrixPosition(out).toArray().map(n=>+n.toFixed(5));
    child.r=new T.Euler().setFromRotationMatrix(out).toArray().slice(0,3).map(n=>+radToDeg(n).toFixed(5));
  }
}
export async function encode(doc,portable){
  const result={format,unit:'mm',id:doc.id,kit:doc.kit,name:doc.name,customName:!!doc.customName,rpm:doc.rpm,updated:Date.now(),
    program:copyProgram(doc.program),poses:copyPoses(doc.poses),terrain:copyTerrain(doc.terrain),parts:[],files:[]};
  const index=new Map();
  for(const p of doc.parts){
    const {asset,file,...record}=snapshot(p);
    if(file){
      if(!index.has(file)){
        index.set(file,result.files.length);
        if(!portable)result.files.push(file);
        else result.files.push({name:file.name,data:await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onerror=()=>reject(reader.error);
          reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(file);
        })});
      }
      record.file=index.get(file);
    }
    result.parts.push(record);
  }
  return result;
}
export async function projectBlob(doc,archive=false){
  const record=await encode(doc,false);
  if(archive||useArchive(record))return pack(record);
  const json=new Blob([JSON.stringify(await encode(doc,true))],{type:'application/json'});
  return json.size>fileLimit?pack(record):json;
}
const triple=(a,min=-100000,max=100000)=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&n>=min&&n<=max);
function checkRecord(raw){
  if(!raw||typeof raw.kind!=='string'||(!Object.hasOwn(catalog,raw.kind)&&!cadKind(raw.kind))||
     typeof raw.id!=='string'||!/^p[a-zA-Z0-9_-]{2,48}$/.test(raw.id)||!triple(raw.p)||!triple(raw.r)||!triple(raw.s,.0001,10000)||
     (raw.color!=null&&!/^#[a-f0-9]{6}$/i.test(raw.color)))throw Error('项目包含无效零件、尺寸或姿态。');
  const j=raw.joint;
  if(j&&(!jointTypes.includes(j.type)||!['X','Y','Z'].includes(j.axis)||!triple(j.pivot)||
    !Number.isFinite(j.min)||!Number.isFinite(j.max)||!Number.isFinite(j.home??0)||
    j.min>=j.max||j.min>(j.home??0)||j.max<(j.home??0)||j.min< -10000||j.max>10000))
    throw Error('关节轴、原点或行程范围无效。');
  const nameOk=s=>typeof s==='string'&&/^[A-Za-z0-9_]{1,80}$/.test(s);
  if(j?.name!=null&&!nameOk(j.name)||j?.mimic&&(!nameOk(j.mimic.name)||
    ![j.mimic.offset,j.mimic.ratio].every(v=>Number.isFinite(v)&&Math.abs(v)<=10000)))
    throw Error('关节名称或联动系数无效。');
}
export async function decode(data,local=false){
  if(!data||data.format!==format||data.unit!=='mm'||!Array.isArray(data.parts)||data.parts.length>limit||
    !Array.isArray(data.files)||data.files.length>limit)throw Error('请选择 PiLab 机器人项目。');
  data.parts.forEach(checkRecord);
  if(!relationOK(data.parts))throw Error('装配关系重复、成环或缺少父零件。');
  const files=data.files.map(f=>local?f:new File([Uint8Array.from(atob(f.data),s=>s.charCodeAt(0))],f.name));
  const doc={...fresh('empty'),name:cleanName(data.name),customName:!!data.customName,rpm:Number.isFinite(data.rpm)?clamp(data.rpm,10,600):150};
  if(data.poses!=null)doc.poses=copyPoses(data.poses);
  if(data.program!=null){
    if(!Array.isArray(data.program)||data.program.length>48||!data.program.every(s=>s&&
      typeof s.op==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(s.op)&&Number.isFinite(s.value)&&Math.abs(s.value)<=100000))
      throw Error('动作程序格式错误。一个程序最多 48 步。');
    doc.program=copyProgram(data.program);
  }
  if(kitInfo.some(([id])=>id===data.kit))doc.kit=data.kit;
  const site=siteForKit[doc.kit]??0;
  doc.terrain=copyTerrain(data.terrain)??(local&&!data.archive?oldTerrain(site):blankTerrain(site));
  if(local)doc.id=data.id;
  const cache=new Map();
  for(const raw of data.parts){
    const p=part(raw.kind,0,0,0,{name:cleanName(raw.name,kindName(raw.kind)),customName:!!raw.customName||raw.kind==='file',p:raw.p,r:raw.r,s:raw.s,
      id:raw.id,parent:raw.parent||null,joint:raw.joint||null,hide:!!raw.hide,locked:!!raw.locked,color:raw.color??null,mirror:!!raw.mirror});
    if(cadKind(p.kind)){
      if(p.kind==='file'){
        const file=files[raw.file];
        if(!(file instanceof File))throw Error('项目缺少原始模型。');
        p.file=file;
        if(raw.plate!=null&&raw.solids==null&&/\.step$/i.test(file.name))p.plate=plateDetails(raw.plate).spec;
      }
      if(raw.link!=null){
        if(typeof raw.link!=='string'||!p.file||!/\.(zip|urdf)$/i.test(p.file.name))throw Error('URDF 源文件无效。');
        if(!cache.has(p.file)){
          const {parseRobot}=await import('./urdf.js');
          const parsed=await parseRobot(p.file,limit);
          cache.set(p.file,new Map(parsed.parts.map(item=>[item.link,item.asset])));
        }
        p.asset=cache.get(p.file).get(raw.link);p.link=raw.link;
        if(!p.asset)throw Error('源文件缺少连杆 '+p.name);
        doc.parts.push(p);continue;
      }
      const key=[p.kind,raw.file,p.mirror].join(':');
      if(!cache.has(key)){
        const {make}=await import('../assembly.js');
        const node=(await make(legacy[p.kind],p.name,p.file)).node;
        if(p.kind==='drive'&&p.mirror)node.children[0].scale.x=-1;
        cache.set(key,node);
      }
      p.asset=cache.get(key);
      if(raw.solids!=null){
        if(p.kind!=='file'||!/\.(stp|step)$/i.test(p.file.name))throw Error('该模型不支持实体拆分。');
        p.asset=subassembly(p.asset,raw.solids).asset;p.solids=[...raw.solids];
      }
    }
    doc.parts.push(p);
  }
  return doc;
}
export async function loadFile(file){
  if(/\.zip$/i.test(file.name)&&await hasManifest(file)){
    const data=await unpack(file);
    return {doc:await decode({...data,id:uid()},true)};
  }
  if(file.size>(/\.robot(?: \(\d+\))?\.json$/i.test(file.name)?130*1024*1024:fileLimit))
    throw Error('单个文件请控制在 90 MiB 内。大型装配可先简化几何体。');
  if(/\.(zip|urdf)$/i.test(file.name)){
    const {parseRobot}=await import('./urdf.js');
    const {name,parts}=await parseRobot(file,limit);
    parts.forEach(checkRecord);
    return {doc:prepareGo2({...fresh('empty'),name:cleanName(name),customName:true,parts})};
  }
  if(!file.name.toLowerCase().endsWith('.json')){
    const {make}=await import('../assembly.js');
    const n=await make('file',file.name,file);
    const bounds=new T.Box3().setFromObject(n.node);
    const p=part('file',0,-bounds.min.y,0,{customName:true,name:cleanName(file.name.replace(/\.[^.]+$/,'')),asset:n.node,file});
    return {part:p};
  }
  const data=JSON.parse(await file.text());
  if(data.format!=='pilab-assembly-v1')return {doc:await decode(data)};
  if(!Array.isArray(data.parts)||data.parts.length>limit)throw Error('装配文件过大。');
  const {openProject}=await import('../assembly.js');
  const nodes=await openProject(file),doc=fresh('empty');
  doc.customName=true;doc.name=cleanName(file.name.replace(/(\.pilab)?\.json$/i,''));
  for(const {kind,node,file:source} of nodes){
    const k=kind.startsWith('lib_')?kind.slice(4):({pi:'legacyPi',sonar:'legacySonar',servo:'legacyServo'})[kind]||kind;
    const p=part(k,...node.position.toArray(),{name:dupName(doc.parts,cleanName(node.name)),
      r:node.rotation.toArray().slice(0,3).map(radToDeg),s:node.scale.toArray(),hide:!node.visible});
    if(cadKind(k)){
      p.asset=node;p.mirror=k==='drive'&&node.children[0].scale.x<0;
      if(source)p.file=source;
      node.position.set(0,0,0);node.rotation.set(0,0,0);node.scale.setScalar(1);node.visible=true;
    }else if(!kind.startsWith('lib_')&&Object.hasOwn(catalog,k)){
      // Legacy ESP modules have no standoffs. Preserve the PCB height.
      const offset=new T.Vector3(0,-9*p.s[1],0).applyEuler(node.rotation);
      p.p=new T.Vector3(...p.p).add(offset).toArray();
    }
    checkRecord(p);doc.parts.push(p);
  }
  return {doc};
}

let database;
function openDB(){
  return database??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('pilab-mechanics',1);
    req.onupgradeneeded=()=>{for(const name of ['designs','index'])req.result.createObjectStore(name);};
    req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
  });
}
async function transaction(mode,operation){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const t=db.transaction(['designs','index'],mode);
    const out=operation(t.objectStore('designs'),t.objectStore('index'));
    t.oncomplete=()=>resolve(out?.result);
    t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);
  });
}
export const listProjects=async()=>(await transaction('readonly',(d,idx)=>idx.getAll())).sort((a,b)=>b.updated-a.updated);
export const readProject=async id=>{
  const data=await transaction('readonly',d=>d.get(id));
  if(!data)throw Error('找不到本地项目。');
  return decode(data,true);
};
export const writeProject=async doc=>{
  const row=await encode(doc,false);
  await transaction('readwrite',(d,idx)=>{
    d.put(row,row.id);
    idx.put({name:row.name,customName:row.customName,id:row.id,updated:row.updated,kit:row.kit,count:row.parts.length},row.id);
  });
};
export const deleteProject=id=>transaction('readwrite',(d,idx)=>{d.delete(id);idx.delete(id);});
export function estimate(doc){
  const n=doc.parts,has=k=>n.some(p=>p.kind===k);
  const powered=n.filter(p=>wheelKinds.includes(p.kind)||p.joint?.type==='wheel');
  const paired=powered.some(p=>p.p[0]>0)&&powered.some(p=>p.p[0]<0);
  const radius=p=>{
    if(devices[p.kind]?.port==='wheel')return devices[p.kind].d*p.s[1]/2;
    if(p.kind==='drive')return 32.5*p.s[1];
    if(p.kind==='track')return 54*p.s[1];
    if(p.joint?.type==='wheel'&&p.asset)return new T.Box3().setFromObject(p.asset).getSize(new T.Vector3()).y*p.s[1]/2;
    return 60*p.s[1];
  };
  const wheelRadius=powered.length?Math.min(...powered.map(radius)):0;
  const width=powered.length?Math.max(...powered.map(p=>p.p[0]))-Math.min(...powered.map(p=>p.p[0])):0;
  const go2=go2Legs(n),legs=go2.length||n.filter(p=>p.kind==='leg').length;
  const flight=has('drone')&&n.filter(p=>p.kind==='prop').length>=4;
  const legged=go2.length===4||legs>=4&&n.filter(p=>p.kind==='leg'&&p.p[0]>0).length>=2&&n.filter(p=>p.kind==='leg'&&p.p[0]<0).length>=2;
  const type=flight?'air':legged?'quad':!paired?'fixed':has('steer')?'ack':n.filter(p=>p.kind==='omni').length>=4?'omni':has('track')?'track':'diff';
  const vmax=flight?1.55:legged?.26:paired?Math.min(3,wheelRadius*2*Math.PI*doc.rpm/60000):0;
  return {type,flight,legged,paired,powered,width,wheelRadius,vmax,legs,radius,go2,
    label:({air:'四旋翼',quad:legs+' 足步行',fixed:'固定平台',ack:'阿克曼转向',omni:'全向驱动',track:'履带差速',diff:powered.length+' 轮差速'})[type]};
}
export function inspect(doc,items){
  const results=[],e=estimate(doc),parts=doc.parts,add=(p,text)=>results.push({id:p?.id,text});
  if(!parts.length)add(null,'先放入车架或导入模型。');
  if(e.powered.length&&!e.paired)add(e.powered[0],'驱动轮需分布在 X 轴两侧。');
  if(e.legs&&!e.legged)add(parts.find(p=>p.kind==='leg'),'足式行走需要左右各至少两条腿。');
  if(parts.some(p=>p.kind==='drone')&&!e.flight)add(null,'飞行机架需要至少四个旋翼。');
  if(e.type==='ack'&&!e.powered.some(p=>p.kind!=='steer'))add(null,'阿克曼转向还需要后轴驱动轮。');
  if(e.powered.some(p=>p.kind==='omni')&&e.type!=='omni')add(null,'全向移动需要四个麦克纳姆轮。');
  for(const p of e.powered)if(Math.abs(p.p[1]-e.radius(p))>2)add(p,p.name+' 的轮缘未对齐地面。');
  const seen=new Map();
  for(const p of parts){
    const k=[p.kind,p.link??p.file?.name,...p.p,...p.r].join('_');
    if(seen.has(k))add(p,p.name+' 和 '+seen.get(k)+' 位于相同坐标。');
    seen.set(k,p.name);
    const bb=items.get(p.id)?.bounds;
    if(bb?.min.y< -3&&!e.powered.includes(p))add(p,p.name+' 低于地面 '+Math.round(-bb.min.y)+' mm。');
    if(p.joint?.type==='wheel'&&!wheelKinds.includes(p.kind)&&p.kind!=='file')add(p,'自定义轮请使用 CAD 文件。');
  }
  const sensor=p=>['pi','lidar','camera','gimbal','pan','motor','servo','s3mini','s3wroom','c3mini','lolin32','stop','lamp','sonar','battery','tray','lift'].includes(p.kind);
  for(let i=0;i<parts.length;i++){
    const a=parts[i];if(!sensor(a))continue;
    const ab=items.get(a.id)?.bounds;if(!ab)continue;
    for(const b of parts.slice(i+1)){
      if(!sensor(b))continue;
      const bb=items.get(b.id)?.bounds;if(!bb)continue;
      const size=ab.clone().intersect(bb).getSize(new T.Vector3());
      if(Math.min(size.x,size.y,size.z)>3.5)add(a,a.name+' 与 '+b.name+' 的外包框重叠，请检查间隙。');
    }
  }
  return results;
}
