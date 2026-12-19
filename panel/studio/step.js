import * as T from 'three';

export function solids(node){
  return node?.children[0]?.children.filter(m=>Number.isInteger(m.userData.stepId))||[];
}

export function partitions(node,grouped){
  const groups=new Map();
  for(const mesh of solids(node)){
    const {stepId:i,stepGroup,stepName}=mesh.userData;
    const key=grouped&&stepGroup?stepGroup:i;
    const name=grouped&&stepName?stepName:
      (mesh.name&&!/^SOLID$/i.test(mesh.name)?mesh.name:stepName||'实体')+' '+String(i+1).padStart(2,'0');
    if(!groups.has(key))groups.set(key,{name,indices:[],bounds:new T.Box3()});
    const row=groups.get(key);
    row.indices.push(i);
    mesh.geometry.computeBoundingBox();
    row.bounds.union(mesh.geometry.boundingBox);
  }
  return [...groups.values()];
}

// OCCT supplies its meshes in a common, millimetre assembly frame. Keep that
// frame in each subset instead of re-tessellating or baking edited poses.
export function subassembly(node,indices){
  const raw=node?.children[0],pool=solids(node);
  if(!raw||!Array.isArray(indices)||!indices.length||indices.length>pool.length||
    !indices.every(i=>Number.isInteger(i)&&i>=0))throw Error('STEP 实体索引无效。');
  const chosen=new Set(indices);
  const inner=raw.clone(false);inner.position.set(0,0,0);
  for(const mesh of pool)if(chosen.has(mesh.userData.stepId))inner.add(mesh.clone());
  if(inner.children.length!==indices.length)throw Error('STEP 装配中的部分实体无法读取。');
  const center=new T.Box3().setFromObject(inner).getCenter(new T.Vector3());
  const delta=center.clone().add(raw.position);
  inner.position.copy(center).negate();
  const asset=node.clone(false);asset.add(inner);asset.updateMatrixWorld(true);
  return {asset,delta};
}

export function splitPart(original,rows,make){
  const turn=new T.Euler(...original.r.map(T.MathUtils.degToRad),'XYZ');
  const scale=new T.Vector3(...original.s);
  return rows.map(({name,indices})=>{
    const {asset,delta}=subassembly(original.asset,indices);
    const pos=delta.multiply(scale).applyEuler(turn).add(new T.Vector3(...original.p));
    return make('file',...pos.toArray(),{asset,file:original.file,solids:[...indices],
      r:[...original.r],s:[...original.s],color:original.color,parent:original.parent,name});
  });
}
