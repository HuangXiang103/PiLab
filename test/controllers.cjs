const test=require('./browser.cjs'),assert=require('node:assert/strict');
test(async({page,shot,click})=>{
 const wait=state=>page.waitForSelector('.m-state[data-s="'+state+'"]',{timeout:40000});
 await click('#esp');await wait('stopped');await page.waitForSelector('.m-canvas');
 const buttons=await page.locator('[data-board]').evaluateAll(els=>els.map(el=>el.dataset.board));
 assert.equal(buttons.length,17);
 const expect=async text=>page.waitForFunction(value=>document.querySelector('.m-result').textContent.includes(value),text);
 await click('[data-attach=sg90]');
 for(const id of buttons){
  await click('[data-board="'+id+'"]');
  if(id==='stm32f405'){await click('[data-m=build]');await wait('built');}
  await click('[data-m=run]');await wait('running');
  await expect('PWM');
  await page.locator('.m-dial input[type=number]').fill('90');
  await page.locator('.m-dial input[type=number]').press('Enter');
  await expect('2500');
  if(id==='stm32f405'){
    await shot('stm32-servo');
    await click('[data-io=pick]');await page.fill('.lib-head input','fan40');await click('[data-do=add]');
    await page.fill('.m-dial input[type=number]','75');await page.press('.m-dial input[type=number]','Enter');
    await expect('75 %');
    await click('[data-io=off]');await click('[data-attach=bme280]');
    await expect('ADC');await shot('stm32-sensor');
    await click('[data-io=pick]');await page.fill('.lib-head input','push12');await click('[data-do=add]');
    await page.fill('.m-dial input[type=number]','1');await page.press('.m-dial input[type=number]','Enter');
    await expect('GPIO  1');
    await click('[data-io=off]');await click('[data-attach=sg90]');
  }
  await click('[data-m=up]');await page.waitForFunction(()=>document.querySelector('.m-motors output').textContent==='60');
  await click('[data-m=stop]');await wait('stopped');console.log(id,'passed');
 }
 await click('[data-m=select]');assert.equal(await page.locator('[data-item]').count(),17);await click('[data-item=s3wroom]');await click('[data-do=add]');
 await click('[data-io=off]');await click('[data-m=run]');await wait('running');
 await click('[data-raw="3000"]');await page.waitForFunction(()=>document.querySelector('.m-raw').textContent==='3000');await shot('esp32-new');
 await click('[data-m=stop]');await wait('stopped');
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
