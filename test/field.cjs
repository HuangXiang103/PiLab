const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
  const el=name=>page.locator('[data-el='+name+']');
  const view=i=>click('[data-view="'+i+'"]');
  const step=async key=>{await page.keyboard.down(key);await page.waitForTimeout(1350);await page.keyboard.up(key);await page.waitForTimeout(340);};
  await act('run');await el('demo').waitFor();await shot('field',900);
  await el('cv').click();await shot('field-vision',1100);
  console.log('CV',await el('detection').textContent());
  await view(0);
  await step('w');const x=Number(await el('r0').textContent());
  console.log('travel',x);assert.ok(x>0);
  await el('reset').click();await el('layout').click();await click('[data-prop-kind=crate]');
  const pos=await el('stage').boundingBox();
  await page.mouse.click(pos.x+pos.width*.5,pos.y+pos.height*.407);
  await shot('field-placed',600);
  console.log('placed',await el('fieldTip').textContent());
  await el('finish').click();await page.waitForTimeout(950);
  console.log('near',await el('near').textContent());
  await page.keyboard.down('w');await el('mode').filter({hasText:'接触制动'}).waitFor({timeout:17000});
  await page.keyboard.up('w');console.log('collision',await el('r0').textContent());
  await el('reset').click();
  for(let i=1;i<8;i++){
    await el('sites').selectOption(String(i));await page.waitForTimeout(450);
    console.log('scene',i,await el('badge').textContent());
    await shot('site-'+i,140);
  }
  await el('return').click();
  await click('[data-pick]:has-text("双目相机")');await act('remove');
  await click('[data-pick]:has-text("激光雷达")');await act('remove');await act('run');
  await el('demo').waitFor();
  assert.ok(await el('scanner').isHidden());assert.ok(await el('cv').isHidden());
  await el('return').click();
},{connect:process.env.PILAB==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
