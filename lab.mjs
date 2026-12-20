import { spawn, spawnSync } from 'node:child_process';
import {openSync,closeSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {address,launchURL,service,serveUI,portFor,revision} from './server.mjs';
import {sshPort,sshOptions} from './runtime.mjs';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket } from 'ws';
import ssh2 from 'ssh2';
import {attach as peripherals} from './peripherals.mjs';
import {attach as workspace} from './workspace.mjs';

process.chdir(import.meta.dirname);
const command=process.argv[2]||'open';
const base=resolve('.state'),port=portFor(command);
const target = 'pi@127.0.0.1';
const ssh = (args, opts={}) => spawn('ssh.exe',[...sshOptions,...args],{windowsHide:true,...opts});
const run = (command, args, opts={}) => spawnSync(command,args,{stdio:'inherit',...opts}).status;
const pidFile = '.state/vm.pid';
const vmArgs = ['-M','raspi4b','-m','2G','-smp','4','-display','none',
  '-serial','file:boot.log','-kernel','Image','-dtb','bcm2711-rpi-4-b.dtb',
  '-append','console=ttyAMA1,115200 root=PARTUUID=2956d574-02 rootwait rootfstype=ext4 rw net.ifnames=0 systemd.watchdog_device=/dev/watchdog9 '+
    'systemd.mask=rpi-eeprom-update.service systemd.mask=userconfig.service systemd.mask=systemd-networkd-wait-online.service systemd.mask=fstrim.service systemd.mask=fstrim.timer',
  '-drive','file=os.img,if=sd,format=raw','-nic','user,hostfwd=tcp:127.0.0.1:'+sshPort+'-:22','-no-reboot'];

function alive() {
  if (!existsSync(pidFile)) return false;
  const id = Number(readFileSync(pidFile,'utf8').trim());
  if (!Number.isSafeInteger(id) || id < 1) return false;
  try { process.kill(id,0); } catch { return false; }
  const result = spawnSync('tasklist.exe',['/fi','PID eq '+id,'/fo','csv','/nh'],{windowsHide:true});
  return result.stdout?.toString().toLowerCase().includes('qemu-system-aarch64');
}
function background(file, args, log, cwd) {
  const handle = openSync(log, 'w');
  const proc = spawn(file, args, {cwd, stdio:['ignore',handle,handle], windowsHide:true, detached:true});
  closeSync(handle);
  proc.unref();
  return proc;
}
async function start() {
  if (alive()) return;
  for(const file of ['os.img','Image','bcm2711-rpi-4-b.dtb','dev_key','ucrt64/bin/qemu-system-aarch64.exe']){
    if(!existsSync(resolve(base,file)))throw Error('缺少 '+file+'。请先运行 python setup/install.py core。仅使用浏览器工作台可运行 npm run preview。');
  }
  const vm = background(resolve(base,'ucrt64/bin/qemu-system-aarch64.exe'),vmArgs,'.state/qemu.err',base);
  if (!vm.pid) throw Error('找不到 QEMU，请检查 .state 目录。');
  writeFileSync(pidFile, String(vm.pid));
  await delay(1200);
  if (!alive()) throw Error('启动失败，请检查 .state/qemu.err 和 '+sshPort+' 端口。');
  console.log('树莓派正在启动，首次连接请稍候。');
}
async function ready() {
  await start();
  for (let i=0;i<60;i++) {
    if (run('ssh.exe',[...sshOptions,target,'true'],{stdio:'ignore',windowsHide:true})===0) return;
    if (!alive()) break;
    process.stdout.write('.');
    await delay(2400);
  }
  throw Error('SSH 未就绪，请检查 .state/boot.log。');
}
function launch(url){
  spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref();
}
async function open(){
  await start();
  let apiPort=port,mode='live',current=await service(port);
  if(current==='legacy'&&port===8765&&existsSync('.state/web.token')){
    // Keep existing V1 tabs operating until the next normal VM poweroff.
    apiPort=8766;mode='bridge';current=await service(apiPort);
  }
  const wanted=revision+'-'+mode;
  if(!current){
    background(process.execPath,['lab.mjs',mode==='live'?'serve':'bridge'],'.state/web-'+apiPort+'.log',process.cwd());
    for(let i=0;i<35&&current!==wanted;i++){
      await delay(165);current=await service(apiPort);
    }
  }
  if(current!==wanted)throw Error('工作台服务端口 '+apiPort+' 不可用，请查看 .state/web-'+apiPort+'.log。');
  if(command==='open')launch(launchURL(port,apiPort));
  console.log('PiLab 工作台已启动。');
}

