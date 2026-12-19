const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:process.env.PILAB_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await b.newPage();await page.goto('http://127.0.0.1:'+(process.env.PILAB_PORT||8765)+'/');
 const out=await page.evaluate(async()=>{
 const {inspect,estimate,fresh,decode,encode,readProject,writeProject,deleteProject,relationOK,changePose}=await import('/studio/projects.js');
 const {kitInfo}=await import('/studio/kits.js');
 const {mount}=await import('/studio/parts.js');
 const T=await import('three');
 const report=[];
 for(const [name] of kitInfo){
   const doc=fresh(name),items=new Map();
   for(const p of doc.parts)items.set(p.id,{bounds:new T.Box3().setFromObject(mount(p),p.kind==='leg')});
   const tests=inspect(doc,items),spec=estimate(doc);
   const backup=await decode(JSON.parse(JSON.stringify(await encode(doc,true))));
   if(backup.parts.length!==doc.parts.length)throw Error('Invalid roundtrip');
   await writeProject(doc);
   if((await readProject(doc.id)).parts.length!==doc.parts.length)throw Error('Missing item');
   await deleteProject(doc.id);
   report.push([name,spec.type,doc.parts.length,tests.map(t=>t.text).join(',')]);
 }
 const a=fresh('rover'),root=a.parts[0],child=a.parts[1];
 child.parent=root.id;root.parent=child.id;
 if(relationOK(a.parts))throw Error('cyclic relation');
 root.parent=null;
 const before=child.p[2];changePose(a.parts,root.id,[0,119,60],[0,90,0]);
 if(Math.abs(before-child.p[0])>.001)throw Error('parent rotation');
 return report;
 });console.table(out);if(out.some(r=>r[3]))throw Error('Check design clearance');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
