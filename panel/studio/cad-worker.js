// OCCT parsing can take several seconds. Keep it outside the render event loop.
importScripts('/occt/occt-import-js.js');
let parser;
async function load(){
  const res=await fetch('/occt/occt-import-js.wasm');
  if(!res.ok)throw Error('未能读取本地 STEP 解析器。');
  return self.occtimportjs({wasmBinary:new Uint8Array(await res.arrayBuffer()),locateFile:f=>'/occt/'+f});
}
self.onmessage=async({data:{id,buffer}})=>{
  try{
    const occt=await (parser??=load());
    const result=occt.ReadStepFile(new Uint8Array(buffer),{linearUnit:'millimeter'});
    const transfer=[];
    for(const m of result.meshes||[]){
      for(const a of [m.attributes.position,m.attributes.normal,m.index]){
        if(!a)continue;
        a.array=a===m.index?new Uint32Array(a.array):new Float32Array(a.array);
        transfer.push(a.array.buffer);
      }
    }
    self.postMessage({id,result},transfer);
  }catch(e){parser=null;self.postMessage({id,error:e.message||'STEP 模型解析失败。'});}
};
