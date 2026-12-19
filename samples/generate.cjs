// Generate examples from the same editor, CAD kernel and exporters that users run.
// Each invocation uses a fresh browser profile and a new output directory.
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const host=require('../test/host.cjs'),browser=require('../test/browser.cjs');

async function exportExamples({page,click,act},folder){
  const ready=()=>page.locator('[data-ui=saved]').filter({hasText:'已保存到本机'}).waitFor({timeout:45000});
  await act('new');await click('[data-kit=empty]');await act('plate');await click('[data-plate-action=apply]');
  await page.locator('[data-cmd=alignPi]').waitFor({timeout:45000});await act('alignPi');await ready();
  const file=page.waitForEvent('download',{timeout:120000});
  const summary=await page.evaluate(async instructions=>{
    const {fresh,readProject,listProjects,projectBlob,loadFile,saveBlob}=await import('/studio/projects.js');
    const {compileRobot}=await import('/studio/rig.js');
    const {recording,copyPoses,restoreFrames}=await import('/studio/poses.js');
    const {savePackage}=await import('/studio/robot-export.js');
    const {operations}=await import('/studio/sequence.js');
    const {drillCSV,plateDXF}=await import('/studio/plate-design.js');
    const {fieldBlob}=await import('/studio/terrain.js');
    const {strToU8,zipSync}=await import('three/addons/libs/fflate.module.js');
    const bytes=async file=>new Uint8Array(await file.arrayBuffer());
    const files={'README.md':strToU8(instructions)},rows=[];
    const plate=await readProject((await listProjects())[0].id);
    if(plate.parts.length!==2||!plate.parts[0].plate)throw Error('Plate project not ready');
    const save=async (name,doc,steps=[])=>{
      doc.name=name;doc.customName=true;
      const rig=compileRobot(doc),ops=operations(rig);
      if(steps.length)doc.program=steps.map(([op,value])=>{
        const def=ops.get(op);
        if(!def||value<def.lo||value>def.hi)throw Error(name+' invalid '+op);
        return {op,value};
      });
      const binary=await projectBlob(doc);
      const {doc:imported}=await loadFile(new File([binary],name+'.robot.json'));
      if(doc.parts.length!==imported.parts.length||imported.id===doc.id)throw Error(name+' project restore failed');
      if(doc.poses){
        const target=compileRobot(imported).joints.filter(j=>!j.passive);
        restoreFrames(imported.poses,target);
        const portable=copyPoses(doc.poses,true);
        restoreFrames(portable,target,true);
        files[name+'.poses.json']=strToU8(JSON.stringify(portable,null,2));
      }
      files[name+'.robot.json']=await bytes(binary);
      files[name+'.ros.zip']=await bytes(await savePackage(imported,'urdf'));
      rows.push([name,doc.parts.length,steps.length,doc.poses?.frames?.length||0]);
    };
    files['01-plate.step']=await bytes(plate.parts[0].file);
    files['01-plate.dxf']=strToU8(plateDXF(plate.parts[0].plate));
    files['01-plate.csv']=strToU8(drillCSV(plate.parts[0].plate));
    await save('01-mount',plate);

    const rover=fresh('rover');
    rover.terrain.layouts[0]=[{kind:'crate',x:0,z:1.5,turn:0}];
    files['02-warehouse.field.json']=await bytes(fieldBlob(rover.terrain));
    await save('02-rover',rover,[['laser',600],['wait',1],['drive',-250]]);
    await save('03-omni',fresh('omni'),[['drive',400],['slide',300],['turn',90],['drive',-300],['wait',.5]]);
    const arm=fresh('arm'),machine=compileRobot(arm);
    const pose=(x,y,z,q,time=1.6)=>{
      const values=machine.art[0].solver.target(x,y,z,q);
      if(!values)throw Error('IK target outside arm reach');
      return {q:values,time};
    };
    arm.poses=recording(machine.joints.filter(j=>!j.passive),[
      pose(190,134,215,.7),pose(190,52,215,.7),pose(190,52,215,.22,.6),
      pose(190,134,215,.22),pose(-185,164,246,.22,2.5),
      pose(-185,164,246,.72,.6),{q:machine.values(),time:2}
    ]);
    await save('04-arm',arm);
    const dog=fresh('dog'),quad=compileRobot(dog);
    const legPose=(bend,side)=>({time:1.1,q:quad.joints.map(j=>{
      const sign=j.name[1]==='L'?1:-1;
      const amount=j.name.includes('calf')?-2*bend:j.name.includes('thigh')?bend:sign*side;
      return Math.min(j.max,Math.max(j.min,j.home+amount));
    })});
    dog.poses=recording(quad.joints,[legPose(0,0),legPose(.12,.04),legPose(.23,.1),legPose(.12,.04),legPose(0,0)]);
    await save('05-quadruped',dog);
    await save('06-drone',fresh('air'),[['height',800],['drive',450],['slide',300],['wait',1],['slide',-300],['drive',-450],['height',0]]);
    const zip=zipSync(files,{level:4});
    saveBlob(new Blob([zip],{type:'application/zip'}),'PiLab-Demos.zip');
    return rows;
  },fs.readFileSync(path.join(__dirname,'README.md'),'utf8'));
  const download=await file;
  const pack=path.join(folder,'PiLab-Demos.zip');
  await download.saveAs(pack);
  const {unzipSync}=await import('three/addons/libs/fflate.module.js');
  const entries=unzipSync(fs.readFileSync(pack));
  for(const [name,bytes] of Object.entries(entries)){
    assert.match(name,/^(?:[a-z0-9.-]+|README\.md)$/);
    fs.writeFileSync(path.join(folder,name),bytes,{flag:'wx'});
  }
  assert.equal(summary.length,6);
  console.table(summary);
  console.log('Exported',Object.keys(entries).length,'files to',folder);
}

async function main(){
  const output=path.resolve(__dirname,'output');
  fs.mkdirSync(output,{recursive:true});
  if(fs.lstatSync(output).isSymbolicLink())throw Error('Linked output directory');
  const folder=fs.mkdtempSync(path.join(output,'PiLab-'));
  await host('preview',async env=>{
    process.env.PILAB_PORT=env.PILAB_PORT;
    delete process.env.PILAB_BRIDGE;
    await browser(args=>exportExamples(args,folder));
    if(process.argv.includes('--verify'))await browser(args=>require('./verify.cjs')(args,folder));
  });
}
main().catch(e=>{console.error(e);process.exitCode=1;});
