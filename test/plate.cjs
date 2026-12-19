const assert=require('node:assert/strict'),fs=require('node:fs');
const browse=require('./browser.cjs');

async function mechanicalChecks(){
  const {plateDetails,plateDefault,pattern,drillCSV}=await import('../panel/studio/plate-design.js');
  const {plateStep}=await import('../panel/studio/plate-solid.js');
  const {OcctKernel}=await import('occt-wasm');
  const model=plateDefault(),p=model.sets[0];
  assert.throws(()=>plateDetails({...model,sets:[p,p]}),/重叠/);
  assert.throws(()=>plateDetails({...model,width:58}),/边缘/);
  assert.throws(()=>plateDetails({...model,round:40}),/圆角/);
  assert.throws(()=>plateDetails({...model,sets:[{...p,outer:2}]}),/外径/);
  assert.throws(()=>plateDetails({...model,sets:[{...p,rise:NaN}]}));
  assert.throws(()=>plateDetails({...model,sets:[]}));
  const k=await OcctKernel.init();
  try{
    const asymmetric={...model,width:172,height:3,sets:[{...p,x:-18,z:3},{...pattern(2),x:50,z:-5}]};
    const drilled={...model,round:0,sets:[{...pattern(4),x:11,z:-13}]};
    const limits={...model,width:250,depth:300,sets:Array.from({length:6},(_,i)=>({...pattern(2),x:i%2?50:-50,z:(Math.floor(i/2)-1)*80}))};
    for(const [spec,n] of [[model,5],[asymmetric,9],[drilled,1],[limits,25]]){
      const text=plateStep(k,spec);
      const shape=k.importStep(text),b=k.getBoundingBox(shape);
      assert.ok(k.isValid(shape));
      assert.equal(k.getSubShapes(shape,'solid').length,n);
      const detail=plateDetails(spec);
      assert.ok(Math.abs(detail.volume-k.getVolume(shape))<.005);
      assert.ok(Math.abs(b.xmin+spec.width/2)<.001&&Math.abs(b.zmax-spec.depth/2)<.001&&Math.abs(b.ymin)<.001);
      assert.equal(drillCSV(spec).trim().split('\n').length,detail.holes.length+1);
      const solids=k.getSubShapes(shape,'solid');
      for(const p of detail.holes.filter(h=>h.rise)){
        assert.ok(solids.some(s=>{
          const bb=k.getBoundingBox(s);
          return Math.abs((bb.xmin+bb.xmax)/2-p.x)<.001&&Math.abs((bb.zmin+bb.zmax)/2-p.z)<.001&&Math.abs(bb.ymax-spec.height-p.rise)<.001;
        }),'missing spacer at '+p.x+','+p.z);
      }
      k.releaseAll();
    }
  }finally{k[Symbol.dispose]();}
  console.log('PASS rounded and rectangular plates, asymmetric bores, cut volume, solid count, 24 spacers and coordinate mapping');
}

async function browserChecks({page:p,act,click,shot,modal}){
  const doPlate=k=>click('[data-plate-action="'+k+'"]');
  const input=k=>p.locator('[data-plate-param="'+k+'"]');
  const fill=(k,v)=>input(k).fill(String(v));
  const size=()=>p.locator('[data-ui=size]').textContent();
  const rows=n=>p.waitForFunction(n=>document.querySelectorAll('[data-row]').length===n,n,{timeout:40000});
  const save=async(action,ext)=>{
    const result=p.waitForEvent('download');await action();const f=await result;
    assert.ok(f.suggestedFilename().endsWith(ext));
    const dest='.state/mount'+ext;await f.saveAs(dest);return fs.readFileSync(dest,'utf8');
  };
  await act('new');await click('[data-kit=empty]');await act('plate');await input('width').waitFor();
  await shot('plate-plan');
  await fill('width',50);assert.ok(await p.locator('[data-plate-action=apply]').isDisabled());
  await doPlate('reset');await doPlate('new');await fill('x',-29);await fill('z',24.5);
  assert.match(await p.locator('.plate-notice').textContent(),/重叠/);
  await fill('x',5);await fill('z',6);
  const dxf=await save(()=>doPlate('dxf'),'.dxf');
  assert.equal((dxf.match(/\bCIRCLE\b/g)||[]).length,5);assert.equal((dxf.match(/\bARC\b/g)||[]).length,4);
  assert.match(await save(()=>doPlate('csv'),'.csv'),/5,2,5,6,3.2,0,0/);
  await doPlate('delete');
  const step=await save(()=>doPlate('step'),'.step');
  assert.ok(step.includes('ISO-10303-21;')&&step.includes('MANIFOLD_SOLID_BREP'));
  await doPlate('apply');await rows(1);assert.match(await size(),/120 × 16 × 80/);
  await shot('plate-cad',2800);
  await act('editPlate');await fill('height',5);await doPlate('apply');
  await p.locator('.plate-dialog').waitFor({state:'hidden',timeout:30000});
  assert.match(await size(),/120 × 17 × 80/);
  await act('undo');assert.match(await size(),/120 × 16 × 80/);
  await act('alignPi');await rows(2);await act('none');await shot('plate-pi',2700);
  const read=async()=>JSON.parse(await save(()=>p.keyboard.press('Control+s'),'.robot.json'));
  const data=await read(),[plate,pi]=data.parts;
  assert.equal(pi.parent,plate.id);
  assert.equal(plate.plate.width,120);
  assert.equal(pi.kind,'legacyPi');
  for(const [i,expected] of [10,17.6,0].entries())assert.ok(Math.abs(expected-pi.p[i])<.002);
  await p.locator('[data-pick]').first().click();await act('turn');await act('alignPi');await rows(2);
  const rotated=await read();
  assert.equal(rotated.parts[1].r[1],90);assert.ok(Math.abs(rotated.parts[1].p[2]+10)<.002);
  await act('new');await click('[data-kit=empty]');await p.locator('[data-ui=file]').setInputFiles('.state/mount.robot.json');await rows(2);
  await p.locator('[data-pick]').first().click();await act('editPlate');
  assert.equal(await input('pitchX').inputValue(),'58');
  for(const width of [1024,390]){
    await p.setViewportSize({width,height:800});
    const metrics=await p.locator('.plate-dialog').evaluate(el=>[el.clientWidth,el.scrollWidth,el.querySelector('.ws-modal-body').clientWidth,el.querySelector('.ws-modal-body').scrollWidth]);
    assert.ok(metrics[1]<=metrics[0]+1&&metrics[3]<=metrics[2]+1,metrics.toString());
  }
  await p.setViewportSize({width:1440,height:900});await modal('close');
  await act('new');await click('[data-kit=empty]');await p.locator('[data-ui=file]').setInputFiles('.state/mount.step');await rows(1);
  await act('split');assert.equal(await p.locator('.ws-solids label').count(),5);
  await click('[data-split=apply]');await rows(5);assert.match(await size(),/120 × 16 × 80/);
  console.log('PASS CAD worker, STEP/DXF/CSV, geometry edits and undo, board alignment, rotation, persistence, mobile and split solids');
}

mechanicalChecks().then(()=>browse(browserChecks)).catch(e=>{console.error(e);process.exitCode=1;});
