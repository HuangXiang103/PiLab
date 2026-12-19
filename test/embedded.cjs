const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 await act('inventory');await page.fill('.lib-head input','bluepill');
 await click('[data-item=bluepill]');await click('[data-do=add]');
 assert.match(await page.inputValue('.ws-namefield input'),/F103/);
 const el=n=>page.locator('[data-el='+n+']'),btn=k=>page.locator('[data-uart="'+k+'"]');
 await act('run');await el('layout').click();await click('[data-prop-kind="crate"]');
 const r=await el('stage').boundingBox();await page.mouse.click(r.x+r.width/2,r.y+r.height*.414);
 assert.match(await el('fieldTip').textContent(),/已放置 1 /);
 console.log('placement',await el('fieldTip').textContent());
 await el('finish').click();await click('[data-pane="3"]');
 for(const profile of ['s3wroom','bluepill']){
 await page.selectOption('select[aria-label="安装的单片机"]',profile);
 assert.equal(await btn('port').textContent(),profile==='s3wroom'?'UART0':'USART1');
 await btn('switch').click();
 await btn('status').filter({hasText:'已启动'}).waitFor({timeout:65000});
 await page.keyboard.down('w');
 for(let i=0;i<6;i++){
  await page.waitForTimeout(900);console.log(await btn('out').textContent(),await btn('in').textContent(),await el('r0').textContent(),await el('near').textContent());
  if(i===3)await shot('uart-debug',100);
 }
 await btn('in').filter({hasText:/GUARD \d+ 0 0 0/}).waitFor({timeout:19000});
 const final=+await el('r0').textContent();
 console.log(profile,'stop',await btn('in').textContent(),final);
 await shot('embedded-'+profile,430);
 assert.ok(final>.15&&final<.56);
 assert.equal(+await el('r0').textContent(),final);
 await page.keyboard.up('w');await page.keyboard.down('s');await page.waitForTimeout(1300);
 await page.keyboard.up('s');await page.waitForTimeout(260);
 assert.ok(+await el('r0').textContent()<final-.05);
 await btn('switch').click();await el('reset').click();
 console.log('PASS automatic braking and reverse via',profile);
 }
 await el('return').click();
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
