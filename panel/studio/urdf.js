import * as T from 'three';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {unzipSync,strFromU8} from 'three/addons/libs/fflate.module.js';
import {part} from './kits.js';
import {home as go2Home,verifiedLicense} from './go2-source.js';

// ROS expresses positions in metres, X forward, Y left, Z up. Every visual
// stays in its URDF link frame, including its own origin, rotation and mesh scale.
const {clamp,radToDeg}=T.MathUtils;
const xyz=(...n)=>new T.Vector3(...n);
const basis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(
  0,1,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,1));
const inverse=basis.clone().invert();
const mat4=()=>new T.Matrix4();
const nodes=(el,tag)=>Array.from(el?.children||[]).filter(c=>c.localName===tag);
const first=(el,tag)=>nodes(el,tag)[0];
const attr=(el,key,defaultValue='')=>el?.getAttribute(key)??defaultValue;
const fail=reason=>{throw Error('URDF · '+reason);};
function number(value,otherwise){
  if(value===''&&otherwise!==undefined)return otherwise;
  if(value===''||!Number.isFinite(+value))fail('无效的数值或未展开的 Xacro 表达式。');
  return +value;
}
function vector(string,defaultValue='0 0 0',length=3){
  const a=(string||defaultValue).trim().split(/\s+/).map(s=>number(s));
  if(a.length!==length)fail('坐标或颜色分量数量错误。');
  return a;
}
function origin(el){
  const o=first(el,'origin'),p=vector(attr(o,'xyz')),r=vector(attr(o,'rpy'));
  return mat4().makeRotationFromEuler(new T.Euler(...r,'ZYX')).setPosition(...p);
}
function positive(n){
  const v=number(n);
  if(v<=0||v>1e4)fail('几何尺寸无效。');
  return v;
}
function cleanPath(path){
  const parts=[];
  for(const s of path.replaceAll('\\','/').split('/')){
    if(!s||s==='.')continue;
    if(s==='..'){if(!parts.length)return '';parts.pop();}
    else parts.push(s);
  }
  return parts.join('/');
}
function decodeArchive(bytes){
  let size=0,count=0;
  const files=unzipSync(bytes,{filter:entry=>{
    if(!/\.(urdf|stl|obj|dae)$|\/home\.json$/i.test(entry.name)&&
       !(entry.originalSize<=65536&&/(^|\/)(LICENSE|README\.md)$/i.test(entry.name)))return false;
    size+=entry.originalSize;
    if(++count>3600||size>180*1024*1024)fail('压缩包展开后过大，请先简化模型。');
    return true;
  }});
  return new Map(Object.entries(files).map(([key,f])=>[cleanPath(key),f]));
}
function packageContents(file,buffer){
  const zip=/\.zip$/i.test(file.name);
  const files=zip?decodeArchive(buffer):new Map([[file.name,buffer]]);
  const names=[...files.keys()],paths=names.filter(p=>/\.urdf$/i.test(p));
  let path=paths.find(p=>/(^|\/)robot_local\.urdf$/i.test(p));
  if(!path&&paths.length===1)path=paths[0];
  if(!path)fail(paths.length?'压缩包中有多份描述，请只保留一份 .urdf。':'请提供包含 .urdf 的 ZIP 包。');
  const dir=path.slice(0,path.lastIndexOf('/')+1),data=files.get(path);
  if(data.length>8*1024*1024)fail('描述文件超过 8 MiB。');
  const text=strFromU8(data);
  if(/<!DOCTYPE|<!ENTITY/i.test(text))fail('不支持外部 XML 声明。');
  const dom=new DOMParser().parseFromString(text,'application/xml');
  if(dom.querySelector('parsererror')||dom.documentElement.tagName!=='robot')fail('无法解析机器人 XML。');
  let home={};
  const config=names.find(k=>/(^|\/)config\/home\.json$/i.test(k));
  if(config){
    try{const v=JSON.parse(strFromU8(files.get(config)));if(v&&typeof v==='object')home=v;}catch{}
  }
  function meshPath(name){
    if(!/\.(obj|stl|dae)$/i.test(name))fail('仅支持 STL、OBJ 或静态 DAE 网格，请将 '+name.slice(0,100)+' 转为对应格式。');
    let rel=name.replaceAll('\\','/').replace(/^package:\/\//,'');
    try{rel=decodeURIComponent(rel);}catch{}
    const local=cleanPath(dir+rel);
    if(files.has(local))return local;
    const options=[rel,rel.split('/').slice(1).join('/'),rel.split('/').at(-1)];
    for(const candidate of options){
      if(!candidate)continue;
      const list=names.filter(k=>k===candidate||k.endsWith('/'+candidate));
      if(list.length===1)return list[0];
    }
    fail('在 ZIP 中找不到唯一的 '+name.slice(0,112)+'，请将网格一同打包。');
  }
  const go2=attr(dom.documentElement,'name')==='go2_description';
  if(go2)home={...go2Home,...home};
  return {root:dom.documentElement,files,home,meshPath,go2};
}

function staticCollada(bytes,Loader){
  const xml=strFromU8(bytes);
  if(/<!DOCTYPE|<!ENTITY|<(\w+:)?(image|texture|animation|controller|instance_node|light|camera)\b|<up_axis>\s*X_UP/i.test(xml))
    fail('仅支持无贴图、无动画的 Y 向上或 Z 向上静态 DAE。');
  const manager=new T.LoadingManager();
  manager.setURLModifier(()=>fail('不支持外部资源。'));
  const scene=new Loader(manager).parse(xml,'')?.scene;
  if(!scene)fail('无法读取 DAE 网格。');
  // Three converts Z-up to Y-up. URDF mesh coordinates are Z-up, in metres.
  // Keep the loader's unit scale separate from any URDF mesh scale.
  const root=new T.Group();
  scene.rotateX(Math.PI/2);
  scene.traverse(node=>{
    if(!node.isMesh)return;
    const surface=m=>new T.MeshStandardMaterial({color:m.color,roughness:.61,metalness:.34,
      side:T.DoubleSide,opacity:m.opacity,transparent:m.transparent});
    node.material=Array.isArray(node.material)?node.material.map(surface):surface(node.material);
  });
  root.add(scene);
  return root;
}

function models(pkg,Loader){
  const materials=new Map(),cache=new Map();
  const stl=new STLLoader(),obj=new OBJLoader();
  let triangles=0;
  function color(material){
    const values=attr(first(material,'color'),'rgba');
    if(values)return vector(values,'',4);
    return materials.get(attr(material,'name'))??[.54,.62,.74,1];
  }
  for(const m of nodes(pkg.root,'material'))materials.set(attr(m,'name'),color(m));
  function geometry(el){
    if(!el)fail('缺少可视几何体。');
    switch(el.localName){
    case 'box':return new T.Mesh(new T.BoxGeometry(...vector(attr(el,'size')).map(positive)));
    case 'sphere':return new T.Mesh(new T.SphereGeometry(positive(attr(el,'radius')),28,20));
    case 'cylinder':{
      const r=positive(attr(el,'radius')),h=positive(attr(el,'length'));
      return new T.Mesh(new T.CylinderGeometry(r,r,h,40).rotateX(Math.PI/2));
    }
    case 'mesh':{
      const key=pkg.meshPath(attr(el,'filename'));
      if(!cache.has(key)){
        const bytes=pkg.files.get(key);
        if(/\.stl$/i.test(key)){
          if(bytes.byteLength<15)fail('STL 文件为空。');
          const g=stl.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
          if(!g.attributes.normal)g.computeVertexNormals();
          cache.set(key,new T.Mesh(g));
        }else if(/\.dae$/i.test(key))cache.set(key,staticCollada(bytes,Loader));
        else cache.set(key,obj.parse(strFromU8(bytes)));
      }
      const mesh=cache.get(key).clone();
      const scale=vector(attr(el,'scale'),'1 1 1');
      if(scale.some(s=>s===0))fail('网格缩放不能为 0。');
      mesh.scale.fromArray(scale);
      return mesh;
    }
    default:fail('目前支持 box、sphere、cylinder、STL、OBJ 和静态 DAE。');
    }
  }
  return (link,bind)=>{
    const asset=new T.Group(),content=new T.Group();asset.add(content);
    content.scale.setScalar(1000);
    content.quaternion.copy(bind).invert().multiply(basis);
    for(const item of nodes(link,'visual')){
      const el=first(item,'geometry')?.firstElementChild;
      const mesh=geometry(el),preserve=/\.dae$/i.test(attr(el,'filename'));
      const [r,g,b,a]=color(first(item,'material'));
      const material=new T.MeshStandardMaterial({color:new T.Color().setRGB(r,g,b,T.SRGBColorSpace),
        metalness:.24,roughness:.57,transparent:a<1,opacity:clamp(a,0,1),side:T.DoubleSide});
      mesh.traverse(o=>{
        if(!o.isMesh)return;
        const g=o.geometry,points=g.index?.count??g.attributes.position?.count;
        if(!points||points%3)fail('网格没有有效三角面。');
        triangles+=points/3;
        if(triangles>2800000)fail('超过 280 万个三角面，请简化模型。');
        g.computeBoundingBox();
        if(![...g.boundingBox.min,...g.boundingBox.max].every(Number.isFinite))fail('网格包含无效坐标。');
        o.castShadow=o.receiveShadow=true;
        if(!preserve)o.material=material;
      });
      mesh.applyMatrix4(origin(item));
      content.add(mesh);
    }
    return asset;
  };
}

function assemblyTree(pkg,limit){
  const links=nodes(pkg.root,'link'),joints=nodes(pkg.root,'joint');
  if(!links.length||links.length>limit)fail('连杆数量需为 1 至 '+limit+'。');
  const rows=new Map(),names=new Set();
  for(const el of links){
    const key=attr(el,'name');
    if(!key||key.length>240||rows.has(key))fail('连杆名缺失、过长或重复。');
    rows.set(key,{key,el,children:[],q:0});
  }
  for(const joint of joints){
    const child=rows.get(attr(first(joint,'child'),'link')),parent=rows.get(attr(first(joint,'parent'),'link'));
    if(!child||!parent||child.parent)fail('连杆缺失，或一个连杆有多个父件。');
    const name=attr(joint,'name'),type=attr(joint,'type');
    if(!name||names.has(name))fail('关节名重复或缺失。');
    if(!['fixed','revolute','prismatic','continuous'].includes(type))fail('暂不支持 '+type+' 关节。');
    names.add(name);parent.children.push(child);
    Object.assign(child,{joint,parent,name,type});
    if(type==='fixed')continue;
    const axis=xyz(...vector(attr(first(joint,'axis'),'xyz'),'1 0 0'));
    if(axis.lengthSq()<1e-8)fail('关节方向轴无效。');
    child.axis=axis.normalize();
    const linear=type==='prismatic',unlimited=type==='continuous';
    const lim=first(joint,'limit'),fallback=linear ? .1 : unlimited?Math.PI*2:Math.PI;
    child.min=number(attr(lim,'lower'),-fallback);child.max=number(attr(lim,'upper'),fallback);
    if(child.min>=child.max)fail('关节 '+name+' 的行程无效。');
    const home=Object.hasOwn(pkg.home,name)?number(pkg.home[name]):0;
    child.q=clamp(home,child.min,child.max);
    const mimic=first(joint,'mimic');
    if(mimic)child.mimic={name:attr(mimic,'joint'),ratio:number(attr(mimic,'multiplier'),1),offset:number(attr(mimic,'offset'),0)};
  }
  for(const item of rows.values())if(item.mimic){
    const m=item.mimic,source=[...rows.values()].find(p=>p.name===m.name&&p.axis&&!p.mimic);
    if(!source)fail('联动关节缺少独立驱动源。');
    item.q=clamp(source.q*m.ratio+m.offset,item.min,item.max);
  }
  const roots=[...rows.values()].filter(r=>!r.parent);
  if(roots.length!==1)fail('需要一棵具有单个根连杆的装配树。');
  const ordered=[];
  function visit(row){
    ordered.push(row);
    row.world=row.parent?row.parent.world.clone().multiply(origin(row.joint)):mat4();
    if(row.q){
      const movement=row.type==='prismatic'?mat4().makeTranslation(row.axis.clone().multiplyScalar(row.q)):
        mat4().makeRotationAxis(row.axis,row.q);
      row.world.multiply(movement);
    }
    row.children.forEach(visit);
  }
  visit(roots[0]);
  if(ordered.length!==links.length)fail('装配图中存在环路。');
  return ordered;
}

function jointSpec(row,bind){
  if(!row.axis)return null;
  const a=row.axis.clone().applyQuaternion(basis);
  const linear=row.type==='prismatic',wheel=row.type==='continuous'&&/wheel|tire|tyre/i.test(row.name)&&!row.mimic;
  const factor=linear?1000:180/Math.PI;
  // A local change of basis represents arbitrarily oriented axes with the
  // same X/Y/Z handles and pivot editing that ordinary workbench parts use.
  const xyzValues=a.toArray().map(Math.abs);
  const n=wheel?0:xyzValues.indexOf(Math.max(...xyzValues));
  bind.setFromUnitVectors(xyz().setComponent(n,1),a);
  const spec={type:wheel?'wheel':linear?'prismatic':'revolute',axis:'XYZ'[n],
    name:row.safe,pivot:[0,0,0],min:row.min*factor,max:row.max*factor,home:row.q*factor};
  if(spec.min< -10000||spec.max>10000)fail('关节行程超过编辑范围。');
  return spec;
}

export async function parseRobot(file,limit=180){
  const pkg=packageContents(file,new Uint8Array(await file.arrayBuffer()));
  const dae=[...pkg.files.keys()].some(k=>/\.dae$/i.test(k));
  const Loader=dae?(await import('three/addons/loaders/ColladaLoader.js')).ColladaLoader:null;
  const rows=assemblyTree(pkg,limit),makeVisuals=models(pkg,Loader),parts=[],ids=new Map(),bounds=new T.Box3();
  let license='';
  for(const [path,bytes] of pkg.files)if(/(^|\/)(LICENSE|README\.md)$/i.test(path)){
    license=await verifiedLicense(bytes);
    if(license)break;
  }
  const aliases=new Map(),taken=new Set();
  for(const [i,row] of rows.entries())if(row.axis){
    let key=row.name.replace(/[^A-Za-z0-9_]/g,'_').slice(0,64)||'axis_'+i;
    if(taken.has(key)){
      const base=key;
      let n=2;
      while(taken.has(key))key=base+'_'+n++;
    }
    row.safe=key;taken.add(key);aliases.set(row.name,key);
  }
  for(const row of rows){
    const bind=new T.Quaternion(),joint=jointSpec(row,bind);
    if(joint&&row.mimic)joint.mimic={...row.mimic,name:aliases.get(row.mimic.name)};
    const q=new T.Quaternion().setFromRotationMatrix(row.world);
    const rotation=basis.clone().multiply(q).multiply(inverse).multiply(bind);
    const pos=xyz().setFromMatrixPosition(row.world).applyQuaternion(basis).multiplyScalar(1000);
    const r=new T.Euler().setFromQuaternion(rotation,'XYZ').toArray().slice(0,3).map(radToDeg);
    const asset=makeVisuals(row.el,bind);
    if(license)asset.userData.unitreeLicense=license;
    if(pkg.go2)asset.userData.go2=true;
    // Rotating a link's local AABB overestimates its depth (notably a
    // bent knee). Measure transformed vertices before grounding the robot.
    const frame=new T.Group();
    frame.quaternion.copy(rotation);frame.position.copy(pos);frame.add(asset);
    bounds.expandByObject(frame,true);
    frame.remove(asset);
    const sensor=pkg.go2&&!joint&&(row.key==='front_camera'||row.key==='radar')?
      {type:row.key==='radar'?'lidar':'camera',axis:'Z',pivot:[0,0,0],min:-180,max:180,home:0}:null;
    const p=part('file',...pos.toArray(),{r,asset,file,joint:joint||sensor,link:row.key,
      name:row.key.slice(0,64),parent:ids.get(row.parent)||null});
    ids.set(row,p.id);parts.push(p);
  }
  if(bounds.isEmpty())fail('连杆未包含可显示的 visual 几何体。');
  if(bounds.min.y< -1)for(const p of parts)p.p[1]-=bounds.min.y;
  return {parts,name:attr(pkg.root,'name')||file.name.replace(/\.[^.]+$/,'')};
}
