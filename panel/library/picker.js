import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {catalog,component} from '../studio/parts.js';
import {studioMap,cameraDistance} from '../studio/previews.js';
import {studioLight,v} from '../studio/metal.js';
import {tile,icon,escape} from '../studio/ui.js';
import {devices,sectionTitles} from './definitions.js';
import {tags,firmwareKinds,signal,linuxDevices} from './features.js';
import {matches,englishNames} from './names.js';

const star=`<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7" fill="none" aria-hidden="true"><path d="m12 2 3 6.5 7 .9-5.1 5 1.3 7L12 18l-6.2 3.4 1.3-7-5.1-5 7-.9Z"/></svg>`;
const pinSvg=`<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" fill="none" aria-hidden="true"><path d="M3 8h18v8H3zM7 6v12m5-12v12m5-12v12"/></svg>`;
const storage='pilab.inventory.v1';
const readPrefs=()=>{try{return JSON.parse(localStorage.getItem(storage))||{};}catch{return {};}};
const savePrefs=p=>{try{localStorage.setItem(storage,JSON.stringify(p));}catch{}};
const names=['grid','box','rotate','camera','chip','joint','layer','center','play','sliders','cloud','list','select','magnet','pin','chip','parts','cube'];
const modes={
  studio:['机器人工作台','添加到工作台',()=>true],
  assembly:['三维装配','添加到装配',()=>true],
  bench:['电路实验','放到面包板',p=>devices[p.kind]?.pins.length],
  signal:['单片机','连接信号',p=>signal(p.kind)],
  firmware:['单片机','选择开发板',p=>firmwareKinds.includes(p.kind)],
  linux:['Linux 外设','选择实验',p=>linuxDevices[p.kind]]
};
const quickTags=['固件运行','Linux 实验','电路接点','信号联调','可控关节','运动仿真','仿真取景','仿真测距'];
const categories=['全部器件','我的收藏','最近使用'];
const hasName=p=>Object.hasOwn(catalog,p);
function preview(el){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  el.append(renderer.domElement);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(27,1,.025,30000);
  const env=studioMap(renderer);scene.environment=env.texture;studioLight(scene,renderer);
  const controls=new OrbitControls(cam,renderer.domElement);
  controls.enablePan=false;
  let node,bounds,raf=0;
  const draw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;renderer.render(scene,cam);});};
  function fit(){
    if(!bounds||!el.clientHeight||!el.clientWidth)return;
    const width=el.clientWidth,height=el.clientHeight;
    renderer.setSize(width,height,false);cam.aspect=width/height;cam.updateProjectionMatrix();
    const target=bounds.getCenter(v()),dir=v(.74,1.07,1.35);
    const dist=cameraDistance(bounds,cam,dir,.99);
    cam.position.copy(target).addScaledVector(dir.normalize(),dist);
    controls.target.copy(target);controls.minDistance=dist*.36;controls.maxDistance=dist*3;
    controls.update();draw();
  }
  const ro=new ResizeObserver(fit);ro.observe(el);
  controls.addEventListener('change',draw);
  el.ondblclick=fit;
  return {
    set(k){
      if(node)scene.remove(node);
      node=component({kind:k,p:[0,0,0]});scene.add(node);
      bounds=new T.Box3().setFromObject(node,true);fit();
      return bounds.getSize(v()).toArray().map(x=>Number(x.toFixed(1)));
    },
    close(){
      ro.disconnect();cancelAnimationFrame(raf);controls.dispose();env.dispose();renderer.dispose();renderer.forceContextLoss();
    }
  };
}
export function choose({mode='studio',select=null,cat=0,query='',onAdd}={}){
  const [origin,addLabel,include]=modes[mode];
  const all=Object.values(catalog).filter(include);
  const prefs=readPrefs();
  let favorites=new Set(Array.isArray(prefs.star)?prefs.star.filter(hasName):[]);
  let recent=Array.isArray(prefs.recent)?prefs.recent.filter(hasName):[];
  let current=select,rows=[],filter=cat,tag='',view,scope=0;
  const save=()=>savePrefs({star:[...favorites],recent:recent.slice(0,36)});
  const dlg=document.createElement('dialog');
  dlg.className='lib-dialog';dlg.setAttribute('aria-labelledby','lib-title');
  const list=quickTags.filter(t=>all.some(p=>tags(p.kind).includes(t))&&!all.every(p=>tags(p.kind).includes(t)));
  dlg.innerHTML=`<div class="lib-box">
  <div class="lib-head">
    <div class="lib-symbol">${icon('parts')}</div>
    <div><strong id="lib-title">器件库</strong><small>${origin}</small></div>
    <label>${icon('search')}<input type="search" placeholder="搜索型号、名称或接口" aria-label="搜索器件" autocomplete="off"><kbd>/</kbd></label>
    <button data-do="close" title="关闭">${icon('close')}</button>
  </div>
  <div class="lib-rail"></div>
  <div class="lib-center">
    <div class="lib-tools"><strong></strong><span></span>${list.length?`<select aria-label="按能力筛选"><option value="">全部能力</option>${list.map(t=>`<option value="${t}">${t}</option>`).join('')}</select>`:''}</div>
    <div class="lib-grid"></div>
  </div>
  <div class="lib-side">
    <div class="lib-preview" title="拖动旋转，滚轮缩放，双击复位"><span>3D</span></div>
    <div class="lib-info"></div>
    <div class="lib-foot"><button data-do="star" aria-label="收藏" title="收藏">${star}</button>
      <button data-do="add">${icon('new')}<span>${addLabel}</span></button></div>
  </div></div>`;
  const $=s=>dlg.querySelector(s),input=$('input'),grid=$('.lib-grid'),info=$('.lib-info'),rail=$('.lib-rail');
  const fav=$('[data-do=star]'),ok=$('[data-do=add]'),area=$('.lib-preview');
  function sections(){
    const scroll=rail.scrollTop;
    const label=(idx,title,svg,n)=>`<button data-section="${idx}" class="${filter===idx?'selected':''}" aria-pressed="${filter===idx}">${svg}<span>${title}</span><small>${n}</small></button>`;
    rail.innerHTML=label(0,categories[0],icon('grid'),all.length)+
      label(-1,categories[1],star,all.filter(p=>favorites.has(p.kind)).length)+
      label(-2,categories[2],icon('undo'),all.filter(p=>recent.includes(p.kind)).length)+
      '<hr>'+sectionTitles.slice(1).map((title,i)=>{
        const cat=i+1,n=all.filter(p=>p.cat===cat).length;
        return n?label(cat,title,cat===16?pinSvg:icon(names[cat]),n):'';
      }).join('');
    rail.scrollTop=scroll;
  }
  function details(){
    const p=catalog[current],m=devices[current];
    fav.disabled=ok.disabled=!p;area.hidden=!p;
    if(!p){info.innerHTML='';return;}
    const isFav=favorites.has(current);
    fav.classList.toggle('selected',isFav);fav.setAttribute('aria-pressed',String(isFav));fav.title=isFav?'取消收藏':'收藏';
    let dims='';
    try{
      view??=preview(area);
      dims=view.set(current).join(' × ');
    }catch(err){
      area.innerHTML=tile(current);
    }
    const s=signal(current),labels=m?.pins??[];
    info.innerHTML=`<small>${sectionTitles[p.cat]}</small><h3>${escape(p.name)}</h3>
      <div class="lib-tags">${tags(current).map(t=>`<b>${t}</b>`).join('')}</div>
      ${dims?`<p class="lib-pair"><span>模型尺寸</span><code>${dims} mm</code></p>`:''}
      ${m?`<p class="lib-pair"><span>类型</span><b>${m.bus}</b></p>`:''}
      ${s?`<p class="lib-pair"><span>实验输入</span><code>${s.min} – ${s.max} ${s.unit}</code></p>`:''}
      ${labels.length?`<div class="lib-pin-title">实验接点</div><div class="lib-pins">${labels.map((t,i)=>`<span><em>${i+1}</em>${t}</span>`).join('')}</div>`:''}
      <p class="lib-desc">${labels.length?'编号对应虚拟转接板，实物接线请查具体型号手册。':'尺寸供虚拟装配参考，安装前请复核。'}</p>`;
    info.scrollTop=0;
  }
  function render(reset=true){
    const q=input.value.trim();
    rows=all.filter(p=>(!filter||p.cat===filter||filter===-1&&favorites.has(p.kind)||filter===-2&&recent.includes(p.kind))
      &&(!tag||tags(p.kind).includes(tag))&&matches(p,q));
    if(filter===-2)rows.sort((a,b)=>recent.indexOf(a.kind)-recent.indexOf(b.kind));
    if(!rows.some(p=>p.kind===current))current=rows[0]?.kind;
    $('.lib-tools strong').textContent=(filter<0?categories[-filter]:sectionTitles[filter]);
    $('.lib-tools span').textContent=rows.length+' / '+all.length;
    grid.innerHTML=rows.map(p=>`<button data-item="${p.kind}" aria-pressed="${current===p.kind}" title="${escape(englishNames[p.kind]??p.name)}">
      ${favorites.has(p.kind)?star:''}${tile(p.kind)}<span>${escape(p.name)}</span>
      <small>${devices[p.kind]?.bus??sectionTitles[p.cat]}</small></button>`).join('')||
      `<div class="lib-empty">${icon('search')}<strong>没有匹配的器件</strong><button data-do="reset">查看全部</button></div>`;
    if(reset)grid.scrollTop=0;
    sections();details();
  }
  function pick(k){
    if(!k||!rows.some(p=>p.kind===k))return;
    recent=[k,...recent.filter(id=>id!==k)];save();
    dlg.close();onAdd?.(k);
  }
  dlg.addEventListener('click',e=>{
    if(e.target===dlg){dlg.close();return;}
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.section!==undefined){
      filter=Number(d.section);current=null;render();b.focus();return;
    }
    if(d.item){
      if(e.detail>1){pick(d.item);return;}
      grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');current=d.item;details();return;
    }
    if(d.do==='star'){
      const scroll=grid.scrollTop;
      if(favorites.has(current))favorites.delete(current);else favorites.add(current);
      save();render(false);grid.scrollTop=scroll;
    }else if(d.do==='add')pick(current);
    else if(d.do==='close')dlg.close();
    else if(d.do==='reset'){filter=0;input.value='';tag='';if($('select'))$('select').value='';render();}
  });
  dlg.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='/'&&e.target!==input){e.preventDefault();input.focus();}
    if(e.key==='Enter'&&e.target===input&&!e.isComposing){e.preventDefault();pick(current);}
    if(e.key==='ArrowDown'&&e.target===input){e.preventDefault();grid.querySelector('button')?.focus();}
  });
  dlg.addEventListener('close',()=>{view?.close();dlg.remove();},{once:true});
  if($('select'))$('select').onchange=e=>{tag=e.target.value;current=null;render();};
  input.value=query;input.oninput=()=>{current=null;render();};
  (document.fullscreenElement||document.body).append(dlg);
  dlg.showModal();render();input.focus({preventScroll:true});
  if(select)grid.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  return dlg;
}
