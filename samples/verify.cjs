const assert=require('node:assert/strict');
const path=require('node:path');
const host=require('../test/host.cjs'),browser=require('../test/browser.cjs');

async function check({page,click,act},folder){
  const el=k=>page.locator('[data-el="'+k+'"]');
  for(const [file,parts,count] of [
    ['01-mount',2,0],['02-rover',13,3],['03-omni',9,5],['04-arm',1,7],['05-quadruped',8,5],['06-drone',8,7]
  ]){
    await page.locator('[data-ui=file]').setInputFiles(path.join(folder,file+'.robot.json'));
    await page.locator('[data-ui=name]').filter({hasText:file}).waitFor({timeout:35000});
    assert.equal(await page.locator('[data-row]').count(),parts);
    if(!count){
      await click('[data-pick]');await act('editPlate');
      assert.equal(await page.inputValue('[data-plate-param=width]'),'120');
      await click('.ws-modal [data-cmd=close]');
      console.log('PASS',file,'editable stock');
      continue;
    }
    await act('run');
    if(file==='04-arm'||file==='05-quadruped'){
      await click('[data-pane="1"]');
      if(!await page.locator('[data-pose=panel]').evaluate(panel=>panel.open))await click('[data-pose=panel] summary');
      assert.equal(await page.locator('.pose-rail button').count(),count);
      await click('[data-pose=play]');
      await page.locator('[data-pose=tip]').filter({hasText:'回放完成'}).waitFor({timeout:50000});
      console.log('PASS',file,count,'keyframes');
    }else{
      await click('[data-pane="4"]');assert.equal(await page.locator('[data-step]').count(),count);
      await click('[data-seq=run]');
      const report=page.locator('[data-seq=hint]');
      try{await report.filter({hasText:'执行完成'}).waitFor({timeout:50000});}
      catch(e){console.error(file,await report.textContent());throw e;}
      const [x,y,angle]=await page.locator('.sim-read b').evaluateAll(bs=>bs.map(b=>+b.textContent));
      if(file==='02-rover')assert.ok(x>.2&&x<.8&&Math.abs(y)<.02);
      if(file==='03-omni')assert.ok(Math.abs(x-.4)<.01&&Math.abs(y)<.01&&Math.abs(angle-90)<.4);
      if(file==='06-drone'){
        assert.ok(Math.hypot(x,y)<.02);
        assert.match(await el('alt').textContent(),/高度 0\.00/);
      }
      console.log('PASS',file,'final pose',x,y,angle);
    }
    await el('return').click();
  }
}
module.exports=check;
if(require.main===module){
  if(process.argv.length!==3)throw Error('Pass the generated samples directory');
  const folder=path.resolve(process.argv[2]);
  host('preview',async env=>{
    process.env.PILAB_PORT=env.PILAB_PORT;
    delete process.env.PILAB_BRIDGE;
    await browser(args=>check(args,folder));
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
