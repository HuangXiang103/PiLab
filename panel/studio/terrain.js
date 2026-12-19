import {places,propTypes,propBounds} from './world.js';

const schema='pilab-field-v1';
const maxItems=48;
const invalid=()=>{throw Error('场地数据无效。请检查场景编号、位置、方向和物件数量。');};
function siteNumber(site){
  if(!Number.isInteger(site)||site<0||site>=places.length)invalid();
  return site;
}
export function validateLayout(items){
  if(!Array.isArray(items)||items.length>maxItems)invalid();
  return items.map(item=>{
    if(!item)invalid();
    const {kind,x,z,turn=0}=item;
    if(typeof kind!=='string'||!Object.hasOwn(propTypes,kind)||![x,z].every(Number.isFinite)||
       !Number.isInteger(turn)||turn<0||turn>3)invalid();
    const bounds=propBounds({kind,x,z,turn});
    if(Math.max(-bounds.x1,bounds.x2,-bounds.z1,bounds.z2)>5.950001||Math.hypot(x,z)<.6)invalid();
    return {kind,x,z,turn};
  });
}
export const blankTerrain=site=>({site:siteNumber(site),layouts:places.map(()=>[])});
export function copyTerrain(data){
  if(data==null)return;
  if(!Array.isArray(data.layouts)||data.layouts.length>places.length)invalid();
  const result=blankTerrain(data.site);
  data.layouts.forEach((items,i)=>result.layouts[i]=validateLayout(items));
  return result;
}

// Migrate a previous browser-only field when reading an older local design.
// Leave its original store untouched. New robots start on a clean course.
export function oldTerrain(site){
  const data=blankTerrain(site);
  for(let i=0;i<places.length;i++){
    try{
      const json=localStorage.getItem('pilab.terrains.v1.'+i);
      if(json)data.layouts[i]=validateLayout(JSON.parse(json));
    }catch{}
  }
  return data;
}
export function fieldBlob({site,layouts}){
  const data={format:schema,unit:'m',site:siteNumber(site),items:validateLayout(layouts[site])};
  return new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
}
export async function readField(file){
  if(!file||file.size>65536)invalid();
  let data;
  try{data=JSON.parse(await file.text());}catch{invalid();}
  if(data?.format!==schema||data.unit!=='m')invalid();
  return {site:siteNumber(data.site),items:validateLayout(data.items)};
}
