// A portable project keeps each original CAD/URDF asset once. Use ZIP STORE
// so a large STEP is never inflated to a base64 string or compressed in RAM.
import {strToU8,strFromU8,unzipSync,zipSync} from 'three/addons/libs/fflate.module.js';
const KiB=1024,MiB=KiB*KiB;
const manifest='project.json',kind='pilab-archive-v1';
const maxAssets=256*MiB,maxFile=90*MiB,maxMeta=2*MiB;
const maxZip=maxAssets+maxMeta+MiB;
const path=i=>'assets/'+String(i).padStart(3,'0')+'.bin';
const invalid=()=>{throw Error('项目包不完整、已损坏或版本不受支持。');};
const tooLarge=()=>{throw Error('项目模型总量超过 256 MiB。请拆分项目或简化模型。');};
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  byte=>byte.toString(16).padStart(2,'0')).join('');
export const useArchive=record=>record.files.reduce((sum,file)=>sum+file.size,0)>64*MiB;
export async function hasManifest(file){
  const header=new Uint8Array(await file.slice(0,30+manifest.length).arrayBuffer());
  return header.length>=30+manifest.length&&header[0]===80&&header[1]===75&&header[2]===3&&header[3]===4&&
    header[26]===manifest.length&&header[27]===0&&strFromU8(header.slice(30))===manifest;
}

export async function pack(record){
  const bytes={},files=[];
  let size=0;
  for(const file of record.files){
    if(file.size>maxFile||!file.name||file.name.length>512)invalid();
    size+=file.size;
    if(size>maxAssets)tooLarge();
    const data=new Uint8Array(await file.arrayBuffer());
    bytes[path(files.length)]=data;
    files.push({name:file.name,size:file.size,sha256:await hash(data)});
  }
  const meta=strToU8(JSON.stringify({...record,archive:kind,files}));
  if(meta.length>maxMeta)invalid();
  return new Blob([zipSync({[manifest]:meta,...bytes},{level:0})],{type:'application/zip'});
}

export async function unpack(file){
  if(file.size>maxZip)tooLarge();
  const seen=new Set();let total=0,entries;
  try{
    entries=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:item=>{
      const {name,size,originalSize,compression}=item;
      if(seen.has(name)||seen.size>180||compression!==0||size!==originalSize||
         !Number.isInteger(size)||size<0||size>(name===manifest?maxMeta:maxFile)||
         (name!==manifest&&!/^assets\/\d{3}\.bin$/.test(name)))invalid();
      seen.add(name);total+=size;
      if(total>maxAssets+maxMeta)invalid();
      return true;
    }});
  }catch{invalid();}
  let data;
  try{data=JSON.parse(strFromU8(entries[manifest]));}catch{invalid();}
  if(data?.archive!==kind||!Array.isArray(data.files)||data.files.length>180||
      data.files.length+1!==seen.size)invalid();
  const files=[];
  for(const item of data.files){
    const bytes=entries[path(files.length)];
    if(!item||!bytes||bytes.length!==item.size||typeof item.name!=='string'||!item.name||
       item.name.length>512||/[\\/\x00-\x1f]/.test(item.name)||item.sha256!==await hash(bytes))invalid();
    files.push(new File([bytes],item.name));
  }
  return {...data,files};
}
