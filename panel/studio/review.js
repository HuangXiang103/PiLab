import {icon} from './ui.js';
import {places} from './world.js';

const {min,max,hypot}=Math;
const pretty=n=>Number.isFinite(n)?String(+n.toFixed(3)):'—';
const display=[
  [7,'前进速度','m/s'],[8,'横移速度','m/s'],[10,'转向角速度','rad/s'],[6,'航向','rad'],
  [5,'飞行高度','m'],[9,'垂直速度','m/s'],[11,'行驶距离','m'],[12,'接触制动','0/1'],
  [13,'超声波','m'],[14,'正前方激光','m'],[15,'前方余量','m'],[16,'目标水平位置','0–1'],[17,'目标垂直位置','0–1']
];

function chart(canvas,pairs,selected,xy,unit){
  const ratio=Math.min(window.devicePixelRatio||1,2);
  const width=Math.max(210,canvas.clientWidth),height=Math.max(150,canvas.clientHeight);
  canvas.width=width*ratio;canvas.height=height*ratio;
  const ctx=canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  const inset={x:48,y:22,w:width-68,h:height-57};
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const [x,y] of pairs){
    if(Number.isFinite(x)){x0=min(x,x0);x1=max(x,x1);}
    if(Number.isFinite(y)){y0=min(y,y0);y1=max(y,y1);}
  }
  if(!Number.isFinite(y0))return;
  if(xy){
    const scale=max(.0005,(x1-x0)/inset.w,(y1-y0)/inset.h)*1.18;
    const cx=(x0+x1)/2,cy=(y0+y1)/2;
    x0=cx-scale*inset.w/2;x1=cx+scale*inset.w/2;
    y0=cy-scale*inset.h/2;y1=cy+scale*inset.h/2;
  }else{
    x0=0;x1=max(x1,.1);
    const pad=max(.025,(y1-y0)*.1);
    y0-=pad;y1+=pad;
  }
  const sx=x=>inset.x+(x-x0)/(x1-x0)*inset.w,sy=y=>inset.y+inset.h-(y-y0)/(y1-y0)*inset.h;
  const dot=(x,y,r,c,bg='white')=>{
    ctx.beginPath();ctx.arc(sx(x),sy(y),r,0,Math.PI*2);
    ctx.fillStyle=c;ctx.fill();ctx.strokeStyle=bg;ctx.lineWidth=1.6;ctx.stroke();
  };
  const line=(x,y,u,v,c,w=1)=>{
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  };
  ctx.font='11px Consolas, monospace';ctx.fillStyle='#63728c';
  for(let i=0;i<=4;i++){
    const a=inset.x+inset.w*i/4,b=inset.y+inset.h*i/4;
    line(a,inset.y,a,inset.y+inset.h,'#e3e9f3');line(inset.x,b,inset.x+inset.w,b,'#e3e9f3');
    ctx.textAlign='center';ctx.fillText(pretty(x0+(x1-x0)*i/4),a,height-17);
    ctx.textAlign='right';ctx.fillText(pretty(y1-(y1-y0)*i/4),inset.x-7,b+4);
  }
  ctx.textAlign='left';ctx.fillText(xy?'Y / m':unit,7,12);
  ctx.textAlign='right';ctx.fillText(xy?'X / m':'t / s',width-2,height-3);
  let prev=null;
  ctx.lineJoin=ctx.lineCap='round';
  for(let i=0;i<pairs.length;i++){
    const p=pairs[i];
    if(!Number.isFinite(p[1])){prev=null;continue;}
    if(prev&&prev[2]===p[2]){
      const color=i>selected?'#acc2ea':p[3]?'#dd573c':xy?'#245cde':'#069379';
      line(sx(prev[0]),sy(prev[1]),sx(p[0]),sy(p[1]),color,2.25);
    }
    prev=p;
  }
  if(xy)dot(pairs[0][0],pairs[0][1],5,'#11a07a');
  const [x,y]=pairs[selected];
  if(!xy){
    ctx.setLineDash([4,3]);line(sx(x),inset.y,sx(x),inset.y+inset.h,'#55739a');ctx.setLineDash([]);
  }
  if(Number.isFinite(y))dot(x,y,5.5,'#f78129');
  return {sx,sy};
}

