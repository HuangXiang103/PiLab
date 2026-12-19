import {plateDetails,plateDefault,patterns,pattern,drillCSV,plateDXF} from './plate-design.js';
import {saveBlob} from './projects.js';
import {icon} from './ui.js';

const num=n=>Number(n.toFixed(3));
const fileName=s=>'PiLab-'+s.width+'x'+s.depth+'x'+s.height;
const controls=(rows,values)=>rows.map(([key,label])=>`<label>${label}<input type="number" step="any"
  data-plate-param="${key}" value="${values[key]}" aria-label="${label}"></label>`).join('');
const boardInputs=[['width','板宽 X'],['depth','板长 Z'],['height','板厚'],['round','圆角 R']];
const patternInputs=[['pitchX','孔距 X'],['pitchZ','孔距 Z'],['x','中心 X'],['z','中心 Z'],
  ['bore','孔径 Ø'],['outer','支柱外径'],['rise','支柱高度']];

function drawing({spec,holes,high},active){
  const {width,depth,height,round}=spec;
  const k=Math.min(376/width,221/depth),w=width*k,d=depth*k,cx=246,cy=153;
  const x0=cx-w/2,y0=cy-d/2;
  const line=(x,y,u,v)=>`<path d="M${x} ${y}L${u} ${v}"/>`;
  const circle=(x,y,r,c,stroke)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${stroke}"/>`;
  const flight=holes.filter(p=>p.rise),s=Math.min(376/width,45/high);
  return `<svg viewBox="0 0 474 375" role="img" aria-label="底板孔位与侧视图">
    <defs>
      <pattern id="plateGrid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#e5edf9" stroke-width="1.2"/></pattern>
      <linearGradient id="plateShade" x2="0" y2="1"><stop stop-color="#455f80"/><stop offset="1" stop-color="#2c415f"/></linearGradient>
    </defs>
    <rect width="474" height="375" rx="7" fill="url(#plateGrid)"/>
    <rect x="${x0+1}" y="${y0+4}" width="${w}" height="${d}" rx="${round*k}" fill="#b8c8e3"/>
    <rect x="${x0}" y="${y0}" width="${w}" height="${d}" rx="${round*k}" fill="url(#plateShade)" stroke="#1d3651"/>
    <g stroke="#9ab8da" stroke-width=".8" stroke-dasharray="8 3 2 3">${line(cx-9-w/2,cy,cx+9+w/2,cy)}${line(cx,cy-9-d/2,cx,cy+9+d/2)}</g>
    ${holes.map(p=>{
      const u=cx-p.x*k,v=cy-p.z*k,selected=p.group===active;
      return `${p.rise?circle(u,v,p.outer*k/2,'#f4b960','#ffe4ae'):''}
      ${circle(u,v,p.bore*k/2,'#f6faff','#182a44')}
      ${selected?circle(u,v,p.radius*k+3,'none','#60e1fc'):''}`;
    }).join('')}
    <g fill="none" stroke="#4368bf" stroke-width="1">
      ${line(x0,y0-6,x0,y0-27)}${line(x0+w,y0-6,x0+w,y0-27)}
      ${line(x0,y0-20,x0+w,y0-20)}
      ${line(x0-6,y0,x0-28,y0)}${line(x0-6,y0+d,x0-28,y0+d)}
      ${line(x0-20,y0,x0-20,y0+d)}
      ${[x0,x0+w].map(x=>line(x-3,y0-17,x+3,y0-23)).join('')}
      ${[y0,y0+d].map(y=>line(x0-23,y+3,x0-17,y-3)).join('')}
    </g>
    <g fill="#244eaa" font-size="12" font-family="monospace" text-anchor="middle">
      <text x="${cx}" y="${y0-26}">${width}</text>
      <text transform="translate(${x0-26} ${cy}) rotate(-90)">${depth}</text>
    </g>
    <g stroke="#cfdbee" stroke-dasharray="4 4">${line(18,291,456,291)}</g>
    <rect x="${cx-width*s/2}" y="${350-height*s}" width="${width*s}" height="${height*s}" fill="#364c69"/>
    ${flight.map(p=>`<rect x="${cx-(p.x+p.outer/2)*s}" y="${350-(p.rise+height)*s}" width="${p.outer*s}" height="${p.rise*s}" fill="#e6a048" stroke="#bc7d2c" stroke-width=".6"/>`).join('')}
    <path d="M16 351H456" stroke="#99acc8" stroke-width=".7"/>
    <text x="19" y="339" font-size="12" fill="#385caf">Y ↑</text>
    <text x="448" y="368" font-size="12" text-anchor="end" fill="#385caf">← X</text>
    <text x="443" y="25" font-size="12" text-anchor="end" fill="#385caf">Z ↑</text>
  </svg>`;
}

