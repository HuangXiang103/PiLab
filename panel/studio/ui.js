import {sprites} from './sprites.js';
import {catalog,categories,kindName,cadKind,wheelKinds} from './parts.js';
import {colors,kitInfo} from './kits.js';
import {descendants,estimate} from './projects.js';
import {solids} from './step.js';
import {devices} from '../library/definitions.js';
import {firmwareKinds,linuxDevices,signal} from '../library/features.js';

const paths={
 terminal:'M3 5h18v14H3zM7 9l3 3-3 3m6 0h4',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 parts:'M9 3H3v6h6zM15 15H9v6h6zM17 3l4 6h-8zM3 15h3m12 0h3M12 10v3',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3',
 box:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
 new:'M12 5v14M5 12h14',
 minus:'M5 12h14',
 folder:'M3 18V5a1 1 0 0 1 1-1h5l3 3h7q2 0 2 2v1M3 19l3-9h16l-3 10H4q-1 0-1-1Z',
 down:'m6 9 6 6 6-6',
 back:'m10 5-7 7 7 7M3 12h18',
 right:'m9 6 6 6-6 6',
 undo:'m9 5-6 6 6 6M4 11h10q7 0 7 8',
 redo:'m15 5 6 6-6 6M20 11H10q-7 0-7 8',
 save:'M5 3h12l4 4v13H3V3zM8 3v6h8V3M8 20v-6h8v6',
 copy:'M9 8h10q2 0 2 2v10q0 1-2 1H9q-1 0-1-1V10q0-2 1-2M15 5V3H3v12h2',
 play:'M6 4 20 12 6 20Z',
 import:'M4 14v5q0 2 2 2h12q2 0 2-2v-5M12 15V3M7 8l5-5 5 5',
 export:'M4 16v3q0 2 2 2h12q2 0 2-2v-3M12 3v12m-5-5 5 5 5-5',
 cloud:'M6 18a5 5 0 0 1-.45-9.94A7 7 0 0 1 19 10a4 4 0 0 1 0 8M8.5 14.5l2.5 2.6 5-5.6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 select:'M4 3l16 9-7 1.5L9.5 21Z',
 move:'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m4 4 3 3 3-3m4-10 3 3-3 3',
 rotate:'M3 11a9 9 0 1 1 2 7m-2-12v5h5M9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
 magnet:'M5 3v10a7 7 0 1 0 14 0V3h-5v10a2 2 0 1 1-4 0V3zM5 8h5m4 0h5',
 explode:'M12 2 2 7l10 5 10-5zM3 12l9 4.5 9-4.5M3 17l9 4.5 9-4.5',
 center:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 full:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',
 tree:'M4 4h6v6H4zM14 7h6v5h-6zM14 16h6v5h-6zM7 10v8h7M7 12h3l2-3h2',
 eye:'M2 12q10-16 20 0-10 16-20 0zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 closed:'M3 3l18 18M9 5q7-3 13 7l-3 4M5 7l-3 5q6 10 14 6M10 10q-2 5 4 4',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
 unlock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0m-4 7v3',
 trash:'M3 6h18M8 6l1-3h6l1 3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 check:'m5 12 5 5 9-10',
 ok:'M21.5 12a9.5 9.5 0 1 0-19 0 9.5 9.5 0 1 0 19 0zM7.5 12l3 3 6-6',
 warn:'M11 4 2 20h20L13 4q-1-1-2 0ZM12 10v4m0 3v.1',
 tag:'M3 12V4h9l9 9-8 8zM7 8h.2',
 edit:'m4 15 12-12 5 5-12 12-6 1zM13 6l5 5',
 tune:'M3 6h10m5 0h3M3 18h4m5 0h9M3 12h4m5 0h9M15.5 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4M10 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4M10 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
 mirror:'M12 2v4m0 4v4m0 4v4M8 5 2 18h6zM16 5l6 13h-6z',
 floor:'M4 20h16M12 3v12m-5-5 5 5 5-5',
 close:'M6 6l12 12M6 18 18 6',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.15M3 12h.15M3 18h.15',
 hide:'M3 4h18v16H3zM10 4v16M14 9l3 3-3 3',
 enter:'M11 9h10M11 15h10M6 5v11q0 2 2 2M3 8l3-3 3 3',
 ruler:'m3 15 12-12 6 6L9 21zM6 12l3 3m0-6 2 2m1-5 3 3',
 joint:'M9 16a4 4 0 1 1-4-4M19 12a4 4 0 1 0-4-4M6 16 17 5M10 19l9-9',
 guide:'M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15',
 reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
 pin:'M8 3h8l-1 6 4 6H5l4-6zM12 15v7',
 stop:'M5 5h14v14H5z',
 view:'M4 6h4l2-3h4l2 3h4q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 more:'M5 12h.1M12 12h.1M19 12h.1'
};
export const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${k==='play'||k==='stop'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]||paths.box}"/></svg>`;
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function tile(kind,kit=false){
  const name=(kit?'kits':'parts'),a=sprites[name+'-'+kind];
  return a?`<i aria-hidden="true" class="ws-img ${name}" style="background-size:${a[2]*100}% ${a[3]*100}%;background-position:${a[0]}% ${a[1]}%"></i>`:icon('box');
}
export const button=(act,key,title,label='',css='')=>`<button type="button" data-cmd="${act}" class="${css}" title="${title}" aria-label="${title}">${icon(key)}${label?'<span>'+label+'</span>':''}</button>`;
export function shell(){
  return `<section class="ws-edit">
    <div class="ws-head">
      <button class="ws-file" data-cmd="projects" title="打开本机项目">${icon('folder')}<b data-ui="name"></b>${icon('down')}</button>
      ${button('rename','edit','重命名机器人')}<i class="ws-divider"></i>
      ${button('new','new','新建机器人','新建')+button('import','import','导入 CAD 或项目','导入')}
      <i class="ws-divider"></i>${button('undo','undo','撤销 Ctrl + Z')+button('redo','redo','重做 Ctrl + Y')}
      <div class="ws-grow"></div>
      <span class="ws-saved" data-ui="saved"></span>
      ${button('export','export','导出项目、URDF 或清单','导出','ws-outline')}
      ${button('run','play','运行仿真','运行仿真','ws-primary')}
      <input type="file" hidden multiple data-ui="file" accept=".json,.urdf,.zip,.step,.stp,.stl,.obj,.glb,.sldprt,.sldasm">
    </div>
    <div class="ws-library ws-rail">
      <div class="ws-heading"><button class="lib-open-all" data-cmd="inventory" title="打开完整器件库">${icon('parts')}<b>器件库</b><small>${Object.keys(catalog).length}</small>${icon('right')}</button><div class="ws-grow"></div>
        ${button('layout','list','切换列表显示')+button('foldLib','hide','收起零件库')}</div>
      <label class="ws-search">${icon('search')}<input type="search" autocomplete="off" data-ui="query" placeholder="搜索零件" aria-label="搜索零件"><kbd>/</kbd></label>
      <div class="ws-categories">${categories.slice(0,6).map((c,i)=>`<button data-filter="${i}" class="${i?'':'on'}">${c}</button>`).join('')}</div>
      <div class="ws-parts" data-ui="library"></div>
      <div class="ws-import"><div>${button('plate','grid','设计安装底板','设计底板')+button('import','import','导入自己的模型','导入模型')}</div><small>STEP · STL · OBJ · GLB · URDF</small></div>
    </div>
    <div class="ws-stage" data-ui="stage">
      <canvas class="ws-canvas" aria-label="机器人三维装配区"></canvas>
      <div class="ws-ruler" hidden>
        <i></i><i></i><b></b>
        <output aria-live="polite"><strong></strong><small></small></output>
      </div>
      <div class="ws-labels"></div>
      <div class="ws-tools ws-float">
        ${button('select','select','选择与拖动 V','选择','on')+button('move','move','沿坐标轴移动 G','移动')+button('rotate','rotate','旋转 R','旋转')}
        <i class="ws-divider"></i>
        <label data-ui="snapLabel" title="移动步长，旋转吸附为 15°">${icon('magnet')}<select aria-label="移动吸附" data-ui="snap"><option value="0">自由</option><option value="1">1 mm</option><option value="5" selected>5 mm</option><option value="10">10 mm</option></select></label>
        <i class="ws-divider"></i>${button('measure','ruler','测量两个表面点的距离 M','测距')+button('explode','explode','拆解或合拢整机 E','拆解')}
      </div>
      <canvas class="ws-cube" title="点击立方体各面切换视角" aria-label="坐标方向"></canvas>
      <div class="ws-scale"><i></i><b>50 mm</b></div>
      <div class="ws-zoom ws-float">
        ${button('labels','tag','显示或隐藏零件名称','','on')+button('grid','grid','显示或隐藏网格','','on')}
        <i class="ws-divider"></i>${button('out','minus','缩小')+button('in','new','放大')+button('center','center','适应窗口 F')+button('full','full','全屏编辑')}
      </div>
      ${button('showLib','grid','打开零件库','零件库','ws-float ws-open-lib')+button('showTree','tree','打开装配树','装配树','ws-float ws-open-tree')}
      <div class="ws-empty" hidden data-ui="empty"><b>从第一块零件开始</b><p>从零件库拖入底板，或导入你的模型</p>
        <div>${button('quickFrame','new','放入车架','放入车架','ws-primary')+button('import','import','导入模型','导入模型','ws-outline')}</div></div>
      <div class="ws-drop" data-ui="cover" hidden>松开以导入本机模型</div>
      <output class="ws-notice" data-ui="toast" role="status" hidden></output>
    </div>
    <div class="ws-inspect ws-rail">
      <div class="ws-heading"><b>装配树</b><small data-ui="count"></small><div class="ws-grow"></div>${button('showAll','eye','显示全部零件')+button('foldTree','hide','收起装配树')}</div>
      <div class="ws-tree" data-ui="tree"></div>
      <div class="ws-props" data-ui="props"></div>
    </div>
    <div class="ws-foot">
      <button data-cmd="inspect" data-ui="check"></button>
      <span data-ui="hint">拖动零件调整位置，拖动空白处旋转视角</span>
      <div class="ws-grow"></div><span data-ui="size"></span>${button('guide','guide','操作指南','操作指南')}
    </div>
  </section>
  <section class="ws-sim" hidden></section>
  <dialog class="ws-modal"></dialog>`;
}
export function card(k){
  const {name}=catalog[k];
  return `<button draggable="true" data-piece="${k}" title="${name}。点击添加或拖入场景">
    ${tile(k)}<span>${name}</span><i class="ws-add">${icon('new')}</i></button>`;
}
export function tree(parts,selected){
  const rows=(parent,depth)=>parts.filter(p=>p.parent===parent).map(p=>`<div data-row="${p.id}" class="ws-node ${p.id===selected?'chosen':''} ${p.hide?'muted':''}" style="padding-left:${Math.min(depth,3)*11+3}px">
    <button data-pick="${p.id}" title="${p.customName||p.file?'':escape(p.name)+' · '}双击聚焦">${depth?icon('enter'):''}${tile(p.kind)}<span${p.customName||p.file?' data-verbatim':''}>${escape(p.name)}</span>${p.joint?icon('joint'):''}</button>
    ${button('lock',p.locked?'lock':'unlock',p.locked?'解锁零件':'锁定零件','',p.locked?'fixed':'')+button('visible',p.hide?'closed':'eye',p.hide?'显示零件':'编辑时隐藏零件')}
  </div>`+rows(p.id,depth+1)).join('');
  return parts.length?rows(null,0):'<p class="ws-help">暂时没有零件</p>';
}
const fields=(prop,values,step=1,unit='')=>`<div class="ws-fields">${values.map((n,i)=>`<label><em>${'XYZ'[i]}</em><input type="number" step="${step}" data-field="${prop}" data-axis="${i}" aria-label="${prop} ${'XYZ'[i]}" value="${Number(n.toFixed(3))}"></label>`).join('')}</div>`;
const opts=(items,value)=>items.map(([v,t,raw])=>`<option value="${v}" ${raw?'data-verbatim':''} ${v===value?'selected':''}>${escape(t)}</option>`).join('');
const palette=color=>`<div class="ws-swatches">${colors.map(c=>`<button type="button" style="--paint:${c}" class="${color===c?'picked':''}" data-color="${c}" title="${c}"></button>`).join('')}
  <input aria-label="自选颜色" data-prop="color" type="color" value="${color??'#8995a0'}"></div>`;
