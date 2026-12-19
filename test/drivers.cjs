const test=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
test(async({page,shot,click})=>{
 const driver=id=>click('[data-driver="'+id+'"]');
 const mode=id=>click('.io-list [data-mode="'+id+'"]');
 const status=async name=>{
  await page.waitForFunction(n=>[n,'error'].includes(document.querySelector('.io-state')?.dataset.status),name,{timeout:105000});
  const actual=await page.locator('.io-state').getAttribute('data-status');
  assert.equal(actual,name,(await page.innerText('.io-log')).slice(-560));
 };
 await click('#terminal');await click('#driverLab');
 await driver('run');await status('live');
 await page.waitForFunction(()=>document.querySelector('[data-ch="0"]').textContent.includes('2048'));
 await page.locator('#io-raw').evaluate(el=>{el.value=3151;el.dispatchEvent(new Event('input'));});
 await page.waitForFunction(()=>document.querySelector('[data-ch="0"]').textContent.includes('3151'));
 assert.equal(await page.textContent('[data-ch="4"]'),'1054.53 hPa');
 assert.equal(await page.textContent('[data-ch="5"]'),'27.87 °C');
 const [dl]=await Promise.all([page.waitForEvent('download'),driver('csv')]);
 await dl.saveAs('.state/io.csv');
 assert.ok(fs.readFileSync('.state/io.csv','utf8').includes('3151,8824,0,16384,105453,2787'));
 await click('.io-knob input[type=checkbox]');await shot('linux-iio',4200);
 await driver('stop');await status('ok');await mode('all');await driver('run');await status('ok');
 const output=await page.innerText('.io-log');
 assert.ok(output.includes('SocketCAN')&&output.includes('at24')&&output.includes('cleanup'));
 await shot('linux-bus');await driver('close');
 await click('#hardware');await click('[data-rx=lessons]');await click('[data-lesson=at24]');
 await click('[data-rx=linux]');await page.waitForSelector('.io-list [data-mode=eeprom][aria-pressed=true]');
 await driver('run');await status('ok');await driver('close');
 console.log('Linux IIO stream, CSV, kernel self-test and EEPROM passed');
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