export function review(dialog,header,rows,download){
  const records=rows.map(r=>r.split(',').map(n=>n===''?NaN:Number(n))),keys=header.split(',');
  const xy=records.map(r=>[r[3],r[4],r[0],r[12]]);
  const names=display.filter(([i])=>records.some(r=>Number.isFinite(r[i])));
  for(const [i,key] of keys.entries())if(key.startsWith('joint_'))names.push([i,key.slice(6,key.lastIndexOf('_')),key.split('_').at(-1)]);
  if(records.some(r=>Number.isFinite(r.at(-36))))for(let n=0;n<36;n++)names.push([keys.length-36+n,'激光 '+n*10+'°','m']);
  const last=records.at(-1),top=records.reduce((n,r)=>max(n,hypot(r[7],r[8],r[9])),0);
  dialog.innerHTML=`<div class="ws-modal-head"><b>实验回看</b><button data-review="close" title="关闭回看">${icon('close')}</button></div>
    <div class="ws-modal-body">
      <div class="trace-metrics">${[['仿真时长',last[2].toFixed(2)+' s'],['累计路程',last[11].toFixed(3)+' m'],
        ['最大速度',top.toFixed(3)+' m/s'],['采样数',records.length+' 帧']].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
      <div class="trace-panels">
        <section><div><strong>平面轨迹</strong><small data-review="where"></small></div><canvas aria-label="轨迹平面图" data-review="xy"></canvas></section>
        <section><div><select aria-label="回看信号" data-review="channel"></select>
            <small data-review="reading"></small></div><canvas aria-label="信号时间曲线" data-review="wave"></canvas></section>
      </div>
      <div class="trace-bottom"><button data-review="play" class="ws-outline">回放</button>
        <input data-review="seek" aria-label="选择采样时刻" type="range" step="1" min="0" max="${records.length-1}" value="${records.length-1}">
        <b data-review="time"></b><button data-review="save" class="ws-primary">${icon('export')}下载 CSV</button>
      </div>
      <p class="ws-help">拖动时间轴，或点击曲线跳到对应样本。橙点为当前帧。回放只查看历史数据，不发送控制指令。</p>
    </div>`;
  const get=k=>dialog.querySelector('[data-review="'+k+'"]'),seek=get('seek'),select=get('channel'),play=get('play');
  const path=get('xy'),wave=get('wave');
  for(const [i,label] of names)select.add(new Option(label,i));
  let pathScale,curveScale,curve,unit,animation=0;
  function draw(){
    const j=+seek.value,r=records[j];
    pathScale=chart(path,xy,j,true,'m');
    curveScale=chart(wave,curve,j,false,unit);
    get('where').textContent=places[r[1]-1]+' · ('+pretty(r[3])+', '+pretty(r[4])+')';
    get('time').textContent=r[2].toFixed(2)+' s';
    get('reading').textContent=pretty(r[+select.value])+' '+unit;
  }
  function change(){
    unit=names[select.selectedIndex][2];
    curve=records.map(r=>[r[2],r[+select.value],r[0],r[12]]);draw();
  }
  function stop(){
    cancelAnimationFrame(animation);animation=0;play.textContent='回放';
  }
  function locate(e,chart,points){
    if(!chart)return;
    stop();let index=0,dist=Infinity;
    for(const [i,[x,y]] of points.entries()){
      const d=hypot(chart.sx(x)-e.offsetX,points===xy?chart.sy(y)-e.offsetY:0);
      if(d<dist){dist=d;index=i;}
    }
    seek.value=index;draw();
  }
  path.onclick=e=>locate(e,pathScale,xy);wave.onclick=e=>locate(e,curveScale,curve);
  play.onclick=()=>{
    if(animation){stop();return;}
    if(+seek.value>=records.length-1)seek.value=0;
    const start=performance.now(),offset=records[+seek.value][2];
    function next(now){
      const t=offset+(now-start)/1000;
      let i=+seek.value;
      while(i<records.length-1&&records[i+1][2]<=t)i++;
      if(+seek.value!==i||i===0){seek.value=i;draw();}
      if(i===records.length-1)stop();else animation=requestAnimationFrame(next);
    }
    play.textContent='暂停';animation=requestAnimationFrame(next);
  };
  seek.oninput=()=>{stop();draw();};select.onchange=change;
  get('close').onclick=()=>dialog.close();get('save').onclick=download;
  const observer=new ResizeObserver(draw);
  dialog.onclose=()=>{stop();observer.disconnect();dialog.replaceChildren();dialog.onclose=null;};
  dialog.showModal();change();observer.observe(path);observer.observe(wave);
}
