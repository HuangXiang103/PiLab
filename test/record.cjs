const fs=require('node:fs'),assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 const ui=id=>page.locator('[data-el='+id+']');
 await act('run');await click('[data-pane="4"]');
 await ui('record').click();await click('[data-seq=run]');
 await page.locator('[data-seq=hint]').filter({hasText:'执行完成'}).waitFor({timeout:30000});
 await page.waitForTimeout(330);await ui('record').click();await shot('trace');
 const download=page.waitForEvent('download');await ui('saveTrace').click();await (await download).saveAs('.state/trace.csv');
 const [header,...r]=fs.readFileSync('.state/trace.csv','utf8').trim().split('\r\n');
 const keys=header.split(','),rows=r.map(line=>line.split(','));
 assert.ok(rows.length>8);
 assert.equal(keys.length,60);assert.ok(rows.every(row=>row.length===keys.length));
 const last=rows.at(-1),distance=+last[keys.indexOf('travel_m')],yaw=+last[keys.indexOf('yaw_rad')];
 console.log('trace data',rows.length,keys.length,'pose',last.slice(3,7),'travel',distance);
 assert.ok(Math.abs(distance-.70)<.015&&Math.abs(Math.PI/2-yaw)<.01);
 assert.equal(last[keys.indexOf('sonar_m')],'');assert.ok(+last[keys.indexOf('scan_0deg_m')]>0);
 await ui('review').click();const review=k=>page.locator('[data-review='+k+']');
 await review('channel').selectOption({label:'正前方激光'});
 assert.match(await review('reading').textContent(),/ m$/);
 await review('seek').fill('0');await review('play').click();await page.waitForTimeout(1250);
 await review('play').click();assert.ok(+await review('seek').inputValue()>0);
 await review('channel').selectOption({label:'前进速度'});
 await review('seek').fill(String(rows.length-1));
 await shot('trace-review');await review('close').click();
 await ui('closeTrace').click();
 for(const [width,height] of [[1280,720],[1024,768],[820,740],[390,840]]){
  await page.setViewportSize({width,height});
  await ui('toggleShell').click();await page.waitForTimeout(500);await shot('field-'+width);
  const state=await page.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('.ws-sim').scrollWidth,document.querySelector('.sim-bar').scrollWidth]);
  console.log(width,state);assert.ok(state.every(i=>i<=width));
  await ui('hideShell').click();
 }
 console.log('PASS trace CSV and responsive dock');
},{connect:process.env.PILAB==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
