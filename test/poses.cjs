const assert=require('node:assert/strict');
const fs=require('node:fs');
require('./browser.cjs')(async({page:p,act,click,shot})=>{
  const valid=await p.evaluate(async()=>{
    const {kit}=await import('/studio/kits.js');
    const {compileRobot}=await import('/studio/rig.js');
    const {decode,encode}=await import('/studio/projects.js');
    const {Vector3}=await import('three');
    const {recording,restoreFrames,copyPoses}=await import('/studio/poses.js');
    const rig=compileRobot(kit('arm')),a=rig.art[0];
    const points=[[0,120,300,.5],[-185,164,246,.79],[210,57,230,.42],[0,45,328,.25]];
    const errors=points.map(([x,y,z,g])=>{
      const q=a.solver.target(x,y,z,g);
      rig.set(q);rig.group.updateMatrixWorld(true);
      const [left,right]=a.jaws.map(j=>a.model.worldToLocal(j.localToWorld(new Vector3(0,30,0))));
      return left.lerp(right,.5).distanceTo(new Vector3(x,y,z));
    });
    if(a.solver.target(80,120,990,.3)||a.solver.target(200,5,200,.6))throw Error('invalid reach');
    const doc=kit('dog'),dog=compileRobot(doc);
    doc.poses=recording(dog.joints,[{q:dog.values(),time:1}]);
    const saved=await encode(doc,true),again=await decode(saved);
    const swapped=restoreFrames(again.poses,dog.joints.slice().reverse())[0].q;
    if(swapped.join()!==dog.values().reverse().join())throw Error('unstable joint IDs');
    const old=copyPoses(doc.poses,true);
    old.names[2]='missing';
    let invalid=0;
    try{restoreFrames(old,dog.joints,true);}catch{invalid++;}
    saved.poses.frames[0].q[0]=null;
    try{await decode(saved);}catch{invalid++;}
    saved.poses.frames[0].q[0]=99;
    try{restoreFrames(saved.poses,dog.joints);}catch{invalid++;}
    return {errors,invalid};
  });
  assert.ok(valid.errors.every(n=>n<1e-6));assert.equal(valid.invalid,3);
  const q=k=>p.locator('[data-pose="'+k+'"]'),target=k=>q(k).click();
  const run=async name=>{await act('new');await click('[data-kit="'+name+'"]');await act('run');};
  const set=async(k,v)=>{await q(k).fill(String(v));await q(k).blur();};
  const enter=async values=>{
    for(const [i,v] of values.entries())await set('axis'+i,v);
    await target('apply');
  };
  const frames=p.locator('.pose-rail button');
  await run('arm');await click('.pose-ik summary');await click('[data-pose=panel] summary');
  await target('capture');await set('time',.5);
  await enter([42,53,900,20]);assert.match(await q('ikTip').innerText(),/不可达/);
  await enter([190,134,215,25]);await target('capture');await set('time',.7);
  await enter([190,52,215,25]);await target('capture');
  await target('earlier');assert.equal(await frames.nth(1).getAttribute('aria-pressed'),'true');
  await target('later');await frames.nth(0).click();await target('play');
  await q('tip').filter({hasText:'回放完成'}).waitFor({timeout:18000});
  await target('read');assert.equal(await q('axis1').inputValue(),'52');
  await shot('teach-arm');
  const saved=p.waitForEvent('download');await target('download');
  await (await saved).saveAs('.state/arm.poses.json');
  const clip=JSON.parse(fs.readFileSync('.state/arm.poses.json'));
  assert.deepEqual(clip.frames.map(f=>f.time),[.5,.7,.7]);assert.equal(clip.names.length,7);
  assert.ok(!clip.keys);assert.equal(clip.format,'pilab-poses-v1');
  await target('remove');assert.equal(await frames.count(),2);
  p.once('dialog',dlg=>dlg.accept());
  await q('file').setInputFiles('.state/arm.poses.json');
  await frames.nth(2).waitFor();
  await click('[data-el=return]');
  await p.locator('[data-ui=saved]').filter({hasText:'已保存'}).waitFor();
  await p.reload();await p.locator('.ws-node').first().waitFor();
  await act('run');await q('panel').waitFor();assert.equal(await frames.count(),3);
  await target('play');await target('stop');assert.match(await q('tip').innerText(),/停止/);
  await click('[data-el=return]');await run('dog');
  await click('[data-pane="1"]');await click('[data-pose=panel] summary');
  await target('capture');
  const move=async value=>p.locator('[data-el=sliders] input').first().evaluate((el,n)=>{
    el.value=String(n);el.dispatchEvent(new Event('input'));
  },value);
  await move(-14);await target('capture');await move(-18);await target('replace');
  await frames.first().click();await target('play');
  await q('tip').filter({hasText:'回放完成'}).waitFor({timeout:18000});
  const outputs=p.locator('[data-el=sliders] output');
  assert.equal(await outputs.count(),12);
  await p.waitForFunction(()=>document.querySelector('[data-el=sliders] output').textContent==='-18.0°');
  await shot('teach-dog');
  await click('[data-lang=en]');
  await q('tip').filter({hasText:'Playback complete'}).waitFor();
  for(const width of [1280,1024,820,390]){
    await p.setViewportSize({width,height:900});
    await p.waitForTimeout(140);
    const state=await p.locator('.sim-teaching').evaluate(host=>({
      header:host.innerText,
      overflow:[host,...host.querySelectorAll('.pose-buttons,.pose-body,.pose-edit')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className)
    }));
    assert.doesNotMatch(state.header,/[\u3400-\u9fff]/);
    assert.deepEqual(state.overflow,[]);
  }
  console.log('PASS arm pad centres, reach constraints, file validation, 7/12 joint playback, ordering, portable import, save and localization');
},{w:1440,h:996}).catch(e=>{console.error(e);process.exitCode=1;});
