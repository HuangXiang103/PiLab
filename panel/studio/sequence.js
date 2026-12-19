import {icon,escape} from './ui.js';
import {t} from '../i18n/locale.js';

const {abs,min,max,sign,PI,cos,sin}=Math;
const rad=PI/180,clamp=(v,a,b)=>max(a,min(b,v));
const round=n=>+n.toFixed(2);
const maxSteps=48;

// Only offer operations that can be represented by the current assembly.
// A part identifier binds a step to a physical joint even when another part is deleted.
export function operations(machine){
  const spec=machine.spec,list=new Map();
  function add(op,name,unit,lo,hi,initial,help,extra={}){
    list.set(op,{op,name,unit,lo,hi,initial,help,...extra});
  }
  if(spec.type==='air')add('height','飞行高度','mm',0,3000,1000,'相对地面高度，设为 0 可降落。');
  if(spec.vmax>0){
    add('drive','直行','mm',-10000,10000,400,'前进为正，后退为负。');
    add('turn',spec.type==='ack'?'弧线转向':'转向','°',-720,720,90,
      spec.type==='ack'?'阿克曼底盘会沿圆弧前进，正值左转。':'左转为正，右转为负，支持多圈。');
    if(['omni','air'].includes(spec.type))add('slide','横移','mm',-10000,10000,300,'左移为正，右移为负。');
    if(machine.lasers.length)add('laser','激光靠近','mm',200,10000,600,'向前行驶到指定雷达读数，测距起点为雷达。');
    if(machine.sonars.length)add('sonar','超声靠近','mm',200,4000,550,'向前行驶到指定超声波读数，需将探头朝前安装。');
  }
  for(const j of machine.joints.filter(v=>!v.passive)){
    const linear=j.unit==='m',factor=linear?1000:1/rad,unit=linear?'mm':'°';
    const lo=Math.ceil(j.min*factor*100)/100,hi=Math.floor(j.max*factor*100)/100;
    const range=j.max-j.min,target=j.home>j.min+range/2?j.home-.18*range:j.home+.18*range;
    add(j.key,j.title,unit,lo,hi,clamp(round(target*factor),lo,hi),
      '目标位置 '+lo+' 至 '+hi+' '+unit+'，初始值 '+round(j.home*factor)+'。',{joint:j,factor});
  }
  add('wait','等待','s',.1,120,1,'使用仿真时间，暂停不计时。');
  return list;
}

function example(ops){
  const result=[];
  const put=(op,value)=>{if(ops.has(op))result.push({op,value:value??ops.get(op).initial});};
  const joint=[...ops.values()].find(o=>o.joint);
  if(ops.has('height')){
    put('height',800);put('drive',400);put('slide',300);put('wait',1);put('height',0);
  }else if(ops.has('drive')){
    put('drive',400);put('turn',90);put('drive',300);
    if(ops.has('slide'))put('slide',-200);
  }else if(joint){
    put(joint.op);put('wait',.5);put(joint.op,round(joint.joint.home*joint.factor));
  }else put('wait');
  return result;
}

