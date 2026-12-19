import {devices} from './definitions.js';
import {linuxDevices,signal} from './features.js';
import {lessons,hex,gate} from './wiring.js';
import {tile,icon} from '../studio/ui.js';
import {choose} from './picker.js';

const control=(id,key,label,title=label)=>`<button type="button" data-rx="${id}" title="${title}" aria-label="${title}">${icon(key)}${label?'<span>'+label+'</span>':''}</button>`;
const store=()=>{try{
  const a=JSON.parse(localStorage.getItem('pilab.eeprom')||'[]');
  if(Array.isArray(a)&&a.length===256)return Uint8Array.from(a);
}catch{}return new Uint8Array(256).fill(255);};
export function circuitTools(bench,{link,linux}={}){
  const nav=document.getElementById('circuitNav'),aside=document.querySelector('#lab aside');
  const pane=document.querySelector('#circuitPane'),lib=document.getElementById('benchLibrary');
  const hint=document.getElementById('hint'),table=()=>Array.from(aside.children).filter(n=>n!==pane);
  const eeprom=store();
  let selected=0,checks,values={},manual=null;
  const error=e=>{hint.textContent=e.message;hint.classList.remove('valid');};
  nav.innerHTML=`<div class="rx-primary">${control('lessons','grid','实验电路')}<b></b></div>
    <div><label><input type="checkbox" id="rx-manual"> 手动放置</label>${control('toggle','list','接点表')+control('file','folder','','打开电路')+control('save','save','','保存电路')}</div>
    <input type="file" accept=".json,application/json" hidden>`;
  lib.innerHTML=icon('parts')+'<span>器件库<small>'+Object.values(devices).filter(m=>m.pins.length).length+' 个规格</small></span>';
  function place(k){
    try{
      if(document.getElementById('rx-manual')?.checked)bench.tool(k);
      else bench.place(k);
    }catch(e){error(e);bench.tool(k);}
  }
  lib.onclick=()=>choose({mode:'bench',onAdd:place});
  function example(k){
    try{
      manual=k!=='alarm';selected=0;values={};
      bench.example(k);
    }catch(e){error(e);}
  }
  function dialog(){
    const dlg=document.createElement('dialog');dlg.className='rx-lessons';
    dlg.innerHTML=`<div><div class="rx-title"><h2>选择实验电路</h2>${control('close','close','','关闭')}</div>
      <p>载入模板会替换当前接线，可点击撤销恢复。标注的针脚均为虚拟实验接口。</p>
      <div class="rx-cards">${lessons.map(([id,label,bus,k])=>`<button data-lesson="${id}">
        ${tile(k||id)}<span><b>${label}</b><small>${bus}</small></span></button>`).join('')}</div></div>`;
    dlg.onclick=e=>{
      const id=e.target.closest('[data-lesson]')?.dataset.lesson;
      if(id){dlg.close();example(id);}
      else if(e.target===dlg||e.target.closest('[data-rx=close]'))dlg.close();
    };
    dlg.addEventListener('close',()=>dlg.remove(),{once:true});
    (document.fullscreenElement||document.body).append(dlg);dlg.showModal();
  }
  function panel(card){
    const {kind:k,ready,conflict,pins,port,index,supported}=card;
    const s=signal(k);
    const state=checks.short?'检测到短接':conflict?'地址冲突':!supported?'接点与电压':ready?'接线通过':'检查接线';
    const typ=card.address?devices[k].bus+' · '+hex(card.address):devices[k].bus;
    return `<div class="rx-summary"><div>${tile(k)}<span><b>${card.name}</b><small>${typ}</small></span></div>
      <span class="rx-tag ${ready?'pass':supported||checks.short?'fail':''}">${state}</span></div>
      <div class="rx-row">${control('focus','center','聚焦')+control('delete','close','拆除')}${supported?control('auto','magnet','示例接线','载入此器件的接线模板'):''}</div>
      <div class="rx-group"><b>实验接点</b>
        <table><thead><tr><th>标号</th><th>插孔</th><th>目标</th><th>直流</th></tr></thead>
        <tbody>${pins.map(({name,target,matched,id},j)=>`<tr class="${target?(matched?'pass':'fail'):''}">
          <td>${name}</td><td>${id}</td><td>${target?target+' '+(matched?'✓':'×'):'—'}</td><td data-volts="${j}">—</td></tr>`).join('')}</tbody></table>
        <p>带目标的接点参与通断检查。电压按理想电源与支持的电阻网络求解，浮空或未建模时显示横线。</p></div>
      ${port==='logic'?`<div class="rx-group rx-logic"><b>逻辑测试</b><div class="rx-row">
        <label><input type="checkbox" data-bit="a"> A</label>
        ${pins.length===5?'<label><input type="checkbox" data-bit="b"> B</label>':''}
        <output id="logicValue"></output></div></div>`:''}
      ${s?`<div class="rx-group rx-sample"><div class="rx-title"><b>虚拟输入</b><output class="rx-value"></output></div>
        <input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${values[index]??s.value}" aria-label="虚拟信号">
        <div class="rx-title"><small>${s.min} ${s.unit}</small><small>${s.max} ${s.unit}</small></div>
        <output class="rx-reading"></output>
      </div>`:''}
      ${k==='at24'?`<div class="rx-group"><b>虚拟 EEPROM</b><div class="rx-eeprom">
        <label>地址<input id="rxAddress" type="number" min="0" max="255" value="0"></label>
        <label>字节<input id="rxByte" type="number" min="0" max="255" value="42"></label>
        <button data-rx="write" ${ready?'':'disabled'}>写入</button>
      </div><code id="rxMemory"></code><p>浏览器内的 256 字节存储与 Linux 设备相互独立。</p></div>`:''}
      ${['display'].includes(port)?`<div class="rx-group"><b>显示缓冲区</b>
        <input class="rx-screen-text" value="PiLab 01" maxlength="16" aria-label="显示内容" ${ready?'':'disabled'}>
        <div class="rx-screen"></div></div>`:''}
      <div class="rx-row rx-link">${s&&link?control('connect','chip','单片机联调'):''}${linux&&linuxDevices[k]?control('linux','terminal','Linux 实验'):''}</div>`;
  }
  const $=s=>pane.querySelector(s);
  function simulate(card){
    if(!card)return;
    const {kind:k,index:i,port,ready}=card;
    const s=signal(k);
    if(s){
      const x=values[i]=$('.rx-sample input').valueAsNumber;
      const frac=(x-s.min)/(s.max-s.min);
      $('.rx-value').textContent=x+' '+s.unit;
      const sample=Math.round(frac*4095);
      let result='ADC  '+sample+' / 4095';
      if(s.mode==='switch')result='GPIO  '+(['button','spdt','sensor'].includes(port)?1-x:x);
      if(s.mode==='distance')result=k==='us100'||k==='jsn'?'ECHO ≈ '+Math.round(x*2/.343)+' µs':x+' mm';
      if(s.mode==='servo'){result='PWM  '+(500+Math.floor(sample*2000/4095))+' µs';if(ready)bench.moveServo(i,frac);}
      if(s.mode==='output')result='OUT  '+x;
      if(s.mode==='pwm')result='PWM  '+x+'%';
      if(port==='encoder')result='AB  '+['00','01','11','10'][Math.floor((x+180)/5)%4];
      if(k==='ldr')result='R ≈ '+(500000/(x+1)).toFixed(1)+' Ω';
      if(card.address)result=hex(card.address)+'   '+hex(sample>>8)+' '+hex(sample&255);
      $('.rx-reading').textContent=card.supported&&!ready?'等待接线':result;
    }
    if(port==='logic'){
      const y=gate(k,$('[data-bit=a]').checked,$('[data-bit=b]')?.checked);
      $('#logicValue').textContent='Y = '+(ready?+y:'—');
      $('#logicValue').classList.toggle('on',!!y&&ready);
    }
    if(port==='display')$('.rx-screen').textContent=ready?$('.rx-screen-text').value:'—';
    if(k==='at24'){
      const address=$('#rxAddress').valueAsNumber;
      $('#rxMemory').textContent=ready&&Number.isInteger(address)&&address>=0&&address<=255?
        hex(address)+'  →  '+hex(eeprom[address]):'—';
    }
    const volts=checks.dc(values);
    card.pins.forEach(({net},j)=>{
      const n=volts?.get(net);$('[data-volts="'+j+'"]').textContent=Number.isFinite(n)?n.toFixed(3)+' V':'—';
    });
  }
  function draw(){
    if(!checks)return;
    const general=manual??checks.general;
    nav.querySelector('[data-rx=toggle] span').textContent=general?'报警仪表':'接点表';
    const title=lessons.find(([id])=>id===checks.lesson)?.[1]??devices[checks.lesson]?.name;
    nav.querySelector('b').textContent=title||(checks.input&&checks.output?'传感器报警灯':'自定义电路');
    table().forEach(el=>el.hidden=general);pane.hidden=!general;
    aside.classList.toggle('rx-visible',general);
    if(!general)return;
    const cards=checks.cards,wires=bench.snapshot().wires;
    const c=cards[selected];
    const scroll=aside.scrollTop;
    pane.innerHTML=`<div class="rx-title"><h2>接点与信号</h2><small>${wires.length} 根跳线</small></div>
      <select aria-label="已放置器件">${cards.map(({kind,name,index})=>`<option value="${index}" ${index===selected?'selected':''}>${index+1} · ${name}</option>`).join('')||'<option>暂无器件</option>'}</select>
      ${c?panel(c):'<p>从下方器件库选择元件，或载入实验电路。</p>'}
      <div class="rx-group"><b>精确接线</b>
        <form class="rx-wire"><input required maxlength="4" placeholder="P3" aria-label="起点插孔"><span>→</span><input required maxlength="4" placeholder="A10" aria-label="终点插孔"><button>连接</button></form>
        <details><summary>跳线列表</summary>
          ${wires.map(({a,b,color},i)=>`<div class="rx-wire-row"><i style="background:${color}"></i><code>${a} ↔ ${b}</code><button data-wire="${i}" title="拆除跳线" aria-label="拆除跳线">${icon('close')}</button></div>`).join('')}
        </details>
      </div>
      <p>实验接点按虚拟转接板排列，仅用于仿真。信号与寄存器示例使用实验数据格式。</p>`;
    $('select').onchange=e=>{selected=+e.target.value;draw();};
    $('.rx-wire').onsubmit=e=>{
      e.preventDefault();
      try{bench.wire(...[...e.target.querySelectorAll('input')].map(n=>n.value.trim().toUpperCase()));}
      catch(e){error(e);}
    };
    const saved=checks.parts[selected];
    if(c?.port==='logic'){
      $('[data-bit=a]').checked=!!(saved.bits&1);
      if($('[data-bit=b]'))$('[data-bit=b]').checked=!!(saved.bits&2);
    }
    if(c?.port==='display')$('.rx-screen-text').value=saved.screen??'PiLab 01';
    pane.oninput=e=>{
      if(!c)return;
      simulate(c);
      if(e.target.matches('.rx-sample input'))bench.saveInput(selected,'value',values[selected]);
      if(e.target.matches('.rx-screen-text'))bench.saveInput(selected,'screen',e.target.value);
      if(e.target.matches('[data-bit]'))bench.saveInput(selected,'bits',+$('[data-bit=a]').checked|(+!!$('[data-bit=b]')?.checked<<1));
    };
    simulate(c);aside.scrollTop=scroll;
  }
  pane.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const c=checks.cards[selected];
    if(b.dataset.wire!==undefined){bench.removeWire(+b.dataset.wire);return;}
    if(!c)return;
    switch(b.dataset.rx){
      case 'delete':bench.removePart(selected);break;
      case 'auto':example(c.kind);break;
      case 'focus':bench.focus(selected);break;
      case 'linux':linux(c.kind);break;
      case 'connect':link(c.kind);break;
      case 'write':{
        const i=$('#rxAddress').valueAsNumber,n=$('#rxByte').valueAsNumber;
        if(!c.ready||![i,n].every(x=>Number.isInteger(x)&&x>=0&&x<=255)){error(Error('请输入 0 到 255 的整数'));return;}
        eeprom[i]=n;
        try{localStorage.setItem('pilab.eeprom',JSON.stringify([...eeprom]));}catch{}
        simulate(c);break;
      }
    }
  };
  nav.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    switch(b.dataset.rx){
      case 'lessons':dialog();break;
      case 'file':nav.querySelector('[type=file]').click();break;
      case 'toggle':manual=!(manual??checks.general);draw();break;
      case 'save':{
        const a=document.createElement('a');
        a.download='PiLab.circuit.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(bench.snapshot(),null,2)],{type:'application/json'}));
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
        break;
      }
    }
  };
  nav.querySelector('[type=file]').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>200000)throw Error('电路文件过大');
      manual=null;bench.load(JSON.parse(await file.text()));
    }catch(e){error(e);}
  };
  return {place,update(data){
    const prev=checks;checks=data.diagnostics;
    if(!checks)return;
    if(prev!==checks){
      if(checks.lesson)selected=0;
      else if(!prev||checks.cards.length>prev.cards.length)selected=Math.max(0,checks.cards.length-1);
      selected=Math.min(selected,Math.max(0,checks.cards.length-1));
      values=Object.fromEntries(checks.parts.map((p,i)=>[i,p.value]));
      if(checks.lesson)manual=checks.lesson!=='alarm';
      else if(!checks.general&&checks.input&&checks.output)manual=null;
      else if(checks.general&&!prev?.general||!checks.cards.length)manual=true;
      draw();
    }
    if(data.selected!==undefined){selected=data.selected;manual=true;draw();}
    else if(!data.fromPane&&data.adc!==undefined&&checks.cards[selected]?.kind==='pot'){
      values[selected]=Math.round(data.adc*3300/4095);if(!pane.hidden)draw();
    }
  }};
}
