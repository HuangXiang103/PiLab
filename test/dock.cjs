const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
  const el=k=>page.locator('[data-el="'+k+'"]');
  let output='';
  page.on('websocket',ws=>{
    if(!new URL(ws.url()).pathname.startsWith('/shell/'))return;
    ws.on('framereceived',({payload})=>output+=payload.toString());
  });
  const waitFor=async(re,timeout=90000)=>{
    const end=Date.now()+timeout;
    while(!re.test(output)&&Date.now()<end)await page.waitForTimeout(250);
    if(!re.test(output))throw Error('Missing '+String(re)+' in '+JSON.stringify(output.slice(-480)));
  };
  await act('run');await el('layout').click();await click('[data-prop-kind=crate]');
  const pos=await el('stage').boundingBox();
  await page.mouse.click(pos.x+pos.width*.5,pos.y+pos.height*.407);
  assert.match(await el('fieldTip').textContent(),/已放置 1 /);
  await el('finish').click();
  await el('connect').click();await el('toggleShell').click();
  await page.locator('[data-term=ptyState]').filter({hasText:'已连接'}).waitFor({timeout:40000});
  await page.locator('.sim-console textarea').focus();
  await page.keyboard.type('uname -m && pwd',{delay:32});await page.keyboard.press('Enter');
  await waitFor(/aarch64/,18000);
  await el('status').filter({hasText:'已连接'}).waitFor({timeout:120000});
  assert.equal(+await el('r0').textContent(),0,'shell keypresses must not drive the model');
  await click('.sim-console [data-cmd*="approach.py"]');await page.keyboard.press('Enter');
  await waitFor(/STOP laser=/);
  await page.waitForTimeout(420);
  const distance=+await el('r0').textContent(),measured=parseFloat(await el('near').textContent());
  console.log('ARM64',output.match(/STOP laser=.*?m, travel=.*?m/)[0],distance,measured);
  assert.ok(distance>.31&&distance<.56&&Math.abs(measured-.6)<.04);
  await shot('dock');
  await el('hideShell').click();await el('toggleShell').click();
  await click('.sim-console [data-cmd*="observe.py"]');await page.keyboard.press('Enter');
  await waitFor(/36 rays/);await shot('observe');await page.keyboard.press('Control+c');
  await el('connect').click();await el('return').click();
  console.log('PASS ARM64 console, controlled motion, sensor feedback and Ctrl+C');
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
