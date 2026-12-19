import {Vector3} from 'three';
import {icon,escape} from './ui.js';
import {cleanName,saveBlob} from './projects.js';
import {maxAxes,maxPoses,copyPoses,recording,restoreFrames,interpolate} from './poses.js';
import {t} from '../i18n/locale.js';

const btn=(id,name,symbol='',text='',cls='')=>`<button type="button" data-pose="${id}" title="${name}" aria-label="${name}" class="${cls}">${symbol?icon(symbol):''}${text}</button>`;
const decimal=n=>+n.toFixed(2);
const degrees=180/Math.PI;
const drawControl=arms=>`
  ${arms.length?`<details class="pose-ik" data-pose="ik">
    <summary>${icon('center')}<b>夹爪定位</b><small>IK · mm</small>${icon('down')}</summary>
    <div class="pose-body">
      <select aria-label="选择机械臂" data-pose="arm" ${arms.length===1?'hidden':''}>
      ${arms.map((a,i)=>`<option value="${i}">${i+1} · ${escape(a.part.name)}</option>`).join('')}</select>
      <div class="pose-fields">
        ${['X','Y','Z','夹爪 °'].map((label,i)=>`<label>${label}<input type="number" step="any" data-pose="axis${i}" value="${[0,150,310,36][i]}"></label>`).join('')}
      </div>
      <div class="pose-buttons">${btn('read','读取夹爪位置','','读取位置')+btn('apply','移动到目标坐标','center','移动到目标','ws-outline')}</div>
      <p data-pose="ikTip" role="status">机械臂局部坐标，Y 轴向上。夹爪保持朝下。</p>
    </div>
  </details>`:''}
  <details data-pose="panel">
    <summary>${icon('joint')}<b>姿态示教</b><small data-pose="count" data-verbatim></small>${icon('down')}</summary>
    <div class="pose-body">
      <div class="pose-buttons">${btn('capture','记录当前全部关节','new','记录姿态','ws-primary')}
        ${btn('replace','更新选中帧','save')+btn('load','导入姿态文件','import')+btn('download','导出姿态文件','export')}
        <input type="file" data-pose="file" accept=".json" hidden>
      </div>
      <div data-pose="rail" class="pose-rail"></div>
      <div class="pose-edit" data-pose="edit">
        <label>时长 / s<input aria-label="姿态过渡时长" data-pose="time" type="number" min="0.2" max="30" step="0.1" value="1"></label>
        ${btn('earlier','向前移动一帧','back')+btn('later','向后移动一帧','right')+btn('remove','删除选中帧','trash')}
      </div>
      <div class="pose-buttons">
        ${btn('play','播放多关节动作','play','回放','ws-outline')+btn('stop','停止姿态回放','stop')+btn('ros','在树莓派上运行姿态序列','','ROS 2')}
        ${btn('clear','清空姿态序列','reset')}
      </div>
      <div class="pose-meter" hidden data-pose="meter"><span></span></div>
      <p data-pose="tip" role="status"></p>
    </div>
  </details>`;