export function createProgram(panel,doc,rig,actions){
  const ops=operations(rig),steps=doc.program??example(ops);
  let running=false,paused=false,index=0,current=null;
  panel.innerHTML=`<div class="sim-row"><strong>动作编排</strong><span data-seq="count"></span></div>
    <div class="seq-steps" data-seq="list"></div>
    <div class="seq-toolbar">
      <button data-seq="add" class="ws-outline">${icon('new')}添加动作</button>
      <button data-seq="example">示例</button>
      <button data-seq="clear">清空</button>
    </div>
    <p data-seq="hint" role="status"></p>
    <div class="sim-actions seq-go">
      <button data-seq="run" class="ws-primary"></button>
      <button data-seq="stop" class="ws-outline" disabled>停止</button>
    </div>
    <button class="ws-outline" data-seq="ros">${icon('terminal')}把命令填入 Linux 终端</button>
    <p data-seq="note">编辑会随项目保存。实测请先连接 ROS 2，再把命令填入空闲终端，按回车执行。</p>`;
  const q=k=>panel.querySelector('[data-seq="'+k+'"]'),list=q('list');
  const opts=[...ops.values()].map(o=>`<option value="${escape(o.op)}">${escape(o.name)}</option>`).join('');
  function hint(text,bad=false){q('hint').textContent=text;q('hint').classList.toggle('bad',bad);}
  function valid(){
    return steps.length&&steps.every(s=>{
      const o=ops.get(s.op);
      return o&&Number.isFinite(s.value)&&s.value>=o.lo&&s.value<=o.hi;
    });
  }
  function buttons(){
    const allow=!!valid();
    q('count').textContent=running?(index+1)+' / '+steps.length:steps.length+' 步';
    q('run').innerHTML=running&&!paused?'暂停':icon('play')+(paused?'继续':'运行程序');
    q('run').disabled=!allow;q('stop').disabled=!running;
    q('add').disabled=running||steps.length>=maxSteps;
    q('example').disabled=running;q('clear').disabled=running||!steps.length;q('ros').disabled=running||!allow;
    for(const row of list.children)row.disabled=running;
  }
  function show(active=-1){
    list.innerHTML='';
    for(const [i,s] of steps.entries()){
      const o=ops.get(s.op),row=document.createElement('fieldset');
      row.className='seq-line';row.dataset.step=i;
      row.innerHTML=`<span>${i+1}</span><select aria-label="第 ${i+1} 步动作">${opts}</select>
        <input aria-label="第 ${i+1} 步目标值" type="number" step="any" value="${s.value}">
        <i>${o?.unit||'—'}</i><button title="上移一步" data-edit="up" ${i?'':'disabled'}>${icon('enter')}</button>
        <button title="删除这一步" data-edit="remove">${icon('close')}</button>`;
      const select=row.querySelector('select'),input=row.querySelector('input');
      if(o){
        select.value=s.op;input.min=o.lo;input.max=o.hi;input.title=select.title=o.help;
        row.classList.toggle('invalid',s.value<o.lo||s.value>o.hi);
      }else{
        select.add(new Option('部件已移除',s.op,true,true));row.classList.add('invalid');input.disabled=true;
      }
      row.onfocusin=()=>{if(!running)hint(o?.help||'部件或驱动方式已改变，请重新选择动作。',!o);};
      select.onchange=()=>{const next=ops.get(select.value);steps[i]={op:next.op,value:next.initial};edit(i);};
      input.onchange=()=>{
        const n=input.valueAsNumber;
        if(!Number.isFinite(n)){input.value=s.value;return;}
        s.value=round(clamp(n,o.lo,o.hi));input.value=s.value;row.classList.remove('invalid');
        save();buttons();hint(s.value===n?o.help:'已调整为 '+s.value+' '+o.unit+'。'+o.help);
      };
      row.querySelector('[data-edit=up]').onclick=()=>{
        if(i){steps.splice(i-1,0,...steps.splice(i,1));edit(i-1);}
      };
      row.querySelector('[data-edit=remove]').onclick=()=>{steps.splice(i,1);edit();};
      list.append(row);
    }
    if(active>=0)list.children[active]?.querySelector('input')?.focus({preventScroll:true});
    list.children[active]?.scrollIntoView({block:'nearest'});
    if(!steps.length)hint('点击「添加动作」选择第一步。');
    else if(!valid())hint('请修改标红的动作。装配改变后，原有部件可能已被移除或超出行程。',true);
    else hint(ops.get(steps[active>=0?active:0].op).help);
    buttons();
  }
  function save(){doc.program=steps;actions.save(steps);}
  function edit(i=-1){save();show(i);}
  function paint(){
    [...list.children].forEach((row,i)=>{
      row.classList.toggle('current',i===index&&running);
      row.classList.toggle('finished',i<index);
    });
    if(!panel.hidden&&running)list.children[index]?.scrollIntoView({block:'nearest'});
    buttons();
  }
  q('add').onclick=()=>{
    if(steps.length>=maxSteps)return;
    const first=ops.values().next().value;
    steps.push({op:first.op,value:first.initial});edit(steps.length-1);
  };
  q('clear').onclick=()=>{if(confirm(t('清空当前机器人的动作程序？'))){steps.length=0;edit();}};
  q('example').onclick=()=>{
    if(steps.length&&!confirm(t('使用当前机器人示例替换所有动作？')))return;
    steps.splice(0,steps.length,...example(ops));edit();
  };
  q('run').onclick=()=>{
    if(!valid())return;
    if(running){
      paused=!paused;
      if(paused)actions.idle();
      hint(paused?'程序已暂停。':'程序继续运行。');buttons();return;
    }
    actions.prepare();running=true;index=0;paused=false;current=null;
    save();paint();
  };
  q('stop').onclick=()=>stop('程序已停止。');
  q('ros').onclick=async()=>{
    if(!valid()||running)return;
    // Serialize only generated names and numbers, never model names or source text.
    const words=steps.map(s=>{
      const {joint}=ops.get(s.op);
      let name=joint?(joint.unit==='m'?'linear:':'angle:')+joint.name:s.op;
      if(s.op==='turn'&&rig.spec.type==='ack')name='arc:'+round(rig.wheelbase/Math.tan(.52));
      return name+'='+s.value;
    });
    if(!words.every(word=>/^[a-zA-Z0-9_.:]+=-?\d+(\.\d+)?$/.test(word))){
      hint('动作名称或数值无法转换成终端参数。',true);return;
    }
    const command='pilab-ros python3 /projects/ros/play.py '+words.join(' ');
    if(command.length>3500){hint('命令太长，请缩短程序。',true);return;}
    save();const result=await actions.prepareShell(command);
    hint(result.text,!result.ok);
  };
  function stop(message='动作程序已停止。',error=false){
    if(!running)return;
    running=paused=false;current=null;actions.idle();paint();hint(message,error);
  }
  function next(){
    index++;current=null;
    if(index===steps.length)stop('程序执行完成，共 '+index+' 步。');
    else paint();
  }
  function tick(s){
    if(!running||paused)return {};
    const {op,value}=steps[index],o=ops.get(op),dt=max(.000001,s.dt);
    if(!current){
      current={x:s.x,z:s.z,yaw:s.yaw,turned:0,t:0,start:o.joint?.value,stall:0,left:Infinity};
      hint('第 '+(index+1)+' 步  ·  '+o.name+'  '+value+' '+o.unit);
    }
    const c=current;
    c.t+=dt;
    if(op==='wait'){
      if(c.t>=value)next();
      return {};
    }
    if(o.joint){
      const target=value/o.factor,span=abs(c.start-target);
      const fraction=min(1,c.t/max(.25,span/(o.joint.unit==='m' ? .105 : 1.15)));
      o.joint.set(c.start+(target-c.start)*fraction*fraction*(3-2*fraction));
      if(fraction>=1)next();
      return {manual:true};
    }
    if(rig.spec.type==='air'&&op!=='height'&&s.h<.035){
      stop('先设置大于 35 mm 的飞行高度。',true);return {};
    }
    const dx=s.x-c.x,dz=s.z-c.z,turn=op==='turn',sensor=op==='laser'||op==='sonar';
    c.turned+=Math.atan2(sin(s.yaw-c.yaw),cos(s.yaw-c.yaw));c.yaw=s.yaw;
    const units=turn?value*rad:value*.001;
    let error=units;
    if(op==='height')error-=s.h;
    if(op==='drive')error-=dx*sin(c.yaw)+dz*cos(c.yaw);
    if(op==='slide')error-=dx*cos(c.yaw)-dz*sin(c.yaw);
    if(turn)error-=c.turned;
    if(sensor){
      const d=s[op];
      if(!Number.isFinite(d)){
        if(c.t>1)stop('当前没有有效测距，请检查传感器。',true);
        return {};
      }
      error=d-units;
    }
    const margin=turn ? .003 : sensor ? .012 : .001;
    if(abs(error)<=margin||(sensor&&error<0)||(turn&&Math.sign(error)!==Math.sign(units))){
      next();return {};
    }
    if(abs(error)<c.left-.0001){c.stall=0;c.left=abs(error);}
    else c.stall+=dt;
    if(s.collision&&(!turn||rig.spec.type==='ack')||c.stall>2.5||c.t>240){
      stop('第 '+(index+1)+' 步无法前进，已停车。请检查障碍物、限速和机构。',true);return {};
    }
    const speed=sign(error)*min(abs(error)/dt,max(.035,abs(error)*3));
    if(turn){
      const arc=rig.spec.type==='ack'?rig.wheelbase/Math.tan(.52):0;
      const w=sign(speed)*min(abs(speed),rig.wmax*.62,arc?s.vmax/arc:Infinity);
      return {w,v:abs(w)*arc};
    }
    if(op==='height')return {vertical:clamp(speed,-.55,.55)};
    const v=clamp(speed,-s.vmax,s.vmax);
    return op==='slide'?{lateral:v}:{v};
  }
  show();
  return {tick,stop,get active(){return running;},get paused(){return paused;}};
}