function serve(mode){
  const apiPort=mode==='bridge'?8766:port;
  let timer;
  serveUI({port:apiPort,mode,connect(channel,ws){
    if(channel==='desktop')desktop(ws);
    else if(channel==='shell')shell(ws);
    else if(channel==='workspace')workspace(ws,cmd=>ssh(['-T',target,cmd]));
    else if(channel==='io')peripherals(ws,cmd=>ssh(['-T',target,cmd]));
    else if(channel==='drive')drive(ws);
    else if(channel==='esp')import('./mcu.mjs').then(m=>m.attach(ws)).catch(()=>ws.close());
    else if(channel==='ros')ros(ws);
      else if(channel==='teach')teach(ws);
    else sensor(ws,channel==='module');
  },onReady(url,close){
    // The Windows host owns this server and reads any session token locally.
    // Signal only after our listener has bound successfully. Never log the URL.
    if(process.argv.includes('--desktop')){
      console.log('PILAB_DESKTOP_READY');
      process.stdin.resume();
      process.stdin.once('end',()=>{
        clearInterval(timer);
        close();
        setTimeout(()=>process.exit(0),3000).unref();
      });
      return;
    }
    if(mode==='preview'){
      console.log('PiLab preview  '+url+'  •  Ctrl+C to exit');
      if(process.argv.includes('--open'))launch(url);
    }
    if(mode==='mcu'){
      console.log('PiLab MCU  •  Ctrl+C to exit');
      if(!process.argv.includes('--no-open'))launch(url+'~mcu');
    }
  }});
  if(mode==='live'||mode==='bridge'){
    timer=setInterval(()=>{if(!alive()){clearInterval(timer);process.exit(0);}},10000);
  }
}
function shell(ws) {
  const client = new ssh2.Client();
  const known=readFileSync('.state/known_hosts','utf8').split(/\r?\n/)
    .find(line=>line.startsWith('[127.0.0.1]:'+sshPort+' ssh-ed25519 '))?.split(' ')[2];
  if(!known) return ws.close(1011);
  let stream, rows=30, cols=100;
  ws.on('message',(data,binary)=>{
    if(binary) { if(stream?.writable) stream.write(data); return; }
    try {
      const size=JSON.parse(data);
      if(Number.isInteger(size.cols)&&Number.isInteger(size.rows)) {
        cols=Math.max(14,Math.min(512,size.cols)); rows=Math.max(5,Math.min(250,size.rows));
        stream?.setWindow(rows,cols,0,0);
      }
    } catch {}
  });
  client.on('ready',()=>{
    client.exec('mkdir -p ~/projects && cd ~/projects && exec bash -i',
      {pty:{term:'xterm-256color',rows,cols}},(err,ch)=>{
        if(err || ws.readyState!==WebSocket.OPEN) return client.end();
        stream=ch;
        ws.send('ready');
        ch.on('data',buf=>{
          if(ws.readyState!==WebSocket.OPEN) return;
          ch.pause();
          ws.send(buf,{binary:true},()=>ch.resume());
        });
        ch.on('error',()=>client.end());
        ch.on('close',()=>client.end());
      });
  });
  client.on('error',()=>ws.close(1011));
  client.on('close',()=>ws.close());
  ws.on('close',()=>client.end());
  client.connect({
    host:address,port:sshPort,username:'pi',privateKey:readFileSync('.state/dev_key'),
    hostVerifier:key=>key.toString('base64')===known,algorithms:{serverHostKey:['ssh-ed25519']},
    readyTimeout:35000,keepaliveInterval:15000
  });
}
function desktop(ws) {
  // A fresh SSH connection carries one RFB stream, with no host VNC port.
  const p=ssh(['-W','127.0.0.1:5901',target]);
  p.stderr.resume();
  p.stdin.on('error',()=>ws.close());
  p.on('close',()=>ws.close());
  ws.on('close',()=>p.kill());
  p.stdout.on('data',data=>{
    if (ws.readyState!==WebSocket.OPEN) return;
    p.stdout.pause();
    ws.send(data,{binary:true},()=>p.stdout.resume());
  });
  ws.on('message',data=>{if(p.stdin.writable)p.stdin.write(data);});
}
function drive(ws) {
  const p=ssh(['-T',target,'cd ~/projects/robot && exec python3 -u drive.py']);
  p.stderr.resume();
  const lines=createInterface({input:p.stdout});
  lines.on('line',line=>{
    if(ws.readyState===WebSocket.OPEN && /^-?\d{1,3} -?\d{1,3}$/.test(line)) ws.send(line);
  });
  p.on('close',()=>ws.close());
  ws.on('close',()=>p.kill());
}
function ros(ws) {
  const p=ssh(['-T',target,'exec pilab-ros python3 -u /projects/ros/bridge.py']);
  p.stderr.on('data',data=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({notice:String(data).slice(-300)}));});
  const lines=createInterface({input:p.stdout});
  lines.on('line',line=>{
    if(ws.readyState===WebSocket.OPEN && line.startsWith('{') && line.length<32000) ws.send(line);
  });
  p.stdin.on('error',()=>ws.close());
  ws.on('message',d=>{if(d.length<16000&&!d.includes(10)&&p.stdin.writable)p.stdin.write(d+'\n');});
  p.on('close',()=>ws.close());
  ws.on('close',()=>p.kill());
}
function teach(ws){
  // One trajectory per connection. Keep stdin open as a cancellation signal.
  let child;
  const close=()=>{if(ws.readyState===WebSocket.OPEN)ws.close();};
  ws.on('message',(data,binary)=>{
    if(child||binary||data.length>65530||data.includes(10)||data.includes(13))return close();
    child=ssh(['-T',target,'exec pilab-ros python3 -u /projects/ros/teach.py -']);
    child.on('error',close);child.on('close',close);child.stdin.on('error',close);
    child.stderr.resume();
    createInterface({input:child.stdout}).on('line',line=>{
      if(ws.readyState===WebSocket.OPEN&&line.startsWith('{')&&line.length<512)ws.send(line);
    });
    child.stdin.write(data+'\n');
  });
  ws.on('close',()=>{
    if(!child)return;
    child.stdin.end();
    const timeout=setTimeout(()=>child.kill(),4000);timeout.unref();
    child.once('close',()=>clearTimeout(timeout));
  });
}
function sensor(ws,kernel=false) {
  const p=ssh(['-T',target,'cd ~/work && make -s && exec ./build/sensor '+(kernel?'--driver':'--stream')]);
  const send=obj=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj));};
  p.stderr.on('data',data=>send({error:String(data).trim().slice(0,350)}));
  p.stdin.on('error',()=>ws.close());
  p.on('close',()=>ws.close());
  ws.on('close',()=>p.kill());
  const lines=createInterface({input:p.stdout});
  lines.on('line',line=>{
    if(!/^\d+ \d+ [01] \d+ \d+$/.test(line))return;
    const [raw,mv,on,high,low]=line.split(' ').map(Number);
    send({raw,mv,on,high,low});
  });
  ws.on('message',data=>{
    if(data.length<=4 && /^\d{1,4}$/.test(data.toString()) && Number(data)<=4095 && p.stdin.writable)
      p.stdin.write(data.toString()+'\n');
  });
}
switch(command) {
  case 'ready': await ready(); break;
  case 'open': case 'start': await open(); break;
  case 'boot': await start(); break;
  case 'serve': serve('live'); break;
  case 'bridge': case 'preview': case 'mcu': serve(command); break;
  case 'shell':
    await ready();
    process.exitCode=run('ssh.exe',[...sshOptions,'-t',target,'cd ~/projects && exec bash -i']);
    break;
  case 'push':
    await ready();
    if(run('scp.exe',[...sshOptions,'work/sensor.c','work/Makefile','work/README.md',target+':work/'])) process.exitCode=1;
    else process.exitCode=run('ssh.exe',[...sshOptions,target,'cd ~/work && make -B test']);
    break;
  case 'stop':
    if (!alive()) { console.log('虚拟机已关闭。'); break; }
    run('ssh.exe',[...sshOptions,target,'sudo systemctl poweroff']);
    for(let i=0;i<90 && alive();i++) await delay(1000);
    if(alive()) throw Error('仍在运行，请稍后重试。未强制断电。');
    console.log('树莓派已安全关闭。');
    break;
  default: throw Error('Use open, shell, push, start, preview, mcu or stop');
}
