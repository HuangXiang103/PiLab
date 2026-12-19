const fs=require('node:fs'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 const el=k=>page.locator('[data-el="'+k+'"]');
 await act('run');await el('connect').click();
 await el('status').filter({hasText:'已连接'}).waitFor({timeout:110000});
 console.log('connected');
 const p=spawn('ssh.exe',['-F','.state/ssh.config','pilab','pilab-ros python3 -u -'],{windowsHide:true,stdio:['pipe','inherit','inherit']});
 p.stdin.end(fs.readFileSync('test/camera-check.py'));
 const rc=await new Promise(resolve=>p.on('close',resolve));
 assert.equal(rc,0);
 await el('stream').waitFor({state:'hidden',timeout:30000});
 await el('reset').click();await click('[data-view="3"]');
 let output='';
 page.on('websocket',ws=>{
   if(new URL(ws.url()).pathname.startsWith('/shell/'))ws.on('framereceived',({payload})=>output+=payload.toString());
 });
 await el('toggleShell').click();await page.locator('[data-term=ptyState]').filter({hasText:'已连接'}).waitFor({timeout:30000});
 await click('.sim-console [data-cmd*="vision.py"]');await page.keyboard.press('Enter');
 const end=Date.now()+78000;
 while(!/red center=.*bearing=|Traceback/.test(output)&&Date.now()<end)await page.waitForTimeout(250);
 console.log(output.slice(-320));assert.match(output,/red center=.*bearing=/);
 await shot('linux-vision',1300);await page.keyboard.press('Control+c');
 await el('connect').click();await el('return').click();
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
