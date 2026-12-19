import {tile,icon} from '../studio/ui.js';
import {linuxDevices} from './features.js';
import {choose} from './picker.js';

const tasks={
  stream:['实时采样','IIO','adc','改变 12 位输入。树莓派上的虚拟 I²C 总线和 IIO 驱动返回电压、三轴加速度、气压和温度。'],
  all:['完整自测','ARM64','pi','编译内核模块和设备树，依次测试虚拟 GPIO、SocketCAN、I²C、IIO 和 SPI，结束后释放实验设备。'],
  adc:['电压采样','I²C · 0x4D','adc','改变数字样本，读取 IIO 电压通道和毫伏量程系数。'],
  imu:['加速度计','I²C · 0x69','mpu6050','读取标识寄存器后注册 IIO 三轴通道，检查有符号的 X、Y、Z 读数。'],
  climate:['气压与温度','I²C · 0x76','bme280','通过两个 IIO 通道读取虚拟气压与温度。实验寄存器使用已换算的数值。'],
  eeprom:['EEPROM 存储','I²C · 0x50','at24','绑定 Linux 的 at24 驱动，从第 29 字节开始跨页写入 11 字节，再经 NVMEM 读回。'],
  rtc:['实时时钟','I²C · 0x68','ds3231','使用 I2C_RDWR 组合传输读取虚拟机 UTC 时钟，校验 BCD 时间。'],
  oled:['单色显示','I²C · 0x3C','oled96','向 128 × 64 显存写入棋盘图案，核对内核返回的点亮像素数。'],
  expander:['端口扩展','I²C · 0x20','pcf8574','写入端口锁存器并使用重复起始条件读回。'],
  spi:['SPI 模数转换','SPI · CS0','mcp3008','使用 spidev 读取通道 0，检查 12 位输入截取到 10 位后的结果。'],
  flash:['串行闪存','SPI · CS1','w25q','测试识别码、写使能、编程和读回。实验区为 4 KiB 易失内存。'],
  gpio:['开关输入','libgpiod','button','创建独立的 gpio-mockup 控制器，输入 0、1、0 并读取实际 GPIO 字符设备。'],
  can:['虚拟 CAN','SocketCAN','mcp2515','使用临时 vcan 网卡和两个 CAN_RAW 套接字，收发左右轮速与停止帧。'],
  alarm:['报警灯驱动','Platform','led','测试原有报警驱动的设备树绑定、阈值回差和无效输入。自动恢复初始状态。']
};
const labels=['ADC','X','Y','Z','气压','温度'];
const units=[' / 4095',' g',' g',' g',' hPa',' °C'];
const directory='~/projects/pilab_peripherals';
const button=(act,id,title,label='')=>`<button data-driver="${act}" aria-label="${title}" title="${title}">${icon(id)}${label?'<span>'+label+'</span>':''}</button>`;
export function driverLab({kind,url}){
  let mode=linuxDevices[kind]??'stream',ws,state='',timer,timeout,points=[],last=0;
  const dlg=document.createElement('dialog');
  dlg.className='io-lab';
  dlg.setAttribute('aria-label','Linux 外设实验');
  dlg.innerHTML=`<div class="io-wrap">
    <div class="io-top"><b>Linux 外设实验</b><code>ARM64</code>
      <div></div>${button('pick','parts','选择器件','选择器件')}${button('close','close','关闭')}</div>
    <div class="io-list">${Object.entries(tasks).map(([id,[name,bus,piece]])=>`<button data-mode="${id}">${tile(piece)}<span><b>${name}</b><small>${bus}</small></span></button>`).join('')}</div>
    <div class="io-body">
      <div class="io-intro"><div><small></small><h2></h2><p></p></div><div class="io-art"></div></div>
      <div class="io-actions">
        ${button('run','play','运行测试','运行测试')+button('stop','stop','停止采样','停止采样')}
        <span class="io-state" role="status"></span>
      </div>
      <div class="io-live">
        <div class="io-knob"><label for="io-raw">测试输入</label><input id="io-raw" type="range" min="0" max="4095" value="2048"><output>2048</output>
          <label><input type="checkbox"> 扫描</label></div>
        <div class="io-readings">${labels.map((s,i)=>`<div><small>${s}</small><b data-ch="${i}">—</b></div>`).join('')}</div>
        <canvas aria-label="内核采样趋势"></canvas>
      </div>
      <div class="io-log-header"><b>运行输出</b><code></code><div></div>${button('csv','down','导出采样','CSV')+button('copy','copy','复制命令','复制命令')}</div>
      <pre class="io-log" tabindex="0" role="log"></pre>
      <p class="io-note">驱动在树莓派内核中运行。外设为内存模型，只覆盖实验所需的寄存器和命令。停止或关闭实验后卸载临时设备。</p>
    </div>
  </div>`;
  const $=s=>dlg.querySelector(s),btn=k=>$('[data-driver="'+k+'"]'),range=$('#io-raw'),sweep=$('[type=checkbox]'),log=$('pre'),plot=$('canvas');
  const busy=()=>['running','stop','live'].includes(state);
  function status(next,message){
    state=next;
    btn('run').disabled=!url||busy();btn('pick').disabled=busy();
    btn('stop').hidden=mode!=='stream'||!busy();btn('stop').disabled=state==='stop';
    for(const el of dlg.querySelectorAll('[data-mode]'))el.disabled=busy();
    $('.io-state').textContent=message;$('.io-state').dataset.status=next;
    range.disabled=sweep.disabled=state!=='live';
    if(state!=='live'){clearInterval(timer);sweep.checked=false;}
    if(!busy())clearTimeout(timeout);
  }
  function append(line,bad=false){
    const row=document.createElement('div');
    row.textContent=line;row.className=bad||/^FAIL/.test(line)?'bad':/^PASS/.test(line)?'pass':'';
    log.append(row);if(log.childNodes.length>350)log.firstChild.remove();
    log.scrollTop=log.scrollHeight;
  }
  function graph(){
    if(!plot.clientWidth||!plot.clientHeight)return;
    const w=plot.clientWidth,h=plot.clientHeight,dpr=Math.min(devicePixelRatio,2);
    plot.width=w*dpr;plot.height=h*dpr;
    const ctx=plot.getContext('2d');ctx.scale(dpr,dpr);
    ctx.lineWidth=1;ctx.strokeStyle='#dce4f3';ctx.beginPath();
    for(let i=1;i<4;i++){ctx.moveTo(0,h*i/4);ctx.lineTo(w,h*i/4);}
    for(let i=1;i<16;i++){ctx.moveTo(w*i/16,0);ctx.lineTo(w*i/16,h);}
    ctx.stroke();if(!points.length)return;
    const slice=points.slice(-100);
    ctx.lineWidth=2.1;ctx.strokeStyle='#245fe5';ctx.beginPath();
    slice.forEach((p,i)=>ctx.lineTo(w-5-(slice.length-1-i)*(w-10)/99,h-5-(h-10)*p[1]/4095));
    ctx.stroke();ctx.beginPath();ctx.fillStyle='#245fe5';ctx.arc(w-5,h-5-(h-10)*slice.at(-1)[1]/4095,3.7,0,2*Math.PI);ctx.fill();
  }
  const observer=new ResizeObserver(graph);observer.observe(plot);
  function sample(values){
    if(values.length!==6||!values.every(Number.isFinite))return;
    const now=Date.now();
    points.push([now,...values]);if(points.length>36000)points.shift();
    values.forEach((v,i)=>{
      const text=i===0?v:i<4?(v/16384).toFixed(3):(v/100).toFixed(2);
      $('[data-ch="'+i+'"]').textContent=text+units[i];
    });
    if(now-last>750){append('IIO  '+values.join('  '));last=now;}
    btn('csv').disabled=false;graph();
  }
  function send(n){
    $('.io-knob output').textContent=String(n);
    if(state==='live'&&ws?.readyState===1)ws.send(JSON.stringify({action:'sample',raw:n}));
  }
  const command=()=>mode==='alarm'?'cd ~/projects/pilab_alarm && sudo bash test.sh':
    'cd '+directory+' && make -j2 && sudo bash test.sh '+(mode==='stream'?'hold':mode);
  function show(key){
    mode=key;
    const [name,bus,piece,desc]=tasks[key];
    for(const b of dlg.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(key===b.dataset.mode));
    $('.io-intro small').textContent=bus;$('.io-intro h2').textContent=name;$('.io-intro p').textContent=desc;
    $('.io-art').innerHTML=tile(piece);
    $('.io-live').hidden=btn('csv').hidden=key!=='stream';
    btn('run').querySelector('span').textContent=key==='stream'?'开始采样':'运行测试';
    btn('csv').disabled=!points.length;
    $('.io-log-header code').textContent=key==='alarm'?'~/projects/pilab_alarm':directory;
    log.replaceChildren();append('$ '+command());
    status('idle',url?'就绪':'请从启动实验室.cmd 打开。');
    $('.io-body').scrollTop=0;
  }
  function disconnect(){
    clearInterval(timer);clearTimeout(timeout);
    if(ws?.readyState===1)ws.send(JSON.stringify({action:'stop'}));
    ws?.close();ws=null;
  }
  function run(){
    if(!url||busy())return;
    disconnect();log.replaceChildren();
    if(mode==='stream'){points=[];btn('csv').disabled=true;graph();}
    append('$ '+(mode==='stream'?command().replace(/hold$/,'stream'):command()));
    status('running','正在启动实验…');
    const socket=ws=new WebSocket(url);
    timeout=setTimeout(()=>{disconnect();status('error','启动超时，请检查终端');},150000);
    socket.onopen=()=>socket.send(JSON.stringify({action:'start',mode}));
    socket.onmessage=({data})=>{
      if(ws!==socket)return;
      const message=JSON.parse(data);
      if(message.error){append(message.error,true);disconnect();status('error','实验未启动');}
      else if(message.line)append(message.line,message.stderr);
      else if(message.done){disconnect();status(message.ok?'ok':'error',message.ok?(mode==='stream'?'已停止':'测试通过'):'测试失败');}
      else if(message.ready&&state!=='stop'){
        clearTimeout(timeout);
        status('live','内核采样中');send(range.valueAsNumber);
      }else if(message.sample)sample(message.sample);
    };
    socket.onclose=()=>{if(ws===socket){ws=null;status('error','连接已断开');}};
  }
  range.oninput=()=>{clearInterval(timer);sweep.checked=false;send(range.valueAsNumber);};
  sweep.onchange=()=>{
    clearInterval(timer);
    if(sweep.checked)timer=setInterval(()=>{range.value=Math.round(2047+1850*Math.sin(performance.now()*.0021));send(range.valueAsNumber);},140);
  };
  btn('run').onclick=run;
  btn('stop').onclick=()=>{
    if(ws?.readyState!==1){disconnect();status('idle','已停止');return;}
    status('stop','正在释放设备…');ws.send(JSON.stringify({action:'stop'}));
  };
  btn('csv').onclick=()=>{
    if(!points.length)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['unix_ms,adc_raw,x_raw,y_raw,z_raw,pressure_Pa,temp_centi_C\n',points.map(p=>p.join(',')).join('\n'),'\n'],{type:'text/csv'}));
    a.download='PiLab-IIO.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4500);
  };
  btn('copy').onclick=async()=>{try{await navigator.clipboard.writeText(command());append('已复制终端命令');}catch{append(command());}};
  btn('pick').onclick=()=>choose({mode:'linux',onAdd:k=>show(linuxDevices[k])});
  btn('close').onclick=()=>dlg.close();
  dlg.addEventListener('close',()=>{disconnect();observer.disconnect();dlg.remove();},{once:true});
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  for(const b of dlg.querySelectorAll('[data-mode]'))b.onclick=()=>show(b.dataset.mode);
  (document.fullscreenElement||document.body).append(dlg);dlg.showModal();show(mode);
}
