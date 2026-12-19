import {installLanguage} from './i18n/locale.js';
import {catalog} from './studio/parts.js';

const $ = id => document.getElementById(id);
const icons = {
  robot:'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM12 7V3H9m-1 9v2m8-2v2M1 11v5m22-5v5',
  mount:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  chip:'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3',
  term:'M3 5h18v14H3zM7 9l3 3-3 3m6 0h4',
  expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M4 4l5 5m6 6 5 5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.25c-1.5 1-2 1.25-2 3M12 17h.02',
  play:'M6 4v16l13-8z',
  cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M8 5l9 5',
  monitor:'M3 4h18v13H3z M12 17v4m-5 0h10M7 8l3 2-3 2m5 0h4',
  orbit:'M3 10a9 9 0 1 1 2 8M3 5v5h5 M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  wire:'M6 4a2 2 0 1 0-4 0 2 2 0 1 0 4 0M4 6v5q0 2 2 2h12q2 0 2 2v3m2 2a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  cut:'M3 14 14 3q1-1 2 0l5 5q1 1 0 2L10 21H8l-5-5q-1-1 0-2M8 9l7 7M8 21h13',
  redo:'M16 5l5 5-5 5M21 10H11a6 6 0 0 0-6 6v2',
  undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v2',
  bin:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  top:'M3 3h18v18H3zM12 3v18M3 12h18',
  restore:'M3 4v6h6M3 10a9 9 0 1 1 1 7'
};
document.querySelectorAll('[data-icon]').forEach(b=>{
  b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[b.dataset.icon]+'"/></svg>');
});

