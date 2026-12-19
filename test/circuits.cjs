const test=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
test(async({page,shot,click})=>{
 await click('#hardware');
 await page.waitForSelector('[data-rx=lessons]');
 const rx=k=>click('[data-rx="'+k+'"]');
 const choose=async id=>{await rx('lessons');await click('[data-lesson="'+id+'"]');};
 await shot('electronic');
 const result=await page.evaluate(async()=>{
    const {createBench}=await import('/bench.js');
    const {lessons}=await import('/library/wiring.js');
    const {devices}=await import('/library/definitions.js');
    const temp=document.createElement('div');document.body.appendChild(temp);
    let state;const b=createBench(temp,x=>state=x);
    const original=b.snapshot(),pass=[],bad=[];
    try{
      for(const [key] of lessons){
        b.example(key);
        const d=state.diagnostics;
        if(!['divider','light'].includes(key)&&!d.valid)throw Error(key+' '+d.hint);
        if(key==='divider'){
          const a=d.dc({});if(Math.abs(a.get(d.cards[0].pins[1].net)-2.26875)>1e-6)throw Error('Divider');
        }
        if(key==='hc08'){b.removeWire(1);if(state.diagnostics.cards[0].ready)throw Error('Missing connection not detected');b.undo();}
        b.load(b.snapshot());
      }
      for(const d of Object.values(devices).filter(d=>d.pins.length)){
        try{b.clear();b.place(d.kind);b.load(b.snapshot());pass.push(d.kind);}
        catch(e){bad.push(d.kind+' '+e.message);}
      }
      b.clear();b.wire('P1','P6');
      if(!state.diagnostics.short)throw Error('Short check');
      let blocked=false;try{b.wire('P1','A3');}catch{blocked=true;}
      if(!blocked)throw Error('Double occupied');
    }finally{b.load(original);b.dispose();temp.remove();}
    return {pass:pass.length,bad,lessons:lessons.length};
 });
 console.log(result);assert.equal(result.pass,304);assert.equal(result.bad.length,0);
 await rx('lessons');await shot('circuit-templates');await click('[data-lesson=bme280]');
 await page.waitForSelector('#circuitPane .rx-tag.pass');await shot('circuit-environment');
 await rx('focus');await shot('circuit-focus');
 const [dl]=await Promise.all([page.waitForEvent('download'),rx('save')]);
 await dl.saveAs('.state/circuit.json');
 await choose('divider');
 assert.ok((await page.locator('#circuitPane table').innerText()).includes('2.269'));
 await choose('light');
 assert.ok(await page.locator('.rx-sample input').isVisible());
 const voltage=()=>page.textContent('[data-volts="1"]');
 const before=await voltage();
 await page.locator('.rx-sample input').press('End');
 const after=await voltage();assert.notEqual(before,after);
 await click('#clear');await click('#undo');
 assert.equal(await voltage(),after);
 await click('#redo');assert.equal(await page.locator('.rx-summary').count(),0);
 await page.keyboard.press('Control+z');assert.equal(await voltage(),after);
 await choose('hc86');await click('[data-bit=a]');
 assert.equal(await page.textContent('#logicValue'),'Y = 1');
 await click('[data-bit=b]');assert.equal(await page.textContent('#logicValue'),'Y = 0');
 await click('#clear');await click('#undo');assert.equal(await page.isChecked('[data-bit=b]'),true);
 await choose('at24');await rx('write');assert.match(await page.textContent('#rxMemory'),/2A/);
 await choose('oled96');await page.fill('.rx-screen-text','Linux Lab');assert.equal(await page.textContent('.rx-screen'),'Linux Lab');
 await click('#clear');await click('#undo');assert.equal(await page.textContent('.rx-screen'),'Linux Lab');
 await page.setInputFiles('#circuitNav input[type=file]','.state/circuit.json');
 await page.waitForFunction(()=>document.querySelector('.rx-summary b')?.textContent?.includes('BME280'));
 await page.reload();await click('#hardware');await page.waitForSelector('.rx-summary b');
 assert.match(await page.textContent('.rx-summary b'),/BME280/);
 await click('#clear');await click('#benchLibrary');await page.fill('.lib-head input','mpu6050');await click('[data-do=add]');
 await page.waitForSelector('#circuitPane .rx-tag.fail');await rx('auto');await page.waitForSelector('#circuitPane .rx-tag.pass');
 await rx('connect');await page.waitForSelector('.m-module b');assert.match(await page.textContent('.m-module b'),/MPU6050/);
 console.log('Circuit browser controls passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
