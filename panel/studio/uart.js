import {profiles,port,engine} from '../library/controller.js';

const clamp=(a,min,max)=>Math.min(max,Math.max(min,a));
// Input is a virtual drive request. Nothing passes to the wheels until the MCU
// returns an actual serial reply. A late reply cannot move a stopped vehicle.
export function serialDrive(slot,url,doc,rig,notify){
  const installed=[...new Set(doc.parts.filter(p=>Object.hasOwn(profiles,p.kind)).map(p=>p.kind))];
  const capable=['diff','track'].includes(rig.spec.type)&&installed.length>0;
  let ws=null,ready=false,stamp=-Infinity,last=-Infinity,left=0,right=0,waiting=false;
  const present=rig.lasers.length||rig.sonars.length;
  const span=Math.max(20,rig.spec.width);
  const enabled=capable&&!!url;
  const render=()=>{
    slot.innerHTML=`<div class="sim-row"><strong>单片机固件联调</strong><span data-uart="engine">${installed.length?engine(installed[0]):'—'}</span></div>
      <select aria-label="安装的单片机" ${installed.length?'':'disabled'}>
        ${installed.map(k=>`<option value="${k}">${profiles[k].name}</option>`).join('')||'<option>未安装单片机</option>'}
      </select>
      <button data-uart="switch" class="ws-outline" ${enabled?'':'disabled'}>启动固件</button>
      <p data-uart="status">${!installed.length?'请先添加可运行固件的主控板。':!capable?'轮速联调支持差速或履带底盘。':!url?'请从启动实验室.cmd 打开。':'启动虚拟芯片，按 WASD 测试轮速。'}</p>
      <label><input type="checkbox" data-uart="assist" ${present?'checked':'disabled'}> 使用前向测距限速</label>
      <div class="uart-log"><b data-uart="port">${installed.length?port(installed[0]):'UART'}</b><code data-uart="out">等待启动</code><code data-uart="in">—</code></div>
      <p>固件根据测距和目标轮速返回电机指令，范围为 ±200 mm/s。${present?'距障碍物 480 mm 内开始减速，180 mm 内停止前进。':'安装激光雷达或超声波后可启用限速。'}</p>`;
  };
  render();
  const q=k=>slot.querySelector('[data-uart="'+k+'"]');
  const select=slot.querySelector('select');
  select.onchange=()=>{q('port').textContent=port(select.value);q('engine').textContent=engine(select.value);};
  function send(line){
    if(!ready||ws?.readyState!==1)return;
    ws.send(JSON.stringify({action:'input',line}));q('out').textContent='TX   '+line;
  }
  function reset(){
    stamp=last=-Infinity;left=right=0;waiting=false;
  }
  function close(note='固件已停止，已恢复直接控制'){
    const sock=ws;
    if(sock?.readyState===1){send('drive 0 0');sock.send(JSON.stringify({action:'stop'}));}
    ws=null;ready=false;reset();sock?.close();
    q('switch').textContent='启动固件';select.disabled=!installed.length;
    q('status').textContent=note;
    if(sock)notify(false);
  }
  function stop(){
    reset();
    if(ready)send('drive 0 0');
  }
  q('switch').onclick=()=>{
    if(ws){close();return;}
    if(!enabled)return;
    q('status').textContent='正在启动虚拟芯片…';select.disabled=true;
    q('switch').textContent='停止固件';
    const socket=ws=new WebSocket(url);
    notify(true);
    socket.onopen=()=>socket.send(JSON.stringify({action:'run',profile:select.value}));
    socket.onclose=()=>{if(socket===ws)close('固件连接中断，已停车。');};
    socket.onmessage=({data})=>{
      if(socket!==ws)return;
      const reply=JSON.parse(data);
      if(reply.status==='running'){ready=true;q('status').textContent='固件已启动 · 按 WASD 或使用驾驶面板';notify(true);}
      if(reply.status==='error'||reply.status==='stopped'){close(reply.message||'已停止');return;}
      if(!reply.line||!waiting)return;
      const match=reply.line.match(/^(?:MOTOR|GUARD \d+ \d+) (-?\d+) (-?\d+)$/);
      if(match){
        const a=Number(match[1]),b=Number(match[2]);
        if([a,b].every(v=>Math.abs(v)<=200)){
          left=a;right=b;waiting=false;stamp=performance.now();
          q('in').textContent='RX   '+reply.line;
        }
      }else if(reply.line.startsWith('ERR')){
        q('in').textContent='RX   '+reply.line;reset();
        q('status').textContent='固件未接受指令，请重新编译或关闭测距限速。';
      }
    };
  };
  function request(v,w,clearance,now){
    if(!ws)return [v,w];
    if(!ready)return [0,0];
    const L=v*1000-w*span/2,R=v*1000+w*span/2;
    const scale=Math.max(1,Math.abs(L)/200,Math.abs(R)/200);
    const cmd=[Math.round(L/scale),Math.round(R/scale)];
    if(!v&&!w){left=right=0;stamp=-Infinity;}
    if(now-last>=105 && (!waiting||now-last>=500)){
      last=now;waiting=true;
      const guard=q('assist').checked;
      const d=Number.isFinite(clearance)?clamp(Math.round(clearance*1000),0,12000):0;
      send((guard?'guard '+d:'drive')+' '+cmd.join(' '));
    }
    if(now-stamp>430||(!v&&!w))return [0,0];
    return [(left+right)/2000,(right-left)/span];
  }
  return {close,stop,request,installed:!!installed.length,get running(){return !!ws;},get ready(){return ready;}};
}