installLanguage(catalog);
const nav=document.querySelector('body>header nav');
const activeBar=nav.querySelector('.nav-current');
function showWorkspace(scroll=false){
  const chosen=nav.querySelector('.active');
  const x=chosen.offsetLeft,w=chosen.offsetWidth;
  activeBar.style.width=w+'px';
  activeBar.style.transform='translateX('+x+'px)';
  if(scroll&&(x<nav.scrollLeft||x+w>nav.scrollLeft+nav.clientWidth)){
    nav.scrollTo({left:x-(nav.clientWidth-w)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
}
const observeNav=new ResizeObserver(()=>showWorkspace());
for(const btn of nav.querySelectorAll('button'))observeNav.observe(btn);
observeNav.observe(nav);
showWorkspace();
requestAnimationFrame(()=>nav.classList.add('ready'));
window.addEventListener('pilab-language',()=>showWorkspace(true));

const access=location.hash.slice(1)||sessionStorage.pilab||'';
const session=/^([a-f0-9]{48})(?:~(8766|mcu))?$/.exec(access);
const firmware=session?.[1],mcuOnly=session?.[2]==='mcu',key=!mcuOnly&&firmware;
const apiHost=session?.[2]==='8766'&&location.host==='127.0.0.1:8765'?'127.0.0.1:8766':location.host;
if(location.hash){
  if(session)sessionStorage.pilab=access;
  history.replaceState(null,'',location.pathname);
}
let bench, circuits,adc=3000, output=false, ledValid=true, adcValid=true;
let connected=false, socket, retry, rfb, inDesktop=false, lastRemote=null;
let high=2600,low=2200;
let sweeping=false, phase=0;
function sweep(enabled) {
  sweeping=enabled;
  $('sweep').lastChild.textContent=enabled?'暂停':'演示';
  $('sweep').querySelector('path').setAttribute('d',enabled?'M8 5v14m8-14v14':icons.play);
  if(enabled) phase=Math.acos(Math.min(1,Math.max(-1,(adc-2230)/1370)));
}
$('sweep').onclick=()=>sweep(!sweeping);
$('help').onclick=()=>$('guide').showModal();
$('dismiss').onclick=()=>$('guide').close();
$('plus').onclick=()=>bench?.zoom(.82);
$('minus').onclick=()=>bench?.zoom(1/.82);
$('focus').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('workspace').requestFullscreen();
const endpoint=channel=>'ws://'+apiHost+'/'+channel+'/'+firmware;
function render() {
  const ready=adcValid && ledValid;
  const lit=ready && output;
  bench?.setLED(lit);
  $('raw').value=adc;
  const mv=connected && lastRemote?.raw===adc ? lastRemote.mv : Math.round(adc*3300/4095);
  $('volt').textContent=(mv/1000).toFixed(3)+' V';
  $('out').textContent=!ready?'回路断开':lit?'已点亮':'已熄灭';
  $('level').textContent=!ready?'—':lit?'HIGH · 1':'LOW · 0';
  $('bulb').closest('.output').classList.toggle('lit',lit);
  $('bounds').textContent='≥ '+high+' 亮灯，≤ '+low+' 熄灯，中间保持上一次状态。';
  $('slider').value=adc;
  document.querySelectorAll('[data-value]').forEach(b=>b.classList.toggle('active',Number(b.dataset.value)===adc));
}
function sample(raw) {
  adc=Number(raw);
  bench?.setADC(adc);
  if (adcValid && socket?.readyState===WebSocket.OPEN) socket.send(String(adc));
  if (!connected) {
    if(adc>=high) output=true;
    if(adc<=low) output=false;
  }
  render();
}
function wiring(state) {
  $('undo').disabled=!state.canUndo;$('redo').disabled=!state.canRedo;
  circuits?.update(state);
  const before=adcValid;
  adcValid=state.adcValid;
  ledValid=state.ledValid;
  $('hint').textContent=state.message;
  $('hint').classList.toggle('valid',state.valid);
  $('count').textContent=state.wires+' 根跳线';
  $('senseLine').classList.toggle('ok',adcValid);
  $('ledLine').classList.toggle('ok',ledValid);
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===state.tool));
  if(state.adc!==undefined)sweep(false);
  if(state.adc!==undefined || (!before && adcValid)) sample(state.adc??adc);
  else render();
}
function offline(note) {
  connected=false;
  $('link').parentElement.classList.remove('connected');
  $('link').textContent=mcuOnly?'单片机模式':'本地预演';
  $('mode').textContent='本地预演 · 未连接 ARM64';
  $('detail').textContent=note||'正在等待树莓派启动，将自动连接。';
  sample(adc);
}
function connect() {
  clearTimeout(retry);
  const previous=socket;
  socket=null;
  previous?.close();
  offline();
  if (!key) {offline('请双击 PiLab 文件夹内的「启动实验室.cmd」连接。');return;}
  const backend=$('backend').value;
  const ws=socket=new WebSocket(endpoint(backend));
  ws.onopen=()=>{ if(socket===ws && backend==='sensor')ws.send(String(adcValid?adc:0)); };
  ws.onmessage=e=>{
    if (socket!==ws) return;
    const data=JSON.parse(e.data);
    if(data.error) {offline(data.error);return;}
    lastRemote=data;
    connected=true;
    $('link').parentElement.classList.add('connected');
    $('link').textContent='树莓派已连接';
    $('mode').textContent=backend==='module'?'pilab_alarm.ko':'~/work/sensor.c';
    $('detail').textContent='';
    if(backend==='module'&&!sweeping&&!$('slider').matches(':active')&&adcValid){
      adc=data.raw;bench?.setADC(adc);
    }
    output=!!data.on;
    high=data.high;low=data.low;
    render();
  };
  ws.onclose=()=>{
    if(socket!==ws)return;
    if(connected)offline();
    retry=setTimeout(connect,5500);
  };
}
$('slider').oninput=e=>{sweep(false);sample(e.target.value);};
document.querySelectorAll('[data-value]').forEach(b=>b.onclick=()=>{sweep(false);sample(b.dataset.value);});
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>bench?.tool(b.dataset.tool));
for(const name of ['undo','redo','clear','reset']) $(name).onclick=()=>bench?.[name]();
for(const name of ['home','top']) $(name).onclick=()=>bench?.view(name);
$('reconnect').onclick=connect;
$('backend').onchange=()=>{sweep(false);connect();};
async function desktop() {
  if(rfb){rfb.disconnect();rfb=null;}
  $('vnc').replaceChildren();
  if(!key){$('remoteStatus').textContent='请通过启动实验室.cmd 打开';return;}
  $('remoteStatus').textContent='正在连接桌面…';
  try {
    const {default:RFB}=await import('/novnc/core/rfb.js');
    if(!inDesktop)return;
    const client=rfb=new RFB($('vnc'),endpoint('desktop'));
    client.scaleViewport=true;
    client.resizeSession=false;
    client.addEventListener('connect',()=>{if(rfb===client)$('remoteStatus').textContent='已连接 · 1280 × 800';});
    client.addEventListener('disconnect',()=>{
      if(rfb!==client)return;
      $('remoteStatus').textContent='桌面未就绪，请稍后重新连接';
      rfb=null;
    });
  } catch(e) { $('remoteStatus').textContent='连接失败 · '+e.message; }
}
let pty;
async function drivers(kind){
  const {driverLab}=await import('./library/drivers.js');
  driverLab({kind,url:key&&endpoint('io')});
}
$('driverLab').onclick=()=>drivers();
$('projectLab').onclick=async()=>{
  const {openProjects}=await import('./library/workspace.js');
  openProjects({url:key&&endpoint('workspace'),terminal:command=>pty?.insert(command)});
};
async function openShell() {
  const {openTerminal}=await import('./terminal.js');
  if(!$('dev').hidden) {
    pty??=openTerminal(key&&endpoint('shell'));
    pty.focus();
  }
}
let machine, robotLab, mcu, driveSocket, workshopReady;
function connectROS({onStatus,onTwist,onJoints,onCamera}) {
  if(!key)throw Error('请使用启动实验室.cmd 打开');
  const ws=new WebSocket(endpoint('ros'));
  let ok=false;
  onStatus('正在连接 ROS 2…');
  ws.onmessage=({data})=>{
    let reply;
    try {reply=JSON.parse(data);} catch{return;}
    if(reply.ready){ok=true;onStatus('ROS 2 已连接',true);}
    if(typeof reply.camera==='boolean')onCamera?.(reply.camera);
    if(reply.twist)onTwist?.(reply.twist);
    if(reply.joints)onJoints?.(reply.joints,reply.names);
    if(reply.notice)console.info(reply.notice);
  };
  ws.onclose=()=>onStatus('ROS 2 已断开',false);
  return {
    send:obj=>{if(ok && ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<32768)ws.send(JSON.stringify(obj));},
    sendCamera(id,data,pose){
      if(!ok||ws.readyState!==WebSocket.OPEN||ws.bufferedAmount>=8192)return;
      const n=Math.ceil(data.length/12000);
      for(let i=0;i<n;i++)ws.send(JSON.stringify({image:id,i,n,pose,data:data.slice(i*12000,(i+1)*12000)}));
    },
    close:()=>ws.close()
  };
}
function driveControls(){
  const slot=$('drive-slot');
  slot.innerHTML='<button id="driveLinux">运行 Linux 轨迹</button><small id="motion">~/projects/robot/drive.py</small>';
  const btn=$('driveLinux'), status=$('motion');
  btn.onclick=()=>{
    if(driveSocket){driveSocket.close();machine.stop();return;}
    if(!machine.isRobot()){status.textContent='请先打开示例小车';return;}
    if(!key){status.textContent='请用启动实验室.cmd 打开';return;}
    machine.resetPose();
    const ws=driveSocket=new WebSocket(endpoint('drive'));
    btn.textContent='停止驱动';status.textContent='连接树莓派…';
    ws.onmessage=({data})=>{
      const [l,r]=data.split(' ').map(Number);
      if(!machine.drive(l,r)){ws.close();return;}
      status.textContent='左 '+l+' · 右 '+r+' mm/s';
    };
    ws.onclose=()=>{
      driveSocket=null; machine.stop();btn.textContent='运行 Linux 轨迹';status.textContent='驱动已停止';
    };
  };
  document.querySelector('[data-a="reset"]')?.addEventListener('click',()=>driveSocket?.close());
}
async function partLab(action,kind){
  if(action==='linux')return drivers(kind);
  if(document.fullscreenElement)await document.exitFullscreen();
  if(action==='circuit'){
    await tab('hardware');
    circuits?.place(kind);return;
  }
  await tab('esp');
  if(action==='chip')mcu.selectBoard(kind);
  else if(action==='signal')mcu.attach(kind);
}
async function tab(id) {
  const showDesktop=id==='linux';
  inDesktop=showDesktop;
  $('lab').hidden=id!=='hardware';
  $('dev').hidden=id!=='terminal';
  $('assembly').hidden=id!=='models';
  $('robots').hidden=id!=='sim';
  $('mcu').hidden=id!=='esp';
  $('screen').hidden=!showDesktop;
  for(const button of nav.querySelectorAll('button')){
    button.classList.toggle('active',button.id===id);
    button.setAttribute('aria-pressed',String(button.id===id));
  }
  showWorkspace(true);
  if(id==='terminal')openShell();
  if(showDesktop&&!rfb)desktop();
  if(!showDesktop&&rfb){rfb.disconnect();rfb=null;}
  if(id!=='hardware')sweep(false);
  if(id!=='models')driveSocket?.close();
  if(id==='models'&&!machine){
    const {createAssembly}=await import('./assembly.js');
    machine=createAssembly($('assembly'));await machine.ready;driveControls();
    document.querySelector('[data-a="workshop"]').onclick=async()=>{
      driveSocket?.close();machine.stop();machine.resetPose();
      const file=await machine.toFile();
      await tab('sim');await robotLab.importFiles([file]);
    };
  }
  if(id==='esp'&&!mcu) {
    const {createMCU}=await import('./mcu.js');
    mcu=createMCU($('mcu'),firmware?endpoint('esp'):null)??true;
  }
  if(id==='sim'){
    workshopReady??=import('./studio/editor.js').then(m=>m.createStudio($('robots'),connectROS,
      {esp:firmware&&endpoint('esp'),shell:key&&endpoint('shell'),teach:key&&endpoint('teach'),lab:partLab}));
    try{
      robotLab=await workshopReady;robotLab.resize();
    }catch(error){
      workshopReady=null;$('robots').textContent='机器人工作台启动失败。请检查 WebGL 2 支持，点击上方标签重试。'+error.message;
      console.error(error);
    }
  }
}
for(const button of document.querySelectorAll('nav button'))button.onclick=()=>tab(button.id);
$('newSession').onclick=desktop;
$('expand').onclick=()=>$('vnc').requestFullscreen();
await tab('sim');
if(mcuOnly)await tab('esp');
try {
  const {createBench}=await import('./bench.js');
  const {circuitTools}=await import('./library/circuits.js');
  bench=createBench($('scene'),wiring);
  circuits=circuitTools(bench,{link:async k=>{await tab('esp');mcu?.attach?.(k);},linux:drivers});
} catch(e) {
  $('hint').textContent='无法显示三维模型，请用支持 WebGL 2 的浏览器打开。';
  console.error(e);
}
connect();
const historySamples=[];
const canvas=$('scope'), ctx=canvas.getContext('2d');
function plot() {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w || !h)return;
  const ratio=window.devicePixelRatio||1;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)) {
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const y=v=>3+(1-v/4095)*(h-19);
  ctx.strokeStyle='#ffffff17';ctx.lineWidth=1;
  ctx.beginPath();
  for(let i=0;i<13;i++){const x=i*w/12;ctx.moveTo(x,0);ctx.lineTo(x,h);}
  for(let i=0;i<5;i++){ctx.moveTo(0,y(i*1024));ctx.lineTo(w,y(i*1024));}
  ctx.stroke();
  ctx.fillStyle='#e5bd6126';ctx.fillRect(0,y(high),w,y(low)-y(high));
  for(const led of [false,true]) {
    ctx.beginPath();ctx.lineWidth=led?1.6:2;ctx.lineJoin='round';ctx.strokeStyle=led?'#ff8569':'#6ce1bb';
    let prev=null;
    historySamples.forEach((s,i)=>{
      const x=w-(historySamples.length-1-i)*w/120;
      if(s===null){prev=null;return;}
      const yy=led?(s.on?h-12:h-3):y(s.raw);
      if(prev===null)ctx.moveTo(x,yy);
      else {if(led)ctx.lineTo(x,prev);ctx.lineTo(x,yy);}
      prev=yy;
    });
    ctx.stroke();
  }
}
setInterval(()=>{
  if(document.hidden || $('lab').hidden)return;
  if(sweeping) {
    phase+=Math.PI/40;
    sample(Math.round(2230+1370*Math.cos(phase)));
  }
  const raw=connected?lastRemote.raw:adc;
  historySamples.push(adcValid?{raw,on:ledValid&&output}:null);
  if(historySamples.length>121)historySamples.shift();
  plot();
},100);
window.addEventListener('pagehide',()=>{clearTimeout(retry);socket?.close();rfb?.disconnect();});
