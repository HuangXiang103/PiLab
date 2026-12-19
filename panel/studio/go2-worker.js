import {assemble} from './go2-source.js';
import {zipSync} from '/three/examples/jsm/libs/fflate.module.js';

async function download(path,url,size){
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',
    cache:'force-cache',redirect:'error',signal:AbortSignal.timeout(150000)});
  if(!response.ok||!response.body)throw Error(path);
  const data=new Uint8Array(size),reader=response.body.getReader();
  let offset=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(offset+value.length>size){await reader.cancel();throw Error(path);}
    data.set(value,offset);
    offset+=value.length;
  }
  if(offset!==size)throw Error(path);
  return data;
}
try{
  const files=await assemble(download,(count,total,path)=>postMessage({count,total,path}));
  const model=zipSync(files,{level:3});
  postMessage({model},[model.buffer]);
}catch(e){
  postMessage({error:true,integrity:e.message.startsWith('SHA-256')});
}
