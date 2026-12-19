import * as T from 'three';
import {zipSync,strToU8} from 'three/addons/libs/fflate.module.js';
import {mount,kindName} from './parts.js';
import {compileRobot} from './rig.js';
import {repo,revision} from './go2-source.js';
import {t,displayName,locale} from '../i18n/locale.js';

const num=n=>String(+n.toFixed(8));
const line=a=>a.map(num).join(' ');
const vector=v=>line([v.z,v.x,v.y]);
const matrix=new T.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1);
const inverse=matrix.clone().invert();
const noScale=m=>{
  const t=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
  m.decompose(t,q,s);q.normalize();
  return new T.Matrix4().compose(t,q,s.set(1,1,1));
};
function quote(value){
  if(typeof value==='number')return num(value);
  let s=String(value??'').replace(/[\n\r\0]/g,' ');
  if(/^\s*[=@+\-]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function bom(doc){
  const rows=[['序号','零件','模型','父零件','连接方式','X mm','Y mm','Z mm','绕 X °','绕 Y °','绕 Z °','宽 mm','高 mm','长 mm','颜色','源文件']];
  rows[0]=rows[0].map(t);
  doc.parts.forEach((p,i)=>{
    const n=mount(p),size=new T.Box3().setFromObject(n,true).getSize(new T.Vector3());
    const parent=doc.parts.find(a=>a.id===p.parent);
    rows.push([i+1,displayName(p),t(kindName(p.kind)),parent?displayName(parent):'base_link',p.joint?.type||'fixed',
      ...p.p,...p.r,...size.toArray().map(n=>+n.toFixed(2)),p.color||'',p.file?.name||'']);
  });
  return '\uFEFF'+rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
}
// STL has no native unit, colour or hierarchy. Bake mm -> m and instance transforms,
// split colours into URDF visuals and preserve the hierarchy with one link per joint.
function binary(chunks,bounds){
  const total=chunks.reduce((s,o)=>s+o.count/3,0);
  const bytes=new Uint8Array(84+50*total),f=new DataView(bytes.buffer);
  f.setUint32(80,total,true);
  let offset=84;
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),n=a.clone(),edge=a.clone();
  const write=p=>{
    if(![p.x,p.y,p.z].every(Number.isFinite))throw Error('发现无效网格坐标。');
    f.setFloat32(offset,p.x,true);f.setFloat32(offset+4,p.y,true);f.setFloat32(offset+8,p.z,true);offset+=12;
  };
  for(const {geometry,transform,count,start} of chunks){
    const pos=geometry.attributes.position,idx=geometry.index,flip=transform.determinant()<0;
    const pt=(to,j)=>to.fromBufferAttribute(pos,idx?idx.getX(j):j).applyMatrix4(transform).multiplyScalar(.001);
    for(let i=start;i<start+count;i+=3){
      pt(a,i);pt(b,i+(flip?2:1));pt(c,i+(flip?1:2));
      n.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
      write(n);write(a);write(b);write(c);offset+=2;
      bounds.expandByPoint(a);bounds.expandByPoint(b);bounds.expandByPoint(c);
    }
  }
  return bytes;
}
function visualGeometry(link,files,stats){
  const transform=matrix.clone().multiply(link.frame.clone().invert());
  const bins=new Map();
  function add(obj,world,instanceColor){
    const g=obj.geometry,groups=Array.isArray(obj.material)?g.groups:
      [{start:0,count:g.index?.count??g.attributes.position.count,materialIndex:0}];
    const to=transform.clone().multiply(world);
    for(const {start,count,materialIndex} of groups){
      const m=Array.isArray(obj.material)?obj.material[materialIndex]:obj.material;
      if(!m||!count||count%3!==0)continue;
      // Text decals cannot be expressed in STL. Omit their transparent quads.
      if(m.map&&m.transparent&&g.type==='PlaneGeometry')continue;
      const color=(m.color||new T.Color(0xa3b0bf)).clone();
      if(instanceColor)color.multiply(instanceColor);
      if(g.attributes.color&&m.vertexColors)color.multiply(new T.Color().fromBufferAttribute(g.attributes.color,g.index?.getX(start)??start));
      const key=color.getHexString();
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push({geometry:g,transform:to,start,count});
      stats.triangles+=count/3;
      if(stats.triangles>2800000)throw Error('网格超过 280 万三角面，请简化模型后导出。');
    }
  }
  for(const o of link.meshes){
    if(!o.isInstancedMesh){add(o,o.matrixWorld);continue;}
    for(let i=0;i<o.count;i++){
      const t=new T.Matrix4(),color=new T.Color();
      o.getMatrixAt(i,t);if(o.instanceColor)o.getColorAt(i,color);
      add(o,o.matrixWorld.clone().multiply(t),color);
    }
  }
  const bounds=new T.Box3(),result=[];
  for(const [color,chunks] of bins){
    const name=link.name+'_'+color,path='meshes/'+name+'.stl';
    files[path]=binary(chunks,bounds);
    const rgb=[0,2,4].map(i=>parseInt(color.slice(i,i+2),16)/255);
    result.push(`    <visual name="${name}"><geometry><mesh filename="package://pilab_description/${path}"/></geometry><material name="m_${name}"><color rgba="${line(rgb)} 1"/></material></visual>`);
  }
  if(!bounds.isEmpty()){
    const size=bounds.getSize(new T.Vector3()).toArray().map(n=>Math.max(n,.0001));
    result.push(`    <collision><origin xyz="${line(bounds.getCenter(new T.Vector3()).toArray())}"/><geometry><box size="${line(size)}"/></geometry></collision>`);
  }
  return result.join('\n');
}
function connection({parent,frame,name,edge:j}){
  const local=parent.frame.clone().invert().multiply(frame);
  // The displayed home state is not necessarily zero (elbow, jaw, dog legs).
  if(j?.home){
    if(j.type==='prismatic')local.multiply(new T.Matrix4().makeTranslation(j.axis.clone().multiplyScalar(-j.home*1000)));
    else local.multiply(new T.Matrix4().makeRotationAxis(j.axis,-j.home));
  }
  const converted=matrix.clone().multiply(local).multiply(inverse);
  const t=new T.Vector3().setFromMatrixPosition(converted).multiplyScalar(.001);
  const r=new T.Euler().setFromRotationMatrix(converted,'ZYX');
  const xml=[`  <joint name="${j?.name??'fix_'+name}" type="${j?.type??'fixed'}">`,
    `    <parent link="${parent.name}"/><child link="${name}"/>`,
    `    <origin xyz="${line(t.toArray())}" rpy="${line([r.x,r.y,r.z])}"/>`];
  if(j){
    xml.push(`    <axis xyz="${vector(j.axis)}"/>`);
    if(j.type!=='continuous'){
      let min=j.min,max=j.max;
      if(j.mirror){
        const {source,ratio,offset}=j.mirror;
        const limits=[source.min*ratio+offset,source.max*ratio+offset];
        min=Math.min(...limits);max=Math.max(...limits);
      }
      xml.push(`    <limit lower="${num(min)}" upper="${num(max)}" effort="1" velocity="${j.type==='prismatic'?'.1':'1'}"/>`);
    }
    if(j.mirror)xml.push(`    <mimic joint="${j.mirror.source.name}" multiplier="${num(j.mirror.ratio)}" offset="${num(j.mirror.offset)}"/>`);
  }
  return xml.join('\n')+'\n  </joint>';
}
export function packageFiles(doc){
  const r=compileRobot(doc),links=[],boundaries=new Map(),stats={triangles:0};
  for(const [i,{carrier}] of [...r.items.values()].entries())boundaries.set(carrier,{name:'part_'+(i+1)});
  for(const j of r.edges)boundaries.set(j.node,{name:'link_'+j.name,edge:j});
  const base={name:'base_link',frame:new T.Matrix4(),meshes:[]};links.push(base);
  for(const a of r.art)a.payload.visible=false;
  r.group.updateMatrixWorld(true);
  function walk(o,parent){
    if(!o.visible)return;
    const row=boundaries.get(o);
    let current=parent;
    if(row){
      current={...row,frame:noScale(o.matrixWorld),meshes:[],parent};links.push(current);
    }
    if(o.isMesh)current.meshes.push(o);
    for(const c of o.children)walk(c,current);
  }
  walk(r.group,base);
  const files={};
  const xml=['<?xml version="1.0"?>','<robot name="pilab_robot">'];
  for(const link of links)xml.push('  <link name="'+link.name+'">\n'+visualGeometry(link,files,stats)+'\n  </link>');
  for(const link of links.slice(1))xml.push(connection(link));
  xml.push('</robot>','');
  const text=xml.join('\n');
  files['urdf/robot.urdf']=strToU8(text);
  files['robot_local.urdf']=strToU8(text.replaceAll('package://pilab_description/',''));
  files['parts.csv']=strToU8(bom(doc));
  files['config/home.json']=strToU8(JSON.stringify(Object.fromEntries(r.joints.map(j=>[j.name,j.home])),null,2));
  files['package.xml']=strToU8(`<?xml version="1.0"?>
<package format="3"><name>pilab_description</name><version>0.1.0</version>
<description>PiLab kinematic model</description>
<maintainer email="maintainer@example.invalid">Local developer</maintainer>
<license>Proprietary</license><buildtool_depend>ament_cmake</buildtool_depend>
<export><build_type>ament_cmake</build_type></export></package>`);
  files['CMakeLists.txt']=strToU8(`cmake_minimum_required(VERSION 3.16)
project(pilab_description)
find_package(ament_cmake REQUIRED)
install(DIRECTORY config meshes urdf DESTINATION share/pilab_description)
ament_package()
`);
  const statsLine=locale()==='en'
    ?`${doc.parts.length} parts, ${links.length} links and ${r.joints.length} independent joints. The meshes contain ${stats.triangles} triangles.`
    :`包含 ${doc.parts.length} 个零件，${links.length} 个连杆，${r.joints.length} 个独立关节。网格共 ${stats.triangles} 个三角面。`;
  const license=doc.parts.find(p=>p.asset?.userData.unitreeLicense)?.asset.userData.unitreeLicense;
  const notice=license?`\n## Unitree Go2\n\nMesh source: ${repo}/tree/${revision}/robots/go2_description\n\n${license}`:'';
  files['README.md']=strToU8(`# PiLab 机器人描述

${statsLine}
以米、弧度为单位，ROS X 向前，Y 向左，Z 向上。配置中的 home.json 是装配时的关节值。没有发布关节值时，查看器的零位可能不同于工作台姿态。

- 使用普通 URDF 阅读器时，从本目录打开 robot_local.urdf，保留 meshes 文件夹。
- 在具有 ament_cmake 和 colcon 的 ROS 2 工作空间中，将 pilab_description 放进 src，运行 colcon build --packages-select pilab_description 后加载 urdf/robot.urdf。
- parts.csv 保留工作台原始坐标，单位 mm，X 向左、Y 向上、Z 向前。图形按材质拆分，STL 不携带纹理。
- 导出用于运动学和可视化。非等比缩放可能影响转轴。碰撞体是各连杆的外包框，关节 effort、velocity 是占位值，没有测量质量、惯量、电机或物理接触。不要将占位数据用于真机控制。
- 发布前请按实际情况修改 package.xml 中的维护者和许可信息。
`.split('\n').map(t).join('\n')+notice);
  return files;
}
export async function savePackage(doc,type){
  if(type==='bom')return new Blob([bom(doc)],{type:'text/csv;charset=utf-8'});
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const files=packageFiles(doc),packed=zipSync({pilab_description:files},{level:4});
  return new Blob([packed],{type:'application/zip'});
}