// Keep time on the simulation clock so a hidden page cannot advance a motion.
// A ROS replay uses the guest's monotonic clock and requires joint feedback.
export function createTeaching(host,doc,machine,{prepare,change,save,url,connected}){
  const axes=machine.joints.filter(j=>!j.passive),arms=machine.art;
  const current=()=>axes.map(a=>a.value);
  let frames=[],index=-1,incompatible='',state=null;
  host.hidden=!axes.length;
  host.innerHTML=drawControl(arms);
  const q=id=>host.querySelector('[data-pose="'+id+'"]'),rail=q('rail');
  const tip=(message,bad=false,el=q('tip'))=>{
    el.textContent=message;el.classList.toggle('bad',bad);
  };
  const capture=()=>({time:index>=0?frames[index].time:1,q:current()});
  const commit=()=>{
    doc.poses=recording(axes,frames);save(doc.poses);
    draw();tip(frames.length?'姿态已保存到项目。':'调节关节后记录姿态，回放时所有轴同步运动。');
  };
  const select=i=>{
    index=i;
    [...rail.children].forEach((el,n)=>el.setAttribute('aria-pressed',String(i===n)));
    const button=rail.children[i];
    if(button){
      if(button.offsetLeft<rail.scrollLeft)rail.scrollLeft=button.offsetLeft;
      if(button.offsetLeft+button.offsetWidth>rail.scrollLeft+rail.clientWidth)
        rail.scrollLeft=button.offsetLeft+button.offsetWidth-rail.clientWidth;
      q('time').value=frames[i].time;
    }
  };
  function controls(){
    const busy=!!state,valid=!incompatible&&axes.length<=maxAxes,empty=frames.length===0;
    q('count').textContent=(incompatible?'!':frames.length+' / '+maxPoses+' · '+decimal(frames.reduce((n,f)=>n+f.time,0))+' s');
    q('edit').hidden=rail.hidden=empty;
    q('meter').hidden=!busy;
    q('capture').disabled=busy||!valid||frames.length>=maxPoses;
    q('replace').disabled=busy||empty||!valid;
    q('clear').disabled=busy||(!incompatible&&empty);
    q('load').disabled=busy||axes.length>maxAxes;
    q('download').disabled=!doc.poses;
    q('time').disabled=q('remove').disabled=q('play').disabled=q('ros').disabled=busy||empty;
    q('stop').disabled=!busy;
    q('earlier').disabled=busy||index<=0;
    q('later').disabled=busy||index+1>=frames.length;
    for(const el of rail.children)el.disabled=busy;
    if(arms.length)q('apply').disabled=busy;
  }
  function draw(){
    rail.replaceChildren();
    frames.forEach((frame,i)=>{
      const b=document.createElement('button');b.type='button';b.dataset.frame=i;
      b.textContent=String(i+1).padStart(2,'0');b.title=b.textContent+' · '+decimal(frame.time)+' s';
      b.onclick=()=>{prepare();apply(frame.q);select(i);controls();tip('已载入选中帧。调节关节后可更新此帧。');};
      rail.append(b);
    });
    select(index);controls();
  }
  function apply(values){
    axes.forEach((j,i)=>j.set(values[i]));
  }
  function stop(message='已停止姿态回放。',bad=false){
    if(!state)return;
    const {socket,timer}=state;
    state=null;if(timer)clearTimeout(timer);socket?.close();
    controls();tip(message,bad);
  }
  function captureFrame(replace){
    if(incompatible||state||(!replace&&frames.length>=maxPoses))return;
    const next=capture();
    try{recording(axes,[next]);}catch(e){return tip(e.message,true);}
    prepare();
    if(replace)frames[index]=next;
    else{frames.push(next);index=frames.length-1;}
    commit();
  }
  q('capture').onclick=()=>captureFrame(false);
  q('replace').onclick=()=>captureFrame(true);
  q('time').onchange=()=>{
    const value=q('time').valueAsNumber;
    if(Number.isFinite(value))frames[index].time=decimal(Math.max(.2,Math.min(30,value)));
    commit();
  };
  for(const [key,delta] of [['earlier',-1],['later',1]])q(key).onclick=()=>{
    const [entry]=frames.splice(index,1);index+=delta;frames.splice(index,0,entry);commit();
  };
  q('remove').onclick=()=>{frames.splice(index,1);index=Math.min(index,frames.length-1);commit();};
  q('clear').onclick=()=>{
    if(!confirm(t('清空本项目的所有示教帧？')))return;
    frames=[];index=-1;incompatible='';commit();
  };
  q('load').onclick=()=>q('file').click();
  q('file').onchange=async()=>{
    const file=q('file').files[0];q('file').value='';
    if(!file||state)return;
    try{
      if(file.size>65536)throw Error('姿态文件不能超过 64 KiB。');
      const values=restoreFrames(JSON.parse(await file.text()),axes,true);
      if(!host.contains(rail)||state||doc.poses&&!confirm(t('用导入的序列替换已有示教帧？')))return;
      frames=values;incompatible='';index=0;commit();
    }catch(e){tip(e instanceof SyntaxError?'无法解析姿态文件。':e.message,true);}
  };
  q('download').onclick=()=>{
    const data=copyPoses(doc.poses,true);
    saveBlob(new Blob([JSON.stringify(data)],{type:'application/json'}),cleanName(doc.name)+'.poses.json');
  };
  function meter(i,u=0){q('meter').firstChild.style.transform='scaleX('+((i+u)/frames.length)+')';}
  q('play').onclick=()=>{
    prepare();state={mode:'local',from:current(),elapsed:0};select(0);controls();meter(0);
    tip('正在同步回放各关节。');
  };
  function tick(dt){
    if(state?.mode!=='local')return;
    state.elapsed+=dt;
    while(state.elapsed>=frames[index].time){
      const frame=frames[index];apply(frame.q);
      if(index+1===frames.length)return stop('姿态回放完成。');
      state.elapsed-=frame.time;state.from=frame.q;select(index+1);
    }
    const u=state.elapsed/frames[index].time;
    apply(interpolate(state.from,frames[index].q,u));meter(index,u);
  }
  q('stop').onclick=()=>stop();
  q('ros').onclick=()=>{
    if(!url||!connected())return tip('请先连接 ROS 2，再运行示教序列。',true);
    if(axes.some(a=>machine.joints.indexOf(a)>=64))return tip('ROS 2 只传输前 64 个关节。',true);
    prepare();const socket=new WebSocket(url);
    state={mode:'ros',socket};select(0);controls();meter(0);tip('正在等待树莓派上的姿态节点…');
    const valid=()=>state?.socket===socket;
    const fail=()=>{if(valid())stop('姿态节点已断开。请检查 ROS 2 和 teach.py。',true);};
    const watch=()=>{clearTimeout(state.timer);state.timer=setTimeout(fail,45000);};
    watch();
    socket.onopen=()=>{if(valid())socket.send(JSON.stringify(copyPoses(doc.poses,true)));};
    socket.onclose=socket.onerror=fail;
    socket.onmessage=({data})=>{
      if(!valid())return;
      let reply;try{reply=JSON.parse(data);}catch{return fail();}
      if(reply.done)return stop('ROS 2 已完成回放并确认关节反馈。');
      if(reply.error)return stop(reply.error==='limit'?'关节未到达目标，请检查行程。':
        reply.error==='feedback'?'没有收到对应的关节反馈。':'姿态节点无法运行，请检查项目和关节配置。',true);
      if(!Number.isInteger(reply.step)||!frames[reply.step])return fail();
      select(reply.step);meter(index);watch();tip('树莓派正在执行关节动作。');
    };
  };
  if(arms.length){
    const arm=()=>arms[+q('arm').value];
    const fields=[0,1,2,3].map(i=>q('axis'+i));
    const feedback=(msg,bad=false)=>tip(msg,bad,q('ikTip'));
    const read=()=>{
      const a=arm();
      const [left,right]=a.jaws.map(j=>a.model.worldToLocal(j.localToWorld(new Vector3(0,30,0))));
      const xyz=left.lerp(right,.5).toArray().map((x,i)=>x*a.part.s[i]);
      [...xyz,a.axes[6].value*degrees].forEach((x,i)=>fields[i].value=decimal(x));
      feedback('机械臂局部坐标，Y 轴向上。夹爪保持朝下。');
    };
    q('arm').onchange=q('read').onclick=read;
    q('apply').onclick=()=>{
      const a=arm(),[x,y,z,g]=fields.map(field=>field.valueAsNumber),s=a.part.s;
      const result=a.solver.target(x/s[0],y/s[1],z/s[2],g/degrees);
      if(!result)return feedback('目标不可达。请检查坐标和夹爪角度。',true);
      prepare();result.forEach((v,i)=>a.axes[i].set(v));change();
      feedback('夹爪已定位。可点击「记录姿态」保存。');
    };
    read();
  }
  if(doc.poses){
    try{
      frames=restoreFrames(doc.poses,axes);index=0;
      // Rebind portable names after harmless edits to other assemblies.
      doc.poses=recording(axes,frames);
    }catch(e){incompatible=e.message;}
    q('panel').open=true;
  }
  draw();
  tip(incompatible||(axes.length>maxAxes?'示教最多支持 64 个活动关节。':'调节关节后记录姿态，回放时所有轴同步运动。'),!!incompatible||axes.length>maxAxes);
  return {get active(){return !!state;},get remote(){return state?.mode==='ros';},stop,tick};
}
