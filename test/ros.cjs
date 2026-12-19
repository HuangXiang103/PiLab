const fs=require('node:fs'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 const el=k=>page.locator('[data-el="'+k+'"]');
 await click('[data-pick]:has-text("激光雷达")');
 const x=page.locator('[data-field=p][data-axis="0"]');
 await x.fill('12');await x.blur();
 await click('[data-piece=sonar]');await click('[data-piece=servo]');
 await act('run');await el('cv').click();await el('connect').click();
 await el('status').filter({hasText:'已连接'}).waitFor({timeout:120000});
 console.log('ROS connection ready');
 const p=spawn('ssh.exe',['-F','.state/ssh.config','pilab','pilab-ros python3 -u -'],{windowsHide:true,stdio:['pipe','inherit','inherit']});
 p.stdin.end(fs.readFileSync('test/ros-check.py'));
 const rc=await new Promise(resolve=>p.on('close',resolve));
 await shot('real-ros');assert.equal(rc,0);
 await click('[data-pane="1"]');await shot('real-servo');
 await el('return').click();
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
