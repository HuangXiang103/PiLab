import * as T from 'three';
import {shell,card,tree,inspector,button,icon,escape,tile,templateList,guide} from './ui.js';
import {createViewport,round} from './viewport.js';
import {catalog,mount,wheelKinds,kindName} from './parts.js';
import {proposed,snapshot,dupName,part as makePart} from './kits.js';
import {solids,partitions,splitPart} from './step.js';
import {choose} from '../library/picker.js';
import {matches} from '../library/names.js';
import {displayName,locale} from '../i18n/locale.js';
import {devices} from '../library/definitions.js';
import {repo,revision,fileName as go2File} from './go2-source.js';
import {fresh,copy,uid,listProjects,readProject,writeProject,deleteProject,
  cleanName,changePose,saveBlob,projectBlob,loadFile,inspect,limit} from './projects.js';

const measure=b=>b.getSize(new T.Vector3()).toArray().map(n=>+n.toFixed(1)).join(' × ')+' mm';
const hasEditorFocus=()=>document.activeElement?.matches('input,textarea,select,[contenteditable]');
export async function createStudio(host,connectROS,endpoints){
  host.innerHTML=shell();
  const root=host.querySelector('.ws-edit'),sim=host.querySelector('.ws-sim'),modal=host.querySelector('dialog');
  const ui=Object.fromEntries([...root.querySelectorAll('[data-ui]')].map(n=>[n.dataset.ui,n]));
  const cmd=id=>root.querySelector('[data-cmd="'+id+'"]');
  let doc=fresh('rover'),id=null,tab='pose',mode='select',pending=null,filter=0,expanded=false,drag=null;
  let undo=[],redo=[],saveSerial=0,saving=Promise.resolve(),notifier,locked=false,simulation=null,showScale=false;
  const part=()=>doc.parts.find(p=>p.id===id);
  const stage=createViewport(ui.stage,{select,begin,drag:dragPose,commit});
  const small=()=>matchMedia('(max-width:990px)').matches;
  const info=(text,error=false)=>{
    clearTimeout(notifier);ui.toast.textContent=text;ui.toast.hidden=false;ui.toast.classList.toggle('error',error);
    notifier=setTimeout(()=>ui.toast.hidden=true,error?7300:2700);
  };
  function display(title,html,cls=''){
    modal.className='ws-modal '+cls;
    modal.innerHTML=`<div class="ws-modal-head"><b>${escape(title)}</b>${button('close','close','关闭')}</div><div class="ws-modal-body">${html}</div>`;
    if(!modal.open)modal.showModal();modal.querySelector('.ws-modal-body').scrollTop=0;
  }
  function error(e){console.error(e);info(e?.message||String(e),true);}
  function markSaved(){ui.saved.innerHTML=icon('cloud')+'已保存到本机';}
  function store(){
    const v=++saveSerial,record=copy(doc);
    ui.saved.textContent='保存中';
    saving=saving.catch(()=>{}).then(()=>writeProject(record));
    saving.then(()=>{
      if(v===saveSerial)markSaved();
    },()=>{
      ui.saved.innerHTML=icon('warn')+'未保存';
      info('本机存储不可用，请用「导出」备份项目。',true);
    });
  }
  const snap=()=>({doc:copy(doc),id});
  function begin(){pending=snap();}
  function commit(){
    if(!pending)return;
    undo.push(pending);pending=null;redo=[];
    if(undo.length>50)undo.shift();
    refresh();store();
  }
  function collapse(){
    if(!expanded)return;
    expanded=false;cmd('explode').classList.remove('on');stage.collapse();
  }
  function update(fn,fit=false){
    collapse();const old=snap();
    try{
      fn();
      if(doc.parts.length>limit)throw Error('单个项目最多 '+limit+' 件。');
      pending=old;commit();if(fit)stage.home();
    }catch(e){doc=old.doc;id=old.id;pending=null;refresh();throw e;}
  }
  function restore(from,to){
    if(!from.length)return;collapse();
    const {program,poses,terrain}=doc;
    to.push(snap());({doc,id}=from.pop());Object.assign(doc,{program,poses,terrain});refresh();store();
  }
  function setDoc(newDoc,persist=true){
    collapse();doc=newDoc;id=null;undo=[];redo=[];tab='pose';pending=null;
    tool('select');refresh(true);if(persist)store();
  }
  function tool(k){
    mode=k;stage.mode(k);
    for(const t of ['select','move','rotate','measure'])cmd(t).classList.toggle('on',t===k);
    ui.hint.textContent=({select:'拖动零件调整位置，拖动空白处旋转视角',move:'选中零件，沿坐标轴移动或拖动平面滑块',rotate:'选中零件，拖动圆环旋转',measure:'在模型表面点两次测距，可拖动旋转视角，Esc 退出'})[mode];
  }
  function panel(goTo=false){
    const scroll=ui.tree.scrollTop;
    ui.tree.innerHTML=tree(doc.parts,id);ui.tree.scrollTop=scroll;
    const pos=ui.props.scrollTop;
    const baseSize=stage.items.get(id)?.baseSize;
    ui.props.innerHTML=inspector(doc,part(),tab,baseSize,showScale);ui.props.scrollTop=goTo?0:pos;
    for(const input of ui.props.querySelectorAll('[data-field=dim]'))if(!baseSize[+input.dataset.axis]){
      input.disabled=true;input.title='该方向没有厚度，无法缩放';
    }
    if(part()){
      if(!part().uniform&&part().uniform!==undefined) {
        const el=ui.props.querySelector('[data-prop=uniform]');if(el)el.checked=false;
      }
      if(part().locked)ui.props.querySelector('[data-cmd=remove]').disabled=true;
    }
    ui.props.closest('.ws-inspect').classList.toggle('selected',!!part());
    if(id)ui.tree.querySelector('.chosen')?.scrollIntoView({block:'nearest'});
    showSize();
  }
  function showSize(){
    ui.size.textContent=doc.parts.length?'整机  '+measure(stage.bounds):'毫米 · mm';
    const n=ui.props.querySelector('[data-ui=partSize]');
    if(n&&stage.items.has(id))n.textContent='外形尺寸  '+measure(stage.items.get(id).bounds);
  }
  function refresh(fit=false){
    if(!part()){id=null;tab='pose';}
    stage.sync(doc.parts,id,fit);
    panel();
    ui.name.toggleAttribute('data-verbatim',!!doc.customName);
    ui.name.textContent=doc.name;ui.count.textContent=doc.parts.length;
    cmd('undo').disabled=!undo.length;cmd('redo').disabled=!redo.length;
    cmd('run').disabled=!doc.parts.length;cmd('explode').disabled=doc.parts.length<2;
    ui.empty.hidden=!!doc.parts.length;
    const tests=inspect(doc,stage.items);
    ui.check.classList.toggle('warn',!!tests.length);
    ui.check.innerHTML=tests.length?icon('warn')+tests.length+' 项待检查':icon('ok')+'装配检查通过';
  }
  function select(next,scroll=false){
    if(next!==id){tab='pose';scroll=true;}
    id=next;stage.select(id);panel(scroll);
  }
  function dragPose(item,p,r){
    if(!pending||locked)return;
    changePose(doc.parts,item,p,r,pending.doc.parts);
    stage.sync(doc.parts,id);
    for(const input of ui.props.querySelectorAll('[data-field]')){
      const k=input.dataset.field,a=+input.dataset.axis;
      if(['p','r'].includes(k))input.value=round(part()[k][a]);
    }
    showSize();
  }
  function library(){
    const q=ui.query.value.trim().toLowerCase().replace(/\s+/g,'');
    const list=Object.values(catalog).filter(p=>(!filter||filter===p.cat)&&matches(p,q));
    ui.library.innerHTML=list.map(p=>card(p.kind)).join('')||
      '<div class="ws-help">此分类没有匹配零件。<button data-cmd="clearQuery">查看全部</button></div>';
    for(const b of root.querySelectorAll('[data-filter]'))b.classList.toggle('on',+b.dataset.filter===filter);
    ui.library.scrollTop=0;
  }
  function suggest(k){
    const p=proposed(k,stage.items);
    if(!['pi','lidar','camera','s3mini','s3wroom','lolin32','sonar','c3mini','stop','motor','pan','lamp','servo','gimbal','clamp','cube','column','cylinder','ball','bracket'].includes(k)&&(!devices[k]||wheelKinds.includes(k)))return p;
    const b=new T.Box3().setFromObject(mount(p));
    const obstacles=[...stage.items.values()].filter(o=>o.bounds.max.y>p.p[1]+3&&!['frame','deck','base','dog','drone'].includes(o.part.kind));
    function free(box){return !obstacles.some(o=>box.intersectsBox(o.bounds));}
    if(free(b))return p;
    const support=[...stage.items.values()].find(o=>['frame','deck','base','dog','drone','file'].includes(o.part.kind));
    if(support){
      const bb=support.bounds;
      const options=[];
      for(let dx=-100;dx<=100;dx+=5)for(let dz=-150;dz<=150;dz+=5){
        const t=b.clone().translate(new T.Vector3(dx,0,dz));
        if(t.min.x<bb.min.x||t.max.x>bb.max.x||t.min.z<bb.min.z||t.max.z>bb.max.z)continue;
        if(free(t))options.push({dx,dz,d:dx*dx+dz*dz});
      }
      const best=options.sort((a,b)=>a.d-b.d)[0];
      if(best){p.p[0]+=best.dx;p.p[2]+=best.dz;return p;}
    }
    p.p[0]=Math.round(stage.bounds.max.x-b.min.x+p.p[0]+15);p.p[1]=0;
    return p;
  }
  const reveal=()=>{if(small())root.classList.remove('lib-open','tree-open');};
  function addPart(p){
    update(()=>{doc.parts.push(p);id=p.id;tab='pose';},!doc.parts.length);
    const b=stage.items.get(p.id).bounds;
    const c=b.getCenter(new T.Vector3()),dist=c.length();
    if(dist>260||doc.parts.length<4)stage.frame();
    select(id,true);reveal();
    info('已添加 '+p.name+'，拖动可调整位置');
  }
  function duplicate(reflect=false){
    if(!part())return;
    const q=snapshot(part());q.id='p'+uid().replaceAll('-','').slice(0,12);
    q.name=dupName(doc.parts,q.name);q.locked=q.hide=false;
    if(reflect){
      q.p[0]=-q.p[0];q.r[1]=wheelKinds.includes(q.kind)?(q.r[1]+180)%360:-q.r[1];
      q.r[2]=-q.r[2];
      if(q.kind==='drive'){q.asset=q.asset.clone();q.asset.children[0].scale.x*=-1;q.mirror=!q.mirror;}
      if(!q.p[0])q.p[0]=round(stage.items.get(id).bounds.getSize(new T.Vector3()).x+5);
    }else q.p[0]+=round(stage.items.get(id).bounds.getSize(new T.Vector3()).x+5);
    addPart(q);
  }
  function remove(){
    if(!part())return;
    if(part().locked){info('请先解锁零件');return;}
    const parent=part().parent;
    update(()=>{
      doc.parts=doc.parts.filter(o=>o.id!==id);
      for(const p of doc.parts)if(p.parent===id)p.parent=parent;
      id=null;
    });
  }
  function seat(){
    const item=stage.items.get(id);
    if(!item)return;
    const b=item.bounds;
    let y=0;
    for(const o of stage.items.values()){
      const a=o.bounds;
      if(o===item||a.max.y>b.max.y||!o.node.visible)continue;
      if(a.min.x<b.max.x&&a.max.x>b.min.x&&a.min.z<b.max.z&&a.max.z>b.min.z)y=Math.max(y,a.max.y);
    }
    const p=part().p.slice();p[1]=round(p[1]+y-b.min.y);
    update(()=>changePose(doc.parts,id,p));
  }
  async function importFiles(files){
    if(!files.length||locked)return;
    if(files.some(f=>/\.(json|zip|urdf)$/i.test(f.name))&&files.length!==1){info('请单独打开一个项目或机器人描述包',true);return;}
    locked=true;
    const label=files[0].name;
    info('正在读取 '+label+'…');
    try{
      const parts=[];
      for(const file of files){
        const bundle=await loadFile(file);
        if(bundle.doc){
          await saving.catch(()=>{});setDoc(bundle.doc);info('已作为独立项目打开 '+doc.name);return;
        }
        const p=bundle.part;p.name=dupName([...doc.parts,...parts],p.name);
        if(doc.parts.length||parts.length){
          const b=new T.Box3().setFromObject(p.asset);
          p.p[0]=(parts.length?Math.max(...parts.map(o=>o.p[0]+new T.Box3().setFromObject(o.asset).max.x)):stage.bounds.max.x)+14-b.min.x;
        }
        parts.push(p);
      }
      update(()=>{doc.parts.push(...parts);id=parts.at(-1).id;tab='pose';},true);
      select(id,true);reveal();info('导入完成，可在「装配与关节」设置它的作用。');
    }catch(e){error(e);}finally{locked=false;}
  }
  function openGo2(){
    display('宇树 Go2',`<div class="ws-copy ws-go2">
      <h3>四足步行与姿态示教</h3>
      <p>新建可编辑的 42 连杆项目，包含 12 个关节、前置相机、平面激光扫描和 5 帧抬爪动作。仅做运动学模拟，不连接真机。</p>
      <p>工作台从 <a href="${repo}/tree/${revision}/robots/go2_description" target="_blank" rel="noreferrer">Unitree Robotics</a> 下载约 26 MB 的描述与网格，逐个校验后保存到本机项目。模型许可为 <a href="${repo}/blob/${revision}/LICENSE" target="_blank" rel="noreferrer">BSD-3-Clause</a>.</p>
      <p>已有 Unitree-Go2.zip 时可以直接选文件。也可以在项目目录运行 <code>npm run go2</code> 生成离线包。</p>
      <progress hidden max="9" value="0"></progress><div role="status" aria-live="polite"></div>
      <div class="ws-action-row">${button('import','folder','选择离线包','选择离线包')}
        <button data-go2-load class="ws-primary">${icon('import')}下载并打开</button></div>
      </div>`);
    const status=modal.querySelector('[role=status]'),meter=modal.querySelector('progress');
    const load=modal.querySelector('[data-go2-load]');
    load.onclick=()=>{
      load.disabled=true;meter.hidden=false;meter.value=0;status.textContent='正在读取官方模型…';
      const worker=new Worker(new URL('./go2-worker.js',import.meta.url),{type:'module'});
      const cancel=()=>{worker.terminate();modal.removeEventListener('close',cancel);};
      modal.addEventListener('close',cancel);
      const failed=integrity=>{
        cancel();meter.hidden=true;load.disabled=false;
        status.textContent=integrity?'模型校验失败，请重新获取官方文件。':'下载失败，请检查网络或选择离线包。';
      };
      worker.onerror=e=>{e.preventDefault();failed(false);};
      worker.onmessage=async({data})=>{
        if(!modal.open||!status.isConnected){cancel();return;}
        if(data.error){failed(data.integrity);return;}
        if(data.model){
          cancel();modal.close();
          await importFiles([new File([data.model],go2File,{type:'application/zip'})]);
          return;
        }
        meter.value=data.count;status.textContent=data.count+' / '+data.total+' · '+data.path;
      };
    };
  }
  function splitSTEP(){
    const original=part();
    if(!original||original.locked||solids(original.asset).length<2)return;
    if(original.joint||doc.parts.some(o=>o.parent===id)){
      info('请先解除此零件的活动关节和子件，再拆分。',true);return;
    }
    collapse();
    const grouped=partitions(original.asset,true),single=partitions(original.asset,false);
    const canGroup=grouped.length>1&&grouped.length<single.length;
    ui.toast.hidden=true;
    for(const row of [...grouped,...single]){
      row.bounds.min.multiply(new T.Vector3(...original.s));row.bounds.max.multiply(new T.Vector3(...original.s));
    }
    display('拆分 STEP 装配',`<div class="ws-separate-body">
        <p>保留原有位置、旋转和尺寸。勾选的条目会独立成零件，其余实体保留为一件。</p>
        <div class="ws-split-mode">
          ${canGroup?`<button data-mode="group">装配分组 · ${grouped.length}</button>`:''}
          <button data-mode="solid">逐个实体 · ${single.length}</button>
        </div>
        <label class="ws-split-all"><input type="checkbox" data-split="all">全选 <span></span></label>
        <div class="ws-solids"></div>
        <p data-split="result"></p>
        <div class="ws-action-row"><button data-cmd="close">取消</button><button data-split="apply" class="ws-primary">确认拆分</button></div>
      </div>`,'ws-step-modal');
    const list=modal.querySelector('.ws-solids'),toggle=modal.querySelector('[data-split=all]');
    const submit=modal.querySelector('[data-split=apply]'),result=modal.querySelector('[data-split=result]');
    const preview=solids(stage.items.get(id).node),materials=preview.map(o=>o.material);
    const highlight=new T.MeshStandardMaterial({color:0x2c70ff,emissive:0x193fbe,side:T.DoubleSide});
    const focus=indices=>{
      const ids=new Set(indices);
      preview.forEach((o,i)=>o.material=ids.has(o.userData.stepId)?highlight:materials[i]);
      stage.request();
    };
    modal.addEventListener('close',()=>{focus([]);highlight.dispose();},{once:true});
    let rows,chosen;
    function summary(){
      chosen=[...list.querySelectorAll('input:checked')].map(input=>rows[+input.value]);
      toggle.checked=chosen.length===rows.length;toggle.indeterminate=chosen.length>0&&!toggle.checked;
      toggle.nextElementSibling.textContent='已选 '+chosen.length+' 项';
      const count=chosen.length+(toggle.checked?0:1),total=doc.parts.length+count-1;
      submit.disabled=count<2||total>limit;
      result.textContent=total>limit?'此项目最多可装配 '+limit+' 件，请少选一些实体。':
        count<2?'请勾选要分出的零件。':'将得到 '+count+' 个零件，可独立移动、改名和绑定关节。';
    }
    function selectMode(mode){
      rows=mode==='group'?grouped:single;
      for(const btn of modal.querySelectorAll('[data-mode]'))btn.classList.toggle('on',btn.dataset.mode===mode);
      list.innerHTML=rows.map(({name,bounds,indices},i)=>`<label>
        <input type="checkbox" value="${i}" ${rows.length+doc.parts.length-1<=limit?'checked':''}>
        <div><b>${escape(name)}</b><small>${measure(bounds)}${indices.length>1?' · '+indices.length+' 个实体':''}</small></div></label>`).join('');
      [...list.children].forEach((label,i)=>label.onmouseenter=()=>focus(rows[i].indices));
      list.scrollTop=0;focus([]);summary();
    }
    for(const btn of modal.querySelectorAll('[data-mode]'))btn.onclick=()=>selectMode(btn.dataset.mode);
    list.onchange=summary;list.onmouseleave=()=>focus([]);
    toggle.onchange=()=>{for(const el of list.querySelectorAll('input'))el.checked=toggle.checked;summary();};
    submit.onclick=()=>{
      if(submit.disabled)return;
      const groups=chosen.slice(),remaining=rows.filter(r=>!chosen.includes(r));
      if(remaining.length)groups.push({name:original.name+' 余件',indices:remaining.flatMap(r=>r.indices)});
      try{
        const pieces=splitPart(original,groups,makePart);
        update(()=>{
          const i=doc.parts.indexOf(original);doc.parts.splice(i,1);
          for(const [j,p] of pieces.entries()){
            p.name=dupName(doc.parts,cleanName(p.name));doc.parts.splice(i+j,0,p);
          }
          id=pieces[0].id;tab='pose';
        });
        modal.close();info('已拆分成 '+pieces.length+' 件，可在装配树中选择。');
      }catch(e){result.textContent=e.message;}
    };
    selectMode(canGroup?'group':'solid');
  }
  async function plateSettings(replace=false){
    const original=replace?part():null;
    if(replace&&(!original?.plate||original.locked))return;
    collapse();
    const {designPlate}=await import('./plate-dialog.js');
    designPlate(modal,display,original?.plate,async(file,spec,active)=>{
      const {part:piece}=await loadFile(file);
      if(!active())return;
      piece.plate=spec;
      if(!original){
        if(doc.parts.length)piece.p[0]=round(stage.bounds.max.x+spec.width/2+15);
        piece.name=dupName(doc.parts,piece.name);
        addPart(piece);stage.home();return;
      }
      if(!doc.parts.includes(original))throw Error('项目已经更改，请重新打开底板设计。');
      // Keep the local bottom plane stationary as the height changes.
      const old=original.plate,prev=(old.height+Math.max(...old.sets.map(s=>s.rise)))/2;
      const delta=new T.Vector3(0,(piece.p[1]-prev)*original.s[1],0)
        .applyEuler(new T.Euler(...original.r.map(T.MathUtils.degToRad)));
      update(()=>{
        if(original.name===original.file.name.slice(0,-5))original.name=piece.name;
        original.p=original.p.map((v,i)=>v+delta.getComponent(i));
        original.file=file;original.asset=piece.asset;original.plate=spec;
      });
      select(original.id,true);
      info('已更新底板，请复核安装件位置与缩放比例。');
    });
  }
  async function alignPi(){
    const base=part(),spec=base?.plate;
    const mount=spec?.sets.find(s=>s.pitchX===58&&s.pitchZ===49&&s.rise>0);
    if(!mount||base.s.some(v=>Math.abs(v-1)>1e-6)){
      info('需要原始比例和 58 × 49 mm 的四个支柱。',true);return;
    }
    const attached=doc.parts.find(p=>p.parent===base.id&&p.kind==='legacyPi');
    if(attached?.locked||attached?.joint||attached?.s.some(v=>Math.abs(v-1)>1e-6)){
      info('请先解锁树莓派、解除活动关节并恢复原始比例。',true);return;
    }
    const high=spec.height+Math.max(...spec.sets.map(s=>s.rise));
    // Board holes lie at X = -39 and +19 mm. createPi's origin is the PCB top.
    const offset=new T.Vector3(mount.x+10,spec.height+mount.rise+1.6-high/2,mount.z)
      .applyEuler(new T.Euler(...base.r.map(T.MathUtils.degToRad)));
    const pos=base.p.map((v,i)=>v+offset.getComponent(i));
    if(attached){
      update(()=>changePose(doc.parts,attached.id,pos,base.r));select(attached.id,true);
    }else{
      const {make}=await import('../assembly.js'),{node}=await make('pi','Raspberry Pi 4B');
      if(!doc.parts.includes(base)||base!==part())return;
      addPart(makePart('legacyPi',...pos,{r:base.r.slice(),parent:base.id,asset:node,
        name:dupName(doc.parts,'Raspberry Pi 4B'),customName:true}));
    }
    stage.home();info('已对齐树莓派的四个安装孔，请核对周围间隙。');
  }
  function showChecks(){
    collapse();const rows=inspect(doc,stage.items);
    display('装配检查',`<div class="ws-copy"><h3>${rows.length?rows.length+' 项需要复核':'当前检查通过'}</h3>
      ${rows.map(o=>`<button class="ws-issue" data-issue="${o.id||''}">${icon('warn')}${escape(o.text)}${o.id?icon('right'):''}</button>`).join('')}
      <p>检查驱动轮左右分布、足端高度、重复摆件和部分电子模块的外包框重叠。点击问题可定位零件。</p>
      <p>结果用于布置参考，不能覆盖实际装配公差、电气连接、动态干涉与载荷。</p></div>`);
  }
  async function projects(){
    await saving.catch(()=>{});
    const entries=await listProjects();
    display('本机项目',`<div class="ws-projects">${entries.map(row=>`<div>
      <button data-project="${row.id}">${tile(row.kit,true)}
      <span><b><span${row.customName?' data-verbatim':''}>${escape(row.name)}</span>${row.id===doc.id?' · 当前':''}</b><small>${row.count} 个零件　${new Date(row.updated).toLocaleString(locale(),{hour12:false})}</small></span></button>
      ${row.id===doc.id?'':`<button data-delete="${row.id}" title="删除项目">${icon('trash')}</button>`}</div>`).join('')}</div>
      <div class="ws-action-row">${button('new','new','新建机器人','新建')+button('fork','copy','复制当前项目','复制为新项目','ws-primary')}</div>`);
  }
  function exportMenu(){
    display('导出机器人',`<div class="ws-exports">
    <button data-download="project">${icon('save')}<span><b>可编辑的项目文件</b><small>.robot.json · 包含导入的模型，能在另一台电脑打开</small></span></button>
    <button data-download="archive">${icon('folder')}<span><b>完整项目包</b><small>.robot.zip · 保留原始模型、装配和动作，支持 256 MiB 模型</small></span></button>
    <button data-download="urdf" ${doc.parts.length?'':'disabled'}>${icon('joint')}<span><b>ROS 机器人描述</b><small>.zip · URDF、STL 网格、关节和零件清单</small></span></button>
    <button data-download="bom" ${doc.parts.length?'':'disabled'}>${icon('list')}<span><b>零件清单</b><small>.csv · 名称、尺寸、安装位置、角度和父件</small></span></button>
    </div>`);
  }
  async function download(type){
    const record=copy(doc);const filename=cleanName(displayName(doc));
    modal.close();
    if(type==='project'||type==='archive'){
      const blob=await projectBlob(record,type==='archive'),zip=blob.type==='application/zip';
      saveBlob(blob,filename+(zip?'.robot.zip':'.robot.json'));
      if(zip&&type==='project'){info('装配较大，已自动导出为完整项目包。');return;}
    }else{
      info('正在准备 '+(type==='urdf'?'机器人描述和三维网格':'零件清单')+'…');
      const {savePackage}=await import('./robot-export.js');
      saveBlob(await savePackage(record,type),filename+(type==='urdf'?'.zip':'.csv'));
    }
    info('已生成下载文件');
  }
  function mobileSide(on){
    root.classList.toggle('lib-open',on==='lib');root.classList.toggle('tree-open',on==='tree');
    if(on)root.classList.remove('no-'+on);
  }
  async function run(){
    if(!doc.parts.length||locked)return;
    collapse();info('正在准备实验场景…');
    locked=true;
    try{
      if(!simulation){
        const {createSimulation}=await import('../robots.js');
        simulation=createSimulation(sim,connectROS,returnToEdit,endpoints);
      }
      root.hidden=true;sim.hidden=false;ui.toast.hidden=true;
      simulation.load(copy(doc),steps=>{
        doc.program=steps.map(s=>({...s}));store();
      },poses=>{doc.poses=poses;store();},terrain=>{doc.terrain=terrain;store();});
    }catch(e){returnToEdit();error(e);}finally{locked=false;}
  }
  function returnToEdit(){
    simulation?.pause();sim.hidden=true;root.hidden=false;stage.resize();stage.request(true);
  }
  const actions={
    go2:openGo2,
    openChip:()=>endpoints.lab('chip',part().kind),
    openSignal:()=>endpoints.lab('signal',part().kind),
    openBench:()=>endpoints.lab('circuit',part().kind),
    openLinux:()=>endpoints.lab('linux',part().kind),
    new:()=>display('新建机器人',templateList(),'ws-wide'),
    projects,guide:()=>display('工作台操作指南',guide),export:exportMenu,inspect:showChecks,
    rename:()=>{
      display('重命名机器人',`<form class="ws-form"><input maxlength="60" aria-label="机器人名称" value="${escape(displayName(doc))}"><button class="ws-primary">保存</button></form>`);
      modal.querySelector('input').select();
      modal.querySelector('form').onsubmit=e=>{e.preventDefault();const name=cleanName(modal.querySelector('input').value);
        if(name!==displayName(doc))update(()=>{doc.name=name;doc.customName=true;});
        modal.close();};
    },
    close:()=>modal.close(),
    fork:()=>{const d=copy(doc);d.name=cleanName(doc.name+' 副本');d.id=uid();setDoc(d);modal.close();},
    import:()=>{modal.close();ui.file.click();},
    undo:()=>restore(undo,redo),redo:()=>restore(redo,undo),remove,dup:()=>duplicate(),mirror:()=>duplicate(true),
    none:()=>mode==='measure'?tool('select'):select(null),original:()=>update(()=>part().color=catalog[part().kind]?.finish??null),
    dim:()=>{showScale=false;panel();},factor:()=>{showScale=true;panel();},
    turn:()=>update(()=>{const r=part().r.slice();r[1]=(r[1]+90)%360;changePose(doc.parts,id,undefined,r);}),
    plate:()=>plateSettings(),editPlate:()=>plateSettings(true),alignPi,
    seat,split:splitSTEP,focus:()=>stage.focus(),center:()=>stage.home(),
    lock:()=>update(()=>part().locked=!part().locked),
    in:()=>stage.zoom(.8),out:()=>stage.zoom(1.25),
    full:()=>document.fullscreenElement?document.exitFullscreen():host.requestFullscreen(),
    select:()=>tool('select'),move:()=>{collapse();tool('move');},rotate:()=>{collapse();tool('rotate');},
    measure:()=>{collapse();tool(mode==='measure'?'select':'measure');},
    explode:()=>{if(mode==='measure')tool('select');expanded=!expanded;cmd('explode').classList.toggle('on',expanded);stage.toggleExplosion(expanded);
      ui.hint.textContent=expanded?'拆解视图仅用于观察，编辑时将自动合拢。':'拖动零件调整位置，拖动空白处旋转视角';},
    grid:()=>stage.grid(cmd('grid').classList.toggle('on')),
    labels:()=>stage.labels(cmd('labels').classList.toggle('on')),
    inventory:()=>choose({query:ui.query.value,cat:filter,onAdd:k=>{try{collapse();addPart(suggest(k));}catch(e){error(e);}}}),
    quickFrame:()=>addPart(suggest('frame')),clearQuery:()=>{filter=0;ui.query.value='';library();},
    showAll:()=>{if(doc.parts.some(p=>p.hide))update(()=>doc.parts.forEach(p=>p.hide=false));else info('所有零件均可见');},
    foldLib:()=>{if(small())reveal();else root.classList.add('no-lib');},
    foldTree:()=>{if(small())reveal();else root.classList.add('no-tree');},
    showLib:()=>mobileSide('lib'),showTree:()=>mobileSide('tree'),
    layout:()=>{const list=ui.library.classList.toggle('rows');cmd('layout').innerHTML=icon(list?'grid':'list');},
    run
  };
  host.addEventListener('click',async e=>{
    if(root.hidden||locked)return;
    const b=e.target.closest('button');
    if(!b){if(e.target===modal)modal.close();return;}
    const t=b.dataset;
    try{
      if(t.kit){modal.close();setDoc(fresh(t.kit));reveal();return;}
      if(t.project){const d=await readProject(t.project);modal.close();setDoc(d);return;}
      if(t.delete){
        const key=t.delete;
        display('移除本机项目',`<div class="ws-copy"><p>将从本浏览器删除这个项目，已下载的项目文件会保留。</p></div><div class="ws-action-row">${button('projects','back','取消删除','取消')}<button class="ws-danger" data-confirm="${key}">确认删除</button></div>`);return;
      }
      if(t.confirm){await deleteProject(t.confirm);await projects();return;}
      if(t.download){await download(t.download);return;}
      if(t.issue!==undefined){modal.close();if(t.issue){select(t.issue,true);stage.focus();}return;}
      if(t.piece){collapse();addPart(suggest(t.piece));return;}
      if(t.filter!==undefined){filter=+t.filter;library();return;}
      if(t.pick){select(t.pick);if(e.detail>1)stage.focus();return;}
      if(t.color){update(()=>part().color=t.color);return;}
      if(t.tab){tab=t.tab;panel();ui.props.scrollTop=0;return;}
      const row=b.closest('[data-row]');
      if(row&&t.cmd){
        const p=doc.parts.find(p=>p.id===row.dataset.row);
        update(()=>{if(t.cmd==='lock')p.locked=!p.locked;else p.hide=!p.hide;});return;
      }
      if(t.cmd&&Object.hasOwn(actions,t.cmd))await actions[t.cmd]();
    }catch(e){modal.close();error(e);}
  });
  ui.query.oninput=library;
  ui.file.onchange=()=>{const files=[...ui.file.files];ui.file.value='';importFiles(files);};
  ui.snap.onchange=()=>{stage.setSnap(+ui.snap.value);ui.snapLabel.classList.toggle('free',!+ui.snap.value);};
  ui.props.addEventListener('change',e=>{
    const el=e.target,key=el.dataset.prop,field=el.dataset.field,p=part();
    if(key==='uniform'&&p){p.uniform=el.checked;return;}
    if(field||['rpm','min','max'].includes(key)){
      if(el.value.trim()===''||!Number.isFinite(+el.value)||Math.abs(+el.value)>100000){
        panel();info('请输入有效的数值',true);return;
      }
    }
    try{
      update(()=>{
        if(field){
          const a=+el.dataset.axis,n=+el.value;
          if(field==='s'||field==='dim'){
            const scale=field==='dim'?n/stage.items.get(id).baseSize[a]:n;
            const uniform=ui.props.querySelector('[data-prop=uniform]').checked;
            const next=p.s.map((s,i)=>i===a?scale:uniform?s*scale/p.s[a]:s);
            if(next.some(x=>!Number.isFinite(x)||x<.0001||x>10000))throw Error('尺寸超出可缩放范围，请输入正数。');
            p.s=next;
          }else if(field==='pivot')p.joint.pivot[a]=n;
          else{
            const next=p[field].slice();next[a]=n;
            changePose(doc.parts,id,field==='p'?next:undefined,field==='r'?next:undefined);
          }
        }else if(key==='rpm')doc.rpm=Math.round(T.MathUtils.clamp(+el.value,10,600));
        else if(key==='name'){
          const name=cleanName(el.value,kindName(p.kind));
          if(name!==displayName(p)){p.name=name;p.customName=true;}
        }
        else if(key==='parent')p.parent=el.value||null;
        else if(key==='color')p.color=el.value;
        else if(key==='joint')p.joint=el.value==='fixed'?null:{type:el.value,axis:el.value==='wheel'?'X':'Y',pivot:[0,0,0],min:-90,max:90};
        else if(key==='axis')p.joint.axis=el.value;
        else if(key==='max'||key==='min'){
          p.joint[key]=+el.value;
          const home=p.joint.home??0;
          if(p.joint.max<home||p.joint.min>home||p.joint.min>=p.joint.max||Math.abs(+el.value)>10000)throw Error('范围应包含初始位置，上限必须大于下限。');
        }
      },field==='s'||field==='dim');
    }catch(err){info(err.message,true);}
  });
  ui.library.addEventListener('dragstart',e=>{
    const k=e.target.closest('[data-piece]')?.dataset.piece;
    if(!k)return;
    collapse();drag=proposed(k,stage.items);
    e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',k);
  });
  const endDrag=()=>{drag=null;stage.removeGhost();ui.cover.hidden=true;};
  root.addEventListener('dragend',endDrag);
  root.addEventListener('dragover',e=>{
    if(drag&&ui.stage.contains(e.target)){e.preventDefault();e.dataTransfer.dropEffect='copy';stage.ghostAt(e,drag);}
    else if(e.dataTransfer.types.includes('Files')){e.preventDefault();ui.cover.hidden=false;}
    else stage.removeGhost();
  });
  root.addEventListener('dragleave',e=>{if(!root.contains(e.relatedTarget)){stage.removeGhost();ui.cover.hidden=true;}});
  root.addEventListener('drop',e=>{
    e.preventDefault();
    if(drag&&ui.stage.contains(e.target)){
      const p=drag;p.p=stage.dropPosition(e,p);
      if(wheelKinds.includes(p.kind))p.r[1]=p.p[0]<0?180:0;
      endDrag();try{addPart(p);}catch(e){error(e);}
    }else{endDrag();if(e.dataTransfer.files.length)importFiles([...e.dataTransfer.files]);}
  });
  window.addEventListener('keydown',e=>{
    if(host.hidden||root.hidden||document.querySelector('dialog[open]')||locked||hasEditorFocus()||e.altKey||e.isComposing)return;
    const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
    const k=ctrl?({s:'download',d:'dup',z:e.shiftKey?'redo':'undo',y:'redo'})[key]:
      ({v:'select',g:'move',r:'rotate',m:'measure',e:'explode',f:'center',delete:'remove',escape:'none','/':'search'})[key];
    if(!k)return;
    e.preventDefault();if(e.repeat)return;
    if(k==='search'){mobileSide('lib');ui.query.focus();}
    else if(k==='download')download('project').catch(error);
    else if(!cmd(k)?.disabled)try{actions[k]();}catch(e){error(e);}
  });
  window.addEventListener('blur',endDrag);
  new MutationObserver(()=>{if(!host.hidden)stage.resize();else simulation?.pause();})
    .observe(host,{attributes:true,attributeFilter:['hidden']});
  library();
  try{
    const list=await listProjects();
    if(list.length){setDoc(await readProject(list[0].id),false);markSaved();}
    else setDoc(doc);
  }catch(e){setDoc(doc,false);info('上次本机项目未能读取，请检查浏览器存储或导入备份。',true);}
  return {importFiles:async files=>{if(!sim.hidden)returnToEdit();await importFiles(files);},
    resize:()=>stage.resize(),stop:()=>simulation?.pause()};
}
