const assert=require('node:assert/strict'),test=require('./browser.cjs');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {randomUUID}=require('node:crypto');
const {WebSocketServer}=require('ws');

// Exercise templates in a temporary HOME on the same Pi. Only the final
// read-only browser checks open the user's normal projects directory.
async function temporary(page,run){
  const {sshOptions}=await import('../runtime.mjs');
  const {attach}=await import('../workspace.mjs');
  const path='/'+randomUUID(),origin=new URL(page.url()).origin;
  const server=new WebSocketServer({port:0,host:'127.0.0.1',path,
    verifyClient:info=>info.origin===origin});
  const processes=[];
  server.on('connection',ws=>attach(ws,cmd=>{
    const shell=`set -e
home=$(mktemp -d /tmp/pilab-tests.XXXXXXXX)
case "$home" in /tmp/pilab-tests.????????) ;; *) exit 1 ;; esac
trap 'rm -rf -- "$home"' EXIT
export HOME="$home"
mkdir "$home/projects" "$home/work"
${cmd}`;
    const child=spawn('ssh.exe',[...sshOptions,'-T','pi@127.0.0.1',shell],{windowsHide:true});
    processes.push(once(child,'close'));return child;
  }));
  try{
    await once(server,'listening');
    await page.evaluate(async url=>(await import('/library/workspace.js')).openProjects({url}),
      'ws://127.0.0.1:'+server.address().port+path);
    await run();
  }finally{
    for(const ws of server.clients)ws.close();
    await new Promise(done=>server.close(done));
    await Promise.all(processes);
  }
}

test(async({page:p,click,shot})=>{
  const proj=k=>click('[data-project="'+k+'"]');
  const status=(value,timeout=60000)=>p.locator('.lx-foot b').filter({hasText:value}).waitFor({timeout});
  const title=(value)=>p.locator('.lx-bar code').filter({hasText:value}).waitFor({timeout:40000});
  await click('#terminal');await click('#projectLab');await status('已连接');
  await proj('alarm');await title('pilab_alarm.c');await shot('linux-editor');
  await click('[data-path="projects/pilab_alarm/pilab-alarm-overlay.dts"]');await title('overlay.dts');
  await proj('projects');await click('[data-path="projects/ros"]');await click('[data-path="projects/ros/curve.py"]');await title('curve.py');
  await proj('work');await click('[data-path="work/sensor.c"]');await title('sensor.c');
  await proj('close');await p.waitForSelector('.linux-projects',{state:'detached'});
  await temporary(p,async()=>{
    await status('已连接');
    const edit=p.locator('.linux-projects .cm-content');
    for(const [kind,name,file,check] of [
      ['c','lab_adc','main.c','PASS input range'],
      ['module','lab_probe','lab_probe.c','PASS kernel module'],
      ['cpp','lab_drive','drive.cpp','PASS differential drive'],
      ['can','lab_can','can.c','PASS SocketCAN loopback'],
      ['rtu','lab_rtu','meter.py','PASS Modbus RTU'],
      ['iio','lab_iio','read_iio.c','PASS IIO conversion'],
      ['py','lab_alarm','main.py','OK'],
      ['ros','lab_twist','node.py','PASS ROS 2 imports']
    ]){
      await proj('newProject');
      await click('.lx-templates label:has(input[value="'+kind+'"])');
      if(kind==='module')await shot('linux-templates');
      await p.fill('.lx-new-name input',name);
      await click('.lx-form-buttons [type=submit]');
      await title(name+'/'+file);
      if(kind==='c'){
        await edit.focus();await p.keyboard.press('Control+Home');
        await p.keyboard.insertText('/* PiLab test */\n');
        await p.keyboard.press('Control+s');await status('已保存');
        await proj('restore');await status('已载入备份');
        await proj('save');await status('已保存');
        assert.equal(await p.locator('.lx-history option').count(),2);
      }
      await p.selectOption('.lx-make','test');await proj('build');
      try{await status(/构建完成|构建失败|连接中断|错误/,240000);}
      catch(e){console.error(await p.innerText('.lx-foot b'));throw e;}
      const result=await p.innerText('.lx-log');
      assert.ok(result.includes(check)&&result.includes('[exit 0]'),result.slice(-1500));
      if(kind==='module')await shot('linux-build');
      if(kind==='rtu'){
        await p.selectOption('.lx-make','run');await proj('build');
        await p.locator('.lx-log').filter({hasText:/24.16 V\s+370 mA/}).waitFor({timeout:40000});
        await status('构建完成');
        await shot('linux-rtu');
      }
      console.log('PASS Linux template',kind,check);
    }
    await proj('mkdir');await p.fill('.lx-new-name input','src');await click('.lx-form-buttons [type=submit]');
    await p.locator('.lx-path code').filter({hasText:'lab_twist/src'}).waitFor();
    await proj('new');await p.fill('.lx-new-name input','readings.h');await click('.lx-form-buttons [type=submit]');
    await title('/src/readings.h');
    await edit.focus();await p.keyboard.insertText('/* 保存测试 */\n');
    await proj('save');await status('已保存');await proj('reload');await status('与磁盘一致');
    assert.match(await edit.innerText(),/保存测试/);
    const upload=bytes=>p.setInputFiles('.lx-local',{name:'readings.h',mimeType:'text/plain',buffer:Buffer.from(bytes)});
    await upload([0x80,0x80]);await status('UTF-8');
    await upload('#define SAMPLE_RAW 3151\r\n');
    await click('.lx-form-buttons [type=submit]');
    await p.locator('.lx-prompt-error').filter({hasText:'已存在'}).waitFor();
    await p.fill('.lx-new-name input','limits.h');await click('.lx-form-buttons [type=submit]');
    await title('/src/limits.h');assert.match(await edit.innerText(),/SAMPLE_RAW 3151/);
    await click('[data-path="projects/lab_twist/src/readings.h"]');await title('/src/readings.h');
    assert.match(await edit.innerText(),/保存测试/);
    await proj('close');
  });
  await click('[data-lang=en]');await click('#projectLab');await status('ARM64');
  await proj('bus');await title('pilab_bus.c');
  for(const width of [1440,820,390]){
    await p.setViewportSize({width,height:850});
    if(width===390)await proj('menu');
    await shot('linux-code-en-'+width);
    const state=await p.evaluate(()=>{
      const win=document.querySelector('.lx-window');
      const checks=[win,...win.querySelectorAll('.lx-title,.lx-actions,.lx-main,.lx-side,.lx-bar')];
      return checks.filter(n=>n.scrollWidth>n.clientWidth+2).map(el=>el.className);
    });
    assert.deepEqual(state,[]);
  }
  await proj('menu');await proj('newProject');
  const labels=await p.locator('.lx-prompt').innerText();
  assert.equal(await p.locator('.lx-templates label').count(),8);
  assert.match(labels,/Modbus/);
  assert.doesNotMatch(labels,/[\u3400-\u9fff]/);
  await proj('cancel');await proj('close');
},{connect:true}).catch(e=>{console.error(e);process.exitCode=1;});
