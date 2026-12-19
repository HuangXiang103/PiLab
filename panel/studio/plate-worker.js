import {OcctKernel} from '/generated/solid/index.js';
import {plateStep} from './plate-solid.js';

// One independent kernel per export. The main thread also terminates the
// worker on cancel, so CAD memory can be returned without reloading the lab.
self.onmessage=async({data})=>{
  let kernel;
  try{
    kernel=await OcctKernel.init({wasm:'/generated/solid/occt-wasm.wasm'});
    const text=plateStep(kernel,data);
    self.postMessage({step:new Blob([text],{type:'model/step'})});
  }catch(e){
    self.postMessage({error:String(e.message||e).slice(0,260)});
  }finally{kernel?.[Symbol.dispose]?.();}
};
