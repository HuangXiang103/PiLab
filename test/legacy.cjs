const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 const text=(selector,value)=>page.locator(selector).filter({hasText:value}).waitFor({timeout:30000});
 await click('#hardware');await text('#mode','pilab_alarm.ko');
 const raw=await page.locator('#slider').inputValue();
 const lit=(await page.locator('#level').textContent()).includes('HIGH');
 const level=async(v,s)=>{await click('[data-value="'+v+'"]');await text('#level',s);};
 try{
   await level(1800,'LOW');await level(3000,'HIGH');await level(2400,'HIGH');
   await shot('driver-new');await level(1800,'LOW');
   await page.locator('#backend').selectOption('sensor');await text('#mode','sensor.c');
   await level(1800,'LOW');await level(3000,'HIGH');
   await page.locator('#backend').selectOption('module');await text('#mode','pilab_alarm.ko');
 }finally{
   await level(lit?3000:1800,lit?'HIGH':'LOW');
   await page.locator('#slider').fill(raw);await page.waitForTimeout(700);
 }
 console.log('PASS hardware kernel and C application');
 await click('#terminal');await text('#ptyState','已连接');
 await click('#dev [data-cmd*="gpiodetect"]');await page.keyboard.press('Enter');
 await page.waitForTimeout(1200);await shot('terminal-new');
 await click('#linux');await text('#remoteStatus','已连接');await page.waitForTimeout(1250);
 assert.ok(await page.locator('#vnc canvas').count()>0);
 console.log('PASS SSH and Linux GUI',await page.locator('#remoteStatus').textContent());
 await click('#esp');await text('.m-state','已停止');assert.equal(await page.locator('[data-board]').count(),17);
 await click('[data-board="c3mini"]');await click('[data-m=run]');await text('.m-state','运行中');
 await click('[data-raw="3000"]');await text('.m-raw','3000');await shot('mcu-new');
 await click('[data-m=stop]');await text('.m-state','已停止');
 console.log('PASS ESP32 C3 UART');
 await click('#models');await page.locator('[data-a="workshop"]').waitFor();
 await shot('legacy-new');await click('#sim');await act('run');
 await page.locator('[data-el=demo]').waitFor();
 console.log('PASS switching between all tabs');
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
