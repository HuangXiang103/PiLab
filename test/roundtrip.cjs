const assert=require('node:assert/strict');
require('./browser.cjs')(async({page})=>{
 const results=await page.evaluate(async()=>{
   const {kitInfo,kit}=await import('/studio/kits.js'),{compileRobot}=await import('/studio/rig.js');
   const {loadFile,encode,decode}=await import('/studio/projects.js');
   const {packageFiles}=await import('/studio/robot-export.js');
   const {zipSync}=await import('three/addons/libs/fflate.module.js');
   const {Vector3}=await import('three');
   const lines=[];
   for(const [id] of kitInfo){
     try{
      const d=kit(id),initial=compileRobot(d);
      const bytes=zipSync({pilab_description:packageFiles(d)},{level:0});
      const {doc}=await loadFile(new File([bytes],id+'.zip'));
      const rig=compileRobot(doc);
      const original=initial.size.toArray(),restored=rig.size.toArray();
      const error=Math.max(...original.map((n,i)=>Math.abs(n-restored[i])))*1000;
      const missing=initial.joints.filter(j=>!rig.joints.some(x=>x.name===j.name)).map(j=>j.name);
      const cmd=rig.joints.map(j=>j.home+.1);rig.set(cmd);rig.group.updateMatrixWorld(true);
      rig.group.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error(id+' non-finite');});
      if(id==='arm'||id==='dog'){
        const restored=await decode(await encode(doc,true));
        if(restored.parts.length!==doc.parts.length)throw Error('invalid project round trip');
      }
      lines.push([id,rig.joints.length,missing.join(','),+error.toFixed(3)]);
     }catch(e){lines.push([id,0,e.message,-1]);}
   }
   return lines;
 });console.table(results);
 assert.deepEqual(results.filter(r=>r[2]||r[3]<0||r[3]>3),[]);
}).catch(e=>{console.error(e);process.exitCode=1;});
