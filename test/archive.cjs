const assert=require('node:assert/strict');
const test=require('./browser.cjs');
test(async({page,act,click})=>{
  await act('new');await click('[data-kit=empty]');
  const upload=file=>page.locator('[data-ui=file]').setInputFiles(file);
  const OBJ='v 0 0 0\nv 20 0 0\nv 0 20 10\nf 1 2 3\n';
  await upload({name:'立柱.obj',mimeType:'text/plain',buffer:Buffer.from(OBJ)});
  const rows=page.locator('[data-row]');
  await rows.first().waitFor();await page.keyboard.press('Control+d');
  await rows.nth(1).waitFor();
  const download=page.waitForEvent('download');await act('export');await click('[data-download=archive]');
  const file=await download;
  assert.match(file.suggestedFilename(),/\.robot\.zip$/);
  await file.saveAs('.state/parts.robot.zip');
  await act('new');await click('[data-kit=empty]');
  await upload('.state/parts.robot.zip');await rows.nth(1).waitFor();
  const result=await page.evaluate(async()=>{
    const {unpack,pack,useArchive,hasManifest}=await import('/studio/archive.js');
    const {listProjects,readProject,projectBlob,loadFile}=await import('/studio/projects.js');
    const {unzipSync,zipSync}=await import('three/addons/libs/fflate.module.js');
    const entries=await listProjects();
    const doc=await readProject(entries[0].id);
    const blob=await projectBlob(doc,true);
    const archive=new File([blob],'renamed.zip');
    if(!await hasManifest(archive))throw Error('missing manifest');
    const data=await unpack(archive);
    if(data.files.length!==1)throw Error('Duplicated shared assets');
    const {doc:another}=await loadFile(archive);
    if(another.id===doc.id||another.parts.length!==2)throw Error('import overwrote the source project');
    const zip=unzipSync(new Uint8Array(await blob.arrayBuffer()));
    zip['assets/000.bin'][0]^=1;
    let bad=0;
    try{await unpack(new Blob([zipSync(zip,{level:0})]));}catch{bad++;}
    try{await pack({files:[{name:'x.obj',size:110*1024**2}]});}catch{bad++;}
    const large=useArchive({files:[{size:64*1024**2},{size:1}]});
    return {bad,large,name:data.files[0].name,text:await data.files[0].text()};
  });
  assert.deepEqual(result,{bad:2,large:true,name:'立柱.obj',text:OBJ});
  console.log('PASS editable archive import, shared models, new project, original bytes, size selection and integrity checks');
}).catch(e=>{console.error(e);process.exitCode=1;});