function labActions(kind){
  const actions=[];
  if(firmwareKinds.includes(kind))actions.push(button('openChip','chip','在单片机页调试这块板卡','调试固件'));
  if(devices[kind]?.pins.length)actions.push(button('openBench','grid','在电路实验中放置同款器件','接入电路'));
  if(signal(kind))actions.push(button('openSignal','chip','在单片机页连接这个外设','信号联调'));
  if(linuxDevices[kind])actions.push(button('openLinux','terminal','打开对应的 Linux 外设实验','Linux 实验'));
  return actions.length?'<div class="ws-part-labs">'+actions.join('')+'</div>':'';
}
export function inspector(doc,p,tab='pose',baseSize,showScale=false){
  const e=estimate(doc);
  if(!p)return `<div class="ws-summary">
    <div class="ws-heading"><b>整机参数</b><div class="ws-grow"></div>${button('new','grid','更换模板','切换模板')}</div>
    <div class="ws-kv"><span>运动方式</span><strong>${e.label}</strong></div>
    ${e.powered.length?`<div class="ws-kv"><span>轮距</span><strong>${+e.width.toFixed(1)} mm</strong></div>
      <label class="ws-kv"><span>轮轴转速</span><strong><input data-prop="rpm" aria-label="轮轴转速" type="number" min="10" max="600" step="5" value="${doc.rpm}"> rpm</strong></label>`:''}
    ${e.vmax?`<div class="ws-kv"><span>仿真限速</span><strong>${e.vmax.toFixed(2)} m/s</strong></div>`:''}
    <div class="ws-nudge">${icon('select')}<span>选中零件，可修改尺寸、颜色和运动关节。</span></div></div>`;
  const banned=descendants(doc.parts,p.id);
  const j=p.joint||{type:'fixed',axis:'Y',pivot:[0,0,0],min:-90,max:90};
  const jointOptions=[['fixed','固定连接'],['revolute','旋转关节'],['prismatic','直线关节']];
  if(p.kind==='file')jointOptions.push(['wheel','驱动轮 · 轴心为模型原点'],['camera','前视相机 · 局部 +Z'],['lidar','激光雷达 · 水平扫描']);
  const adjustable=['revolute','prismatic'].includes(j.type);
  const canPaint=p.color!=null||p.kind==='file';
  return `<div class="ws-heading"><b>零件属性</b><div class="ws-grow"></div>${button('focus','center','聚焦选中零件')+button('dup','copy','复制零件 Ctrl + D')+button('remove','trash','删除零件 Del','','danger')+button('none','close','取消选择')}</div>
    <div class="ws-namefield">${tile(p.kind)}<input maxlength="64" data-prop="name" ${p.customName||p.file?'':`data-default-name="${escape(p.name)}"`} value="${escape(p.name)}" aria-label="零件名称"></div>
    ${labActions(p.kind)}
    <div class="ws-subtabs"><button data-tab="pose" class="${tab==='pose'?'on':''}">外形与位置</button><button data-tab="joint" class="${tab==='joint'?'on':''}">装配与关节</button></div>
    ${p.locked?`<div class="ws-help">位置已锁定 ${button('lock','unlock','解锁','解锁')}</div>`:''}
    <fieldset ${p.locked?'disabled':''}>
      ${p.plate?`<button class="ws-outline ws-separate" data-cmd="editPlate" ${p.locked?'disabled':''}>${icon('edit')}修改安装底板</button>`:''}
      ${p.plate?.sets.some(s=>s.pitchX===58&&s.pitchZ===49&&s.rise>0)?`<button class="ws-outline ws-separate" data-cmd="alignPi" title="将树莓派对准第一组 58 × 49 mm 支柱">${icon('chip')}对齐树莓派 4B</button>`:''}
      ${p.kind==='file'&&solids(p.asset).length>1?`<button class="ws-outline ws-separate" data-cmd="split">${icon('explode')}拆分 STEP · ${solids(p.asset).length} 个实体</button>`:''}
    ${tab==='pose'?`
      <div class="ws-lbl">位置 <span>mm</span><div class="ws-grow"></div>${button('seat','floor','落在下方支撑面','贴合')+button('mirror','mirror','沿 X 轴复制到另一侧','对称')}</div>
      ${fields('p',p.p)}
      <div class="ws-lbl">旋转 <span>°</span><div class="ws-grow"></div>${button('turn','rotate','绕 Y 轴旋转 90°','90°')}</div>
      ${fields('r',p.r,5)}
      <div class="ws-lbl ws-units">
        <button data-cmd="dim" class="${showScale?'':'on'}" title="按零件自身坐标轴调整外形">尺寸 mm</button>
        <button data-cmd="factor" class="${showScale?'on':''}">缩放倍数</button>
        <div class="ws-grow"></div><label><input type="checkbox" data-prop="uniform" checked> 等比</label>
      </div>
      ${showScale?fields('s',p.s,.1):fields('dim',baseSize.map((d,i)=>d*p.s[i]),1)}
      <div class="ws-size" data-ui="partSize"></div>
      ${canPaint?`<div class="ws-lbl">外观颜色<div class="ws-grow"></div><button data-cmd="original">恢复</button></div>${palette(p.color)}`:''}
    `:`
      <div class="ws-lbl">安装到</div>
      <select data-prop="parent" aria-label="父零件">${opts([['','机器人基座'],...doc.parts.filter(d=>!banned.has(d.id)).map(d=>[d.id,d.name,d.customName||d.file])],p.parent||'')}</select>
      <div class="ws-lbl">连接方式</div>
      <select data-prop="joint" aria-label="连接方式">${opts(jointOptions,j.type)}</select>
      ${adjustable?`<div class="ws-lbl">局部轴向</div><select data-prop="axis" aria-label="局部轴向">${opts(['X','Y','Z'].map(k=>[k,k+' 轴']),j.axis)}</select>
        <div class="ws-lbl">关节原点 <span>局部 mm</span></div>${fields('pivot',j.pivot)}
        <div class="ws-lbl">关节范围 <span>${j.type==='revolute'?'°':'mm'}</span></div>
        <div class="ws-range"><input type="number" data-prop="min" max="${j.home??0}" step="any" aria-label="关节下限" value="${j.min}"> 至 <input type="number" data-prop="max" min="${j.home??0}" step="any" aria-label="关节上限" value="${j.max}"></div>`:''}
      ${j.name?`<p class="ws-help">ROS 关节　${escape(j.name)}${j.mimic?'　跟随 '+escape(j.mimic.name):''}</p>`:''}
      <p class="ws-help">子件跟随父件移动和旋转。进入仿真后，可用关节滑块或 ROS 2 指令控制。</p>
    `}
    </fieldset>`;
}
export function templateList(){
  return `<button data-cmd="go2" class="ws-go2-link">
    <svg viewBox="0 0 76 46" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <path d="M23 16l7 12-6 11m28-23 9 11-7 12" stroke-width="4.3" opacity=".45"/>
      <path d="M7 11q1-5 7-5h44q6 0 6 6l-1 6H10q-5 0-3-7Z" fill="currentColor" stroke-width="3"/>
      <path d="M8 6h7l-3 12H5z" fill="#192e53"/><path d="M8 11h3" stroke="#bdedff" stroke-width="1.6"/>
      <path d="M16 16l7 13-8 12m43-25 10 12-7 13" stroke-width="4"/>
      <g fill="white" stroke-width="2.5"><circle cx="16" cy="15" r="4"/><circle cx="58" cy="15" r="4"/></g>
      <path d="M14 41.5h2m44 0h2" stroke="#192e53" stroke-width="4.4"/>
    </svg>
    <span><b>宇树 Go2</b><small>官方 URDF · 12 轴 · 步态与示教</small></span>
    <strong>加载模型</strong>${icon('import')}
  </button>
  <div class="ws-templates">
    <button data-kit="empty" class="ws-new-kit"><div>${icon('new')}</div><b>从空白搭建</b><small>自己选车架、轮组和控制器</small></button>
    ${kitInfo.map(([kind,name,description])=>`<button data-kit="${kind}">${tile(kind,true)}<b>${name}</b><small>${description}</small></button>`).join('')}
  </div>`;
}
export const guide=`<div class="ws-copy">
  <h3>搭起自己的机器</h3>
  <p>点「新建」，选空白或整机模板。点击零件添加，或将零件拖到画面上的安装面。左键拖动零件可在同一高度平移，按住 Alt 拖动空白处可旋转视角。右键平移，滚轮缩放，双击零件聚焦。</p>
  <p>左侧为零件库，右侧为装配树和属性。坐标单位为毫米，X 向左，Y 向上，Z 向前。轮组以轴心为原点，车架以安装面为原点。左右轮应分布在 X 的两侧。隐藏和拆解仅影响编辑视图。</p>
  <h3>模型和活动关节</h3>
  <p>点左下角「设计底板」，输入板材和支柱尺寸，设置最多六组孔位。可直接放入装配，或导出 STEP、DXF 和钻孔表。拆分实体前可以在属性栏再次编辑参数。</p>
  <p>ROS 机器人可单独导入基础几何体 .urdf，或把描述文件和引用的 STL、OBJ、静态 DAE 一起放入 ZIP。导入会新建项目，按连杆和关节组装。Xacro 请先展开。电机、传感器和运动方式需在装配树里核对。</p>
  <p>可导入 STEP、STL、OBJ、单文件 GLB 和 PiLab 装配。SOLIDWORKS 原件先另存为 STEP。多实体装配可选「拆分 STEP」，按组或实体取出零件。先定位，再选「装配与关节」，指定父件、转轴和行程。导入的轮子以外包框中心为轴心，直径按未旋转的 Y 高度计算。</p>
  <h3>操作快捷键</h3>
  <p>「尺寸 mm」沿零件自身的坐标轴修改大小。取消等比可分别修改三轴。下方外形尺寸按当前姿态计算。点击「测距」后依次点选两个模型表面，读取三维直线距离和各轴差值。</p>
  <p>V 选择　G 移动　R 旋转　M 测距　E 拆解　F 适应视图　/ 搜索<br>Ctrl + D 复制　Del 删除　Ctrl + Z 撤销　Ctrl + Y 重做<br>Ctrl + S 下载项目　Esc 取消选择或退出测距</p>
  <h3>保存和仿真</h3>
  <p>点击「运行仿真」，在「编程」里添加动作。可在浏览器按步骤运行，也可先连接 ROS 2，打开 Linux 终端，用同一组动作控制机器。切出仿真会停车并断开 ROS 2。</p>
  <p>在「关节」中可记录多轴姿态。六轴机械臂还可以按夹爪坐标定位。「布置场地」支持按米输入 ROS 坐标、移动物件和撤销。可在不同机器人间导出、导入场地。</p>
  <p>Ctrl+S 下载可编辑的项目，含动作、姿态和场地。模型原文件合计超过 64 MiB 时会自动打包为 .robot.zip。</p>
  <p>项目自动保存在本浏览器中。换电脑或清理浏览器前请导出项目文件。仿真采用运动学和简化碰撞，尺寸和轮速会影响运动。线束与电源等用来验证空间布局。请在实机上复核结构、电气和受力。</p></div>`;