export function designPlate(modal,display,previous,add){
  let spec=structuredClone(previous||plateDefault()),active=0,detail,busy=false,halt;
  let cached=null;
  display(previous?'修改安装底板':'设计安装底板',`<section class="plate-layout">
    <div class="plate-view">
      <div class="plate-title"><strong>尺寸预览</strong><span>mm</span></div>
      <div class="plate-drawing"></div>
      <div class="plate-stats">${['通孔数量','实体数量','总高度'].map(n=>`<span>${n}<b>—</b></span>`).join('')}</div>
      <p>俯视图中 X 向左，Z 向前。下方侧视图独立缩放。</p>
    </div>
    <div class="plate-form">
      <div class="plate-title"><strong>板材尺寸</strong><button data-plate-action="reset">恢复默认</button></div>
      <div class="plate-params" data-section-plate="stock"></div>
      <div class="plate-title"><strong>安装孔组</strong><div class="plate-groups"></div></div>
      <div class="plate-pattern">
        <select aria-label="孔位预设" data-plate-preset>${patterns.map(([name],i)=>`<option value="${i}">${name}</option>`).join('')}<option value="-1" disabled>自定义孔距</option></select>
        <button data-plate-action="new" title="添加孔组">${icon('new')}</button>
        <button data-plate-action="delete" title="移除此孔组">${icon('trash')}</button>
      </div>
      <div class="plate-params" data-section-plate="holes"></div>
      <p>孔距设为 0 可合并一行或一列。支柱高度设为 0 时只钻孔。加工前请核实实物尺寸与公差。</p>
    </div>
    <div class="plate-bottom">
      <div class="plate-notice" role="status"></div>
      <div class="plate-actions">
        <button class="ws-outline" data-plate-action="step" title="下载三维实体">${icon('export')}STEP</button>
        <button class="ws-outline" data-plate-action="dxf" title="下载底板轮廓与孔位">DXF</button>
        <button class="ws-outline" data-plate-action="csv" title="下载钻孔坐标表">CSV</button>
        <div class="ws-grow"></div>
        <button class="ws-primary" data-plate-action="apply">${icon('box')}${previous?'更新底板':'放入装配'}</button>
      </div>
    </div></section>`,'plate-dialog');
  const form=modal.querySelector('.plate-layout');
  const find=s=>form.querySelector(s),action=s=>find('[data-plate-action="'+s+'"]');
  const notice=find('.plate-notice'),preset=find('select'),preview=find('.plate-drawing');
  const message=(s,err=false)=>{
    notice.textContent=s;notice.classList.toggle('warn',err);
  };
  function refresh(){
    const s=spec.sets[active];
    preset.value=String(patterns.findIndex(([,px,pz,bore,o,r])=>px===s.pitchX&&pz===s.pitchZ&&bore===s.bore&&o===s.outer&&r===s.rise));
    detail=null;
    try{
      detail=plateDetails(spec);
      preview.innerHTML=drawing(detail,active);
      message('已检查孔距和边缘间隙');
    }catch(e){message(e.message,true);}
    preview.classList.toggle('invalid',!detail);
    const stats=detail?[detail.holes.length,detail.solids,num(detail.high)+' mm']:['—','—','—'];
    form.querySelectorAll('.plate-stats b').forEach((b,i)=>b.textContent=stats[i]);
    for(const k of ['step','csv','dxf','apply'])action(k).disabled=!detail;
    action('new').disabled=spec.sets.length>=6;
    action('delete').disabled=spec.sets.length===1;
  }
  function render(){
    find('[data-section-plate=stock]').innerHTML=controls(boardInputs,spec);
    find('.plate-groups').innerHTML=spec.sets.map((s,i)=>`<button data-plate-set="${i}" class="${active===i?'on':''}">${i+1}</button>`).join('');
    find('[data-section-plate=holes]').innerHTML=controls(patternInputs,spec.sets[active]);
    refresh();
  }
  form.oninput=e=>{
    const key=e.target.dataset.plateParam;if(!key||busy)return;
    const target=e.target.closest('[data-section-plate=stock]')?spec:spec.sets[active];
    target[key]=e.target.valueAsNumber;refresh();
  };
  preset.onchange=()=>{
    if(+preset.value<0||busy)return;
    const {x,z}=spec.sets[active];
    spec.sets[active]={...pattern(+preset.value),x,z};render();
  };
  // Keep the worker off the UI thread. Reuse a validated export until a
  // parameter changes and terminate an unfinished job if the dialog closes.
  async function generate(settings){
    const key=JSON.stringify(settings);
    if(key===cached?.key)return cached.file;
    const worker=new Worker('/studio/plate-worker.js',{type:'module'});
    try{
      const step=await new Promise((resolve,reject)=>{
        halt=()=>reject(Error('cancel'));
        worker.onerror=e=>{e.preventDefault();reject(Error('CAD 内核未能启动，请检查安装并重新打开工作台。'));};
        worker.onmessage=({data})=>data.step?resolve(data.step):reject(Error('实体校验失败，请检查孔组尺寸后重试。'));
        worker.postMessage(settings);
      });
      const file=new File([step],fileName(settings)+'.step',{type:'model/step'});
      cached={key,file};return file;
    }finally{worker.terminate();halt=null;}
  }
  modal.addEventListener('close',()=>halt?.(),{once:true});
  form.onclick=async e=>{
    const b=e.target.closest('button');if(!b||busy)return;
    const {plateAction:k,plateSet:i}=b.dataset;
    if(i!=null){active=+i;render();return;}
    if(k==='reset'){spec=plateDefault();active=0;render();return;}
    if(k==='new'){
      if(spec.sets.length>=6)return;
      const group=pattern(5);group.x=0;group.z=0;
      spec.sets.push(group);active=spec.sets.length-1;render();return;
    }
    if(k==='delete'){
      if(spec.sets.length===1)return;
      spec.sets.splice(active,1);active=Math.max(0,active-1);render();return;
    }
    if(!detail)return;
    const settings=detail.spec;
    if(k==='csv'||k==='dxf'){
      const data=k==='dxf'?plateDXF(settings):drillCSV(settings);
      saveBlob(new Blob([data],{type:k==='dxf'?'image/vnd.dxf':'text/csv'}),fileName(settings)+'.'+k);return;
    }
    const enabled=[...form.querySelectorAll('button:enabled, input:enabled, select:enabled')];
    busy=true;form.setAttribute('aria-busy','true');for(const input of enabled)input.disabled=true;
    message('正在生成 STEP 并回读校验…');
    try{
      const file=await generate(settings);
      if(!form.isConnected||!modal.open)return;
      if(k==='step'){
        saveBlob(file,file.name);message('实体、外形尺寸和体积校验通过');
      }else{
        await add(file,settings,()=>form.isConnected&&modal.open);
        if(form.isConnected)modal.close();
      }
    }catch(e){if(e.message!=='cancel')message(e.message,true);}
    finally{form.removeAttribute('aria-busy');busy=false;for(const input of enabled)input.disabled=false;}
  };
  render();
}
