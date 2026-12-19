import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createESP} from './esp-models.js';
import {families,sourceFile,boardNote} from './library/targets.js';
import {sourceChannel,editFirmware} from './library/editor.js';
import {profiles,arch,port,engine} from './library/controller.js';
import {choose as inventory} from './library/picker.js';
import {component} from './studio/parts.js';
import {studioMap,cameraDistance} from './studio/previews.js';
import {studioLight,v} from './studio/metal.js';
import {makeAdapter,virtualPort,adapterMarkup} from './library/adapter.js';

const states={
  offline:'服务离线',connecting:'正在连接',stopped:'已停止',built:'编译完成',
  running:'运行中',building:'编译中',starting:'正在启动',stopping:'正在停止',error:'发生错误'
};
const glyphs={
  board:'M4 6h16v12H4zM8 3v3m4-3v3m4-3v3M8 18v3m4-3v3m4-3v3M8 10h5v4H8zM16 10h1',
  before:'M15 5l-7 7 7 7',after:'M9 5l7 7-7 7',
  build:'M4 6h16v13H4zM8 10l3 3-3 3m5 0h4',
  run:'M6 3v18l15-9z',stop:'M5 5h14v14H5z',
  fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M3 15v6h6',
  up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',
  left:'M19 20v-5a7 7 0 0 0-7-7H4M10 2 4 8l6 6',right:'M5 20v-5a7 7 0 0 1 7-7h8M14 2l6 6-6 6',
  send:'M3 3l18 9-18 9 3-9-3-9M6 12h15',
  clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  auto:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  downlog:'M12 3v13M6 10l6 6 6-6M3 20h18'
};
const icon=k=>`<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
const btn=(id,text,title=text,symbol=id)=>`<button data-m="${id}" aria-label="${title}" title="${title}" type="button">${icon(symbol)}${text}</button>`;
const card=([key,item])=>`<button type="button" data-board="${key}" aria-pressed="false">${item.name}</button>`;
const commands={up:'drive 60 60',down:'drive -60 -60',left:'drive -40 40',right:'drive 40 -40',brake:'drive 0 0'};

function markup(){
  return `<section class="m-lab">
    <div class="m-boards" aria-label="选择开发板">
      <button data-m="select" title="选择开发板">${icon('board')}<span>选板</span><small>${Object.keys(profiles).length}</small></button>
      <select class="m-family" aria-label="按主控系列定位"><option value="esp32">ESP32</option><option value="stm32">STM32</option><option value="avr">Arduino</option><option value="pico">Pico</option></select>
      ${btn('before','','向前浏览板卡')}
      <div class="m-rail">${Object.entries(profiles).map(card).join('')}</div>
      ${btn('after','','向后浏览板卡')}
    </div>
    <div class="m-model">
      <div class="m-caption"><b></b><small></small></div>
      <div class="m-scale"></div>
      ${btn('fit','','重置视角')}
    </div>
    <div class="m-term">
      <div class="m-band"><b>串口监视器</b><span>UART0 · 115200</span>
        <label><input type="checkbox" checked class="m-tail"> 自动滚动</label>
        ${btn('clear','清空')}${btn('downlog','','保存串口日志')}
      </div>
      <pre class="m-log" role="log" aria-label="编译和串口输出" tabindex="0"></pre>
      <form class="m-send">
        <span>›</span><input maxlength="100" autocapitalize="off" spellcheck="false" autocomplete="off" aria-label="串口指令" placeholder="输入串口指令，如 2400、auto 或 drive 40 40">
        <button type="submit">${icon('send')}发送</button>
      </form>
    </div>
  </section>
  <section class="m-side">
    <div class="m-section">
      <div class="m-row"><b>固件仿真</b><span class="m-state" role="status"></span></div>
      <div class="m-buttons">${btn('build','编译')}${btn('run','启动')}${btn('stop','停止')}</div>
      <button data-m="edit" class="m-edit" title="编辑固件"><i>&lt;/&gt;</i><code class="m-source">esp32/pilab/pilab.ino</code><span>编辑源码</span></button><p class="m-file-state"></p><p class="m-compat" hidden>采用 STM32F4 系列外设模型，按所选芯片配置链接容量。</p>
    </div>
    <div class="m-section m-monitor">
      <div class="m-row"><b>固件回传</b><span class="m-bulb"><i></i><span>LED —</span></span></div>
      <div class="m-live"><output class="m-raw">—</output><small>ADC</small><output class="m-volt">— V</output></div>
      <canvas class="m-plot" aria-label="最近 60 次采样"></canvas>
      <div class="m-row m-limits"><span>0 – 4095</span><span>最近 60 次采样</span></div>
    </div>
    ${adapterMarkup}
    <div class="m-section">
      <div class="m-row"><b>模拟输入</b>${btn('auto','自动','恢复固件内置的自动采样')}</div>
      <div class="m-input">
        <input type="range" min="0" max="4095" step="1" value="2400" aria-label="模拟输入">
        <input type="number" min="0" max="4095" step="1" value="2400" aria-label="输入数值">
      </div>
      <div class="m-presets"><button data-raw="1800">低 1800</button><button data-raw="2400">中 2400</button><button data-raw="3000">高 3000</button></div>
      <p>示例在读数 ≥ 2600 时亮灯，≤ 2200 时熄灭。</p>
    </div>
    <div class="m-section">
      <div class="m-row"><b>差速指令</b><code>mm/s</code></div>
      <div class="m-motors"><div>左轮 <output>—</output></div><div>右轮 <output>—</output></div></div>
      <div class="m-arrows">${btn('left','','左转')}${btn('up','','前进')}${btn('brake','','停车','stop')}${btn('down','','后退')}${btn('right','','右转')}</div>
      <p>发送目标轮速，显示固件的 MOTOR 回传。</p>
    </div>
    <div class="m-summary">指示灯随固件串口回传变化。外设按显示比例缩放，仅模拟信号，未模拟实物电气特性、射频或电机负载。</div>
  </section>`;
}

function modelView(root){
  const stage=root.querySelector('.m-model');
  let board;
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  const canvas=renderer.domElement;
  canvas.className='m-canvas';
  canvas.setAttribute('aria-label','开发板三维模型');
  stage.prepend(canvas);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(29,1,0.05,1600);
  scene.environment=studioMap(renderer).texture;studioLight(scene,renderer);
  const orbit=new OrbitControls(camera,canvas);
  orbit.screenSpacePanning=true;
  const draw=()=>{if(!root.hidden&&board)renderer.render(scene,camera);};
  const io=virtualPort(scene,draw);
  // Visualize the firmware's serial LED flag without assigning a physical pin.
  const halo=document.createElement('canvas');
  halo.width=halo.height=128;
  const ctx=halo.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#fff9ce');fade.addColorStop(0.17,'#ff8766');
  fade.addColorStop(0.42,'#ff441f99');fade.addColorStop(1,'#ff421000');
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const lightMap=new THREE.CanvasTexture(halo);
  lightMap.colorSpace=THREE.SRGBColorSpace;
  const signal=new THREE.Sprite(new THREE.SpriteMaterial({map:lightMap,depthWrite:false,blending:THREE.AdditiveBlending}));
  signal.visible=false;
  orbit.addEventListener('change',draw);
  function home(){
    if(!board)return;
    const box=new THREE.Box3().setFromObject(board,true);
    if(io.node)box.expandByObject(io.node,true);
    const dir=io.node?v(.24,1.25,.9):v(.61,1.33,1);
    const dist=cameraDistance(box,camera,dir,stage.clientWidth<560?1.42:1.19);
    orbit.minDistance=dist*.2;orbit.maxDistance=dist*5;
    orbit.target.copy(box.getCenter(v()));camera.position.copy(orbit.target).addScaledVector(dir.normalize(),dist);
    orbit.update();draw();
  }
  function resize(){
    if(!stage.clientWidth||!stage.clientHeight)return;
    camera.aspect=stage.clientWidth/stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth,stage.clientHeight,false);
    home();
  }
  const models=new Map();
  function show(key){
    if(board)scene.remove(board);
    if(!models.has(key))models.set(key,families[key]!=='esp32'?component({kind:key,p:[0,0,0]}):createESP(key));
    board=models.get(key);
    scene.add(board);
    board.rotation.y=Math.PI/2;
    const p=profiles[key];
    board.add(signal);
    if(families[key]!=='esp32')signal.position.set(0,5,p.l*.26);
    else if(p.pins<10)signal.position.set(3.9,1.68,-8.9);else signal.position.set(-5,1.38,13.5);
    signal.scale.setScalar(families[key]!=='esp32'?13:p.pins<10?5.3:7.2);
    io.put(board,io.kind);
    stage.querySelector('b').textContent=p.name;
    stage.querySelector('small').textContent=arch(key)+'  ·  '+engine(key);
    stage.querySelector('.m-scale').textContent='参考外形 约 '+p.w+' × '+p.l+' mm';
    resize();
  }
  new ResizeObserver(resize).observe(stage);
  return {show,home,attach(k){io.put(board,k);home();},output:io.apply,indicate(on){if(signal.visible!==on){signal.visible=on;draw();}}};
}

export function createMCU(root,url){
  root.innerHTML=markup();
  const q=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)], b=k=>q('[data-m="'+k+'"]');
  const rail=q('.m-rail'),family=q('.m-family');
  function edges(){
    b('before').disabled=rail.scrollLeft<1;
    b('after').disabled=rail.scrollWidth-rail.clientWidth-rail.scrollLeft<2;
  }
  rail.onscroll=edges;new ResizeObserver(edges).observe(rail);
  const move=sign=>rail.scrollBy({left:sign*Math.max(130,rail.clientWidth*.7),
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  b('before').onclick=()=>move(-1);b('after').onclick=()=>move(1);
  family.onchange=()=>choose(Object.keys(profiles).find(key=>families[key]===family.value));
  const boardButtons=all('[data-board]'), presets=all('[data-raw]');
  const range=q('.m-input input[type=range]'), numeric=q('.m-input input[type=number]'), raw=q('.m-raw'), volts=q('.m-volt');
  const led=q('.m-bulb'), log=q('.m-log'), form=q('.m-send'), tail=q('.m-tail'), motor=all('.m-motors output');
  const plot=q('.m-plot'), ctx=plot.getContext('2d'), samples=[];
  const label=q('.m-state');
  let model;
  try{model=modelView(root);}catch{q('.m-scale').textContent='当前浏览器无法显示 WebGL 模型。';}
  let state='offline',profile='s3wroom',ws,retry,disposed=false,automatic=true;
  let pendingInput,manual=2400;
  const io=makeAdapter(q('.adapter'),model,input);
  const channel=sourceChannel(()=>ws);
  async function inspectSource(){
    const key=profile,info=q('.m-file-state');
    if(ws?.readyState!==WebSocket.OPEN){info.textContent='离线草稿';return;}
    try{
      const {binary}=await channel.request(key,'inspect');
      if(profile!==key||!['stopped','built','error'].includes(state))return;
      info.dataset.binary=binary;
      info.textContent=({empty:'首次使用，请编译固件。',stale:'源码有变化，请重新编译。',ready:'已编译，可启动固件。'})[binary];
    }catch(e){if(profile===key)info.textContent=e.message;}
  }
  b('edit').onclick=()=>editFirmware({profile,channel,live:ws?.readyState===WebSocket.OPEN,
    compile:()=>b('build').click(),refresh:inspectSource});
  const stateLines=[], terminalLimit=600;
  function append(text,kind='') {
    text=String(text).replace(/\x1b\[[0-9;]*[A-Za-z]/g,'').replace(/[\r\n]+$/,'');
    if(!text)return;
    const row=document.createElement('div');
    row.className=kind;
    row.textContent=text;
    log.append(row);
    stateLines.push(text);
    if(stateLines.length>terminalLimit){log.firstChild.remove();stateLines.shift();}
    if(tail.checked)log.scrollTop=log.scrollHeight;
  }
  function graph() {
    const scale=Math.min(devicePixelRatio,2),w=plot.clientWidth,h=plot.clientHeight;
    if(!w||!h)return;
    plot.width=w*scale;plot.height=h*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    const y=n=>3+(4095-n)/4095*(h-8);
    ctx.lineWidth=1;ctx.strokeStyle='#d4ffea24';
    for(let i=0;i<=4;i++){
      ctx.beginPath();ctx.moveTo(0,y(4095*i/4));ctx.lineTo(w,y(4095*i/4));ctx.stroke();
    }
    for(let i=0;i<10;i++){
      ctx.beginPath();ctx.moveTo(w*i/10,2);ctx.lineTo(w*i/10,h-4);ctx.stroke();
    }
    if(!samples.length)return;
    const x=i=>w-4-(samples.length-1-i)*(w-8)/59;
    ctx.strokeStyle='#7df1c3';ctx.lineWidth=2;ctx.lineJoin='round';ctx.beginPath();
    samples.forEach((n,i)=>ctx.lineTo(x(i),y(n)));
    ctx.stroke();
    ctx.fillStyle='#89fbd1';ctx.beginPath();ctx.arc(w-4,y(samples.at(-1)),3,0,2*Math.PI);ctx.fill();
  }
  new ResizeObserver(graph).observe(plot);
  function showInput(value) {
    range.value=value;
    if(document.activeElement!==numeric)numeric.value=value;
    for(const p of presets)p.classList.toggle('active',!automatic&&Number(p.dataset.raw)===value);
    b('auto').classList.toggle('active',automatic&&state==='running');
  }
  function reset() {
    raw.textContent='—';volts.textContent='— V';
    model?.indicate(false);
    led.classList.remove('m-on');
    led.querySelector('span').textContent='LED —';
    motor.forEach(el=>el.textContent='—');
    samples.length=0;graph();
    automatic=true;showInput(manual);
  }
  function setState(next,msg) {
    if(!Object.hasOwn(states,next))return;
    state=next;
    const ready=next==='running',open=ws?.readyState===WebSocket.OPEN;
    const busy=['running','starting','stopping','building'].includes(next);
    b('edit').disabled=busy||next==='connecting';
    b('select').disabled=family.disabled=busy;io.status(ready);
    label.textContent=states[next];
    label.dataset.s=next;
    for(const c of [b('build'),b('run')])c.disabled=!open||busy;
    b('stop').disabled=!open||!busy||next==='stopping'||next==='building';
    for(const button of boardButtons) {
      button.disabled=busy;
      button.title=busy?'请先停止当前仿真或编译':'选择 '+profiles[button.dataset.board].name;
    }
    for(const c of [range,numeric,...presets,b('auto'),...Object.keys(commands).map(b),...form.elements])c.disabled=!ready;
    if(!ready){clearTimeout(pendingInput);b('auto').classList.remove('active');}
    if(next==='stopped'||next==='offline'||next==='error')reset();
    if(msg)append(msg,next==='error'?'m-fail':'m-note');
    if(['stopped','built','error','offline'].includes(next))inspectSource();
    if(busy){
      const info=q('.m-file-state');delete info.dataset.binary;
      info.textContent=ready?'停止仿真后可编辑源码或切换板卡。':states[next]+'…';
    }
  }
  function line(text){
    io.line(text);
    const result=String(text).match(/PILAB\s+raw=(\d+)\s+mv=(\d+)\s+led=([01])/);
    const wheels=String(text).match(/MOTOR\s+(-?\d+)\s+(-?\d+)/);
    if(result){
      const n=Number(result[1]),on=result[3]==='1';
      raw.textContent=n;
      volts.textContent=(Number(result[2])/1000).toFixed(3)+' V';
      led.classList.toggle('m-on',on);
      model?.indicate(on);
      led.querySelector('span').textContent=on?'LED 亮':'LED 灭';
      samples.push(n);
      if(samples.length>60)samples.shift();
      graph();
      if(automatic)showInput(n);
    }
    if(wheels)motor.forEach((el,i)=>el.textContent=wheels[i+1]);
    append(text,result?'m-data':wheels?'m-wheel':/^ERR/.test(text)?'m-fail':'');
  }
  function send(action,text) {
    if(!ws||ws.readyState!==WebSocket.OPEN)return false;
    if(action==='input'&&state!=='running')return false;
    ws.send(JSON.stringify({action,profile,line:text}));
    return true;
  }
  function input(text) {
    clearTimeout(pendingInput);
    if(!send('input',text))return false;
    append('› '+text,'m-tx');
    if(text==='auto'){automatic=true;showInput(Number(range.value));}
    else if(text.startsWith('io ')){automatic=false;manual=Number(text.split(' ')[2]);showInput(manual);}
    else if(/^\d{1,4}$/.test(text)&&Number(text)<=4095) {
      manual=Number(text);
      automatic=false;
      showInput(manual);
    }
    return true;
  }
  function choose(key) {
    profile=key;family.value=families[key];
    for(const button of boardButtons)button.setAttribute('aria-pressed',String(button.dataset.board===profile));
    q('[data-board][aria-pressed=true]').scrollIntoView({block:'nearest',inline:'center'});edges();
    q('.m-band>span').textContent=port(key)+' · 115200';
    q('.m-compat').textContent=boardNote(key);
    q('.m-compat').hidden=!boardNote(key);
    q('.m-source').textContent=sourceFile(key);
    model?.show(profile);
    reset();
    if(ws?.readyState===WebSocket.OPEN)setState('stopped');
    append('—  '+profiles[key].name+'  /  '+arch(key)+'  —','m-note');
  }
  for(const button of boardButtons)button.onclick=()=>choose(button.dataset.board);
  b('select').onclick=()=>inventory({mode:'firmware',select:profile,onAdd:choose});
  function connect() {
    if(disposed||!url)return;
    setState('connecting');
    ws=new WebSocket(url);
    ws.onopen=()=>setState('stopped','已连接本地仿真服务。启动已有固件，或先编译修改后的程序。');
    ws.onmessage=e=>{
      let data;
      try{data=JSON.parse(e.data);}catch{return;}
      if(data.id){channel.reply(data);return;}
      if(data.status)setState(data.status,data.message);
      if(data.line!=null)line(data.line);
    };
    ws.onclose=()=>{
      channel.close();setState('offline');
      if(!disposed)retry=setTimeout(connect,2400);
    };
  }
  b('fit').onclick=()=>model?.home();
  b('build').onclick=()=>{if(send('build'))setState('building','正在编译 '+profiles[profile].name+' …');};
  b('run').onclick=()=>{
    reset();
    if(send('run'))setState('starting','启动 '+engine(profile)+' · '+profiles[profile].name);
  };
  b('stop').onclick=()=>{if(send('stop'))setState('stopping');};
  b('auto').onclick=()=>input('auto');
  b('clear').onclick=()=>{log.replaceChildren();stateLines.length=0;};
  b('downlog').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([stateLines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
    a.download='PiLab-'+profile+'.log';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),6000);
  };
  tail.onchange=()=>{if(tail.checked)log.scrollTop=log.scrollHeight;};
  range.oninput=()=>{
    automatic=false;
    const value=range.value;
    showInput(Number(value));
    clearTimeout(pendingInput);
    pendingInput=setTimeout(()=>input(value),90);
  };
  numeric.onchange=()=>{
    const value=Number.isFinite(numeric.valueAsNumber)?Math.min(4095,Math.max(0,Math.round(numeric.valueAsNumber))):manual;
    numeric.value=value;
    input(String(value));
  };
  numeric.onkeydown=e=>{if(e.key==='Enter')numeric.blur();};
  for(const p of presets)p.onclick=()=>input(p.dataset.raw);
  for(const [name,text] of Object.entries(commands))b(name).onclick=()=>input(text);
  form.onsubmit=e=>{
    e.preventDefault();
    const field=form.querySelector('input'),text=field.value.trim();
    if(text&&input(text))field.value='';
  };
  function dispose(){
    disposed=true;clearTimeout(retry);clearTimeout(pendingInput);
    io.dispose();ws?.close();
  }
  window.addEventListener('pagehide',dispose,{once:true});
  choose(profile);
  setState('offline');
  if(!url)append('通过启动实验室.cmd 打开本地仿真服务后，即可编译和运行固件。','m-note');
  connect();
  function selectBoard(key){
    if(!Object.hasOwn(profiles,key))return;
    if(b('select').disabled){
      if(profile!==key)append('请先停止当前仿真或编译','m-fail');
      return;
    }
    choose(key);
  }
  return {dispose,stop:()=>send('stop'),attach:io.select,selectBoard};
}
