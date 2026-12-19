const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 const ids=await page.evaluate(async()=>(await import('/studio/kits.js')).kitInfo.map(r=>r[0]));
 for(const id of ids){
  await act('new');await click('[data-kit="'+id+'"]');
  await page.waitForTimeout(410);
  if(['dog','arm','air','fork','hex'].includes(id))await shot('ws-'+id,190);
  await act('run');
  const find=k=>page.locator('[data-el="'+k+'"]');
  await find('demo').waitFor({timeout:6000});
  await page.waitForTimeout(450);
  const name=await find('title').innerText();
  await find('demo').click();
  await page.waitForTimeout(720);console.log(id,name,await find('motion').textContent(),await find('mode').textContent());
  assert.equal(await find('mode').innerText(),'演示中');
  if(['rover','mini','omni','dog','air','fork','arm','xyz','mobile','ptz'].includes(id))await shot('sim-'+id,250);
  await find('reset').click();
  await click('[data-pane="2"]');
  assert.ok((await find('experiments').textContent()).length>20);
  await find('return').click();
 }
 console.log('PASS all templates, initialisation, demonstration, reset and exercises');
},{connect:process.env.PILAB==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
