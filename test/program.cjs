const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser.cjs')(async({page,act,click,shot})=>{
  const el=k=>page.locator('[data-el="'+k+'"]'),seq=k=>page.locator('[data-seq="'+k+'"]');
  const open=async()=>{await act('run');await click('[data-pane="4"]');};
  const end=()=>seq('hint').filter({hasText:'执行完成'}).waitFor({timeout:35000});
  const pose=()=>page.locator('.sim-read b').evaluateAll(bs=>bs.map(b=>+b.textContent));
  const rows=page.locator('[data-step]');
  await open();await shot('sequence');
  await seq('add').click();
  await rows.nth(3).locator('select').selectOption('wait');
  const set=async(i,v)=>{const input=rows.nth(i).locator('input');await input.fill(String(v));await input.blur();};
  await set(3,.25);await seq('run').click();await page.waitForTimeout(350);
  await seq('run').click();await page.waitForTimeout(220);
  const still=await pose();assert.ok(still[0]>0);await page.waitForTimeout(400);assert.deepEqual(await pose(),still);
  await seq('run').click();await shot('sequence-live',1250);await end();
  const [x,y,a]=await pose();
  console.log('local differential program',x,y,a);
  assert.ok(Math.abs(x-.4)<.006&&Math.abs(y-.3)<.006&&Math.abs(a-90)<.3);
  await el('return').click();await page.locator('[data-ui=saved]').filter({hasText:'已保存'}).waitFor();
  await page.reload();await page.locator('.ws-node').first().waitFor();
  const out=page.waitForEvent('download');await page.keyboard.press('Control+s');
  await (await out).saveAs('.state/program.robot.json');
  const data=JSON.parse(fs.readFileSync('.state/program.robot.json'));
  assert.deepEqual(data.program.map(s=>s.value),[400,90,300,.25]);
  await open();assert.equal(await rows.count(),4);
  await el('return').click();
  for(const name of ['arm','ack','air','xyz','omni']){
    await act('new');await click('[data-kit='+name+']');await open();await seq('run').click();await end();
    const [x,y,a]=await pose();console.log(name,x,y,a);
    if(name==='ack')assert.ok(x>.42&&y>.33&&Math.abs(a-90)<.4);
    if(name==='omni')assert.ok(Math.abs(x-.6)<.01&&Math.abs(y-.3)<.01);
    if(name==='air')assert.ok((await el('alt').textContent()).includes('高度 0.00'));
    await el('return').click();
  }
  console.log('PASS edit, run, pause, autosave, reload, JSON, multiple chassis, arm and gantry');
},{connect:process.env.PILAB==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
