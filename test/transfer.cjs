const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,click,act,shot})=>{
  await click('#models');
  const assembly=op=>click('[data-a="'+op+'"]');
  await assembly('clear');
  for(const kind of ['bluepill','bme280','oled96']){
    await assembly('inventory');
    await page.fill('.lib-head input',kind);
    await click('[data-item="'+kind+'"]');
    await click('[data-do=add]');
    await page.locator('.a-status').filter({hasText:'已添加'}).waitFor();
  }
  await assembly('workshop');
  await page.waitForFunction(()=>document.querySelectorAll('[data-row]').length===3);
  await click('[data-pick]:has-text("F103")');
  await act('openChip');
  assert.equal(await page.getAttribute('[data-board=bluepill]','aria-pressed'),'true');
  await click('#sim');await click('[data-pick]:has-text("BME280")');
  await shot('part-actions');
  await act('openLinux');
  assert.match(await page.innerText('.io-intro h2'),/温|BME280/);
  await page.keyboard.press('Escape');
  await act('openSignal');
  assert.match(await page.innerText('.m-module b'),/BME280/);
  await click('#sim');await act('openBench');
  await page.locator('.rx-summary b').filter({hasText:'BME280'}).waitFor();
  await click('#sim');await click('[data-lang=en]');
  await click('[data-pick]:has-text("OLED")');
  for(const el of await page.locator('.ws-part-labs button').all()){
    assert.doesNotMatch(await el.innerText()+await el.getAttribute('title'),/[\u3400-\u9fff]/);
  }
  await act('openLinux');assert.match(await page.innerText('.io-intro h2'),/OLED/);
  console.log('PASS assembly, studio, MCU selection, signal attachment, virtual wiring and Linux shortcuts');
}).catch(e=>{console.error(e);process.exitCode=1;});
