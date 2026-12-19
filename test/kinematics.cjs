const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:process.env.PILAB_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await b.newPage();await page.goto('http://127.0.0.1:'+(process.env.PILAB_PORT||8765)+'/');
 const report=await page.evaluate(async()=>{
 const {kitInfo,kit,part}=await import('/studio/kits.js');
 const {compileRobot}=await import('/studio/rig.js');
 const {Vector3}=await import('three');
 const lines=[];
 for(const [id] of kitInfo){
  const robot=compileRobot(kit(id));
  const before=robot.values();
  const {spec}=robot;
  for(let i=0;i<12;i++){
    robot.tick({dt:.04,t:i/20,v:spec.vmax*.3,w:.1,steer:.25,lateral:0,demo:true,flying:true});
    robot.group.updateMatrixWorld(true);
    robot.group.traverse(o=>{if(o.matrixWorld.elements.some(n=>!Number.isFinite(n)))throw Error('invalid matrix '+id+' '+o.name);});
  }
  if(!robot.values().some((x,i)=>Math.abs(x-before[i])>.001))throw Error(id+' no joint motion');
  robot.reset();
  if(robot.values().some((v,i)=>Math.abs(v-before[i])>.0001))throw Error('failed reset '+id);
  lines.push([id,before.length,robot.cameras.length,robot.lasers.length,robot.sonars.length]);
 }
 const doc=kit('empty'),a=part('cube'),b=part('camera',10,50,50,{parent:a.id});
 a.joint={type:'revolute',axis:'Y',pivot:[0,0,0],min:-90,max:90};doc.parts.push(a,b);
 const rig=compileRobot(doc);rig.set([Math.PI/2]);
 const eye=rig.items.get(b.id).carrier.getWorldPosition(new Vector3());
 if(eye.distanceTo(new Vector3(50,50,-10))>.0001)throw Error('attachment '+eye.toArray());
 return lines;
 });console.table(report);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
