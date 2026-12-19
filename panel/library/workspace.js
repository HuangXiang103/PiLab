import {locale,t} from '../i18n/locale.js';
import {localText} from './local-text.js';
import {icon} from '../studio/ui.js';

const errors={
  path:'仅可打开工程目录中的常规文件。',folder:'目录不存在，请刷新。',file:'文件不存在，请刷新。',
  name:'名称需要以文字或数字开头，可包含空格、点、加号、下划线和短横线。',size:'文件过大，最多 512 KiB。',
  type:'只支持源码、脚本、配置和文本文档。',many:'目录下的文件过多，请在终端整理后再试。',
  exists:'同名文件或目录已存在。',encoding:'请选择 UTF-8 文本文件。',io:'读写失败，请检查虚拟机空间与文件权限。',
  conflict:'磁盘上的文件已更新。请先下载当前草稿，再重新读取。',history:'未找到备份文件',
  project:'请输入 2 到 40 位小写字母、数字和下划线，以字母开头。',
  makefile:'当前目录没有 Makefile。请在源码目录构建，或使用终端。',
  busy:'构建尚未结束。',request:'无法完成请求。'
};
const kinds=[
  ['c','C','C 应用','采样换算与边界测试'],
  ['module','KO','内核驱动与设备树','平台驱动、sysfs 与设备树覆盖层'],
  ['cpp','C++','差速底盘控制','CMake、Ninja 和轮速单元测试'],
  ['iio','IIO','电压采集','发现 IIO 设备并读取电压通道'],
  ['can','CAN','轮速总线','临时 vcan 接口和双向轮速帧'],
  ['rtu','RTU','Modbus 电表','虚拟串口、保持寄存器和超时测试'],
  ['py','PY','Python 脚本','报警逻辑与单元测试'],
  ['ros','ROS','ROS 2 节点','Jazzy 速度发布与停车']
];
function connect(url,offline){
  let seq=0;
  const ws=new WebSocket(url),pending=new Map();
  function done(id,error,result){
    const req=pending.get(id);
    if(!req)return;
    pending.delete(id);clearTimeout(req.timer);
    if(error)req.reject(Error(error));else req.resolve(result);
  }
  ws.onmessage=({data})=>{
    const r=JSON.parse(data);
    if(r.chunk!=null){pending.get(r.id)?.output?.(r.chunk);return;}
    done(r.id,r.error&&(errors[r.error]||errors.request),r.result);
  };
  ws.onclose=()=>{
    for(const id of pending.keys())done(id,'工程连接中断，请下载未保存的草稿。');
    offline();
  };
  return {
    ready:new Promise((resolve,reject)=>{
      ws.onopen=resolve;ws.onerror=()=>reject(Error('工程连接中断，请下载未保存的草稿。'));
    }),
    close:()=>ws.close(),
    ask(op,fields,output){
      return new Promise((resolve,reject)=>{
        if(ws.readyState!==1)return reject(Error('工程连接中断，请下载未保存的草稿。'));
        const id=++seq;
        const timer=output?null:setTimeout(()=>done(id,'读取超时，请重新连接本地服务。'),65000);
        pending.set(id,{resolve,reject,timer,output});
        ws.send(JSON.stringify({id,op,...fields}));
      });
    }
  };
}
const btn=(id,title,ico='',cls='')=>`<button type="button" data-project="${id}" class="${cls}" title="${title}" aria-label="${title}">${ico?icon(ico):''}<span>${title}</span></button>`;
const markup=()=>`<div class="lx-window">
  <div class="lx-title">
    <div class="code-logo">&lt;/&gt;</div><b id="lx-title">Linux 工程</b>
    <small data-verbatim>pi@pilab　/　ARM64</small><div class="code-grow"></div>
    ${btn('newProject','新建工程','new','lx-primary')}
    ${btn('terminal','前往终端','terminal')+btn('close','关闭','close','lx-icon')}
  </div>
  <aside class="lx-side">
    <div class="lx-switch">${btn('projects','projects')+btn('work','work')}</div>
    <div class="lx-path">${btn('up','上级目录','back','lx-icon')}<code data-verbatim></code>${btn('refresh','刷新','undo','lx-icon')}</div>
    <div class="lx-create">${btn('new','新建文件','new')+btn('mkdir','新建目录','folder')+btn('upload','导入本地文件','import','lx-icon')}
      <input type="file" class="lx-local" hidden></div>
    <div class="lx-list" data-verbatim></div>
    <p>仅显示目录和源码文件。可在终端管理其他文件。</p>
  </aside>
  <section class="lx-main">
    <div class="lx-bar">${btn('menu','目录','folder','lx-icon')}
      <code data-verbatim></code><i hidden></i><div class="code-grow"></div>
      ${btn('find','查找','search','lx-icon')+btn('download','下载草稿','export','lx-icon')+btn('reload','重新读取','undo','lx-icon')}
      ${btn('save','保存','save','lx-primary')}
    </div>
    <div class="lx-file">
      <div class="lx-empty"><div class="lx-mark">${icon('folder')}</div>
        <h2>打开虚拟机中的工程</h2>
        <p>选择左侧目录或创建工程。保存的文件也可在 Linux 桌面和 VS Code 中打开。</p>
        <div class="lx-examples">
          ${btn('alarm','告警驱动','chip')+btn('bus','总线与 IIO','parts')+btn('ros','ROS 2 运动','play')+btn('sensor','采样应用','grid')}
        </div>
      </div>
      <div class="code-text" data-verbatim hidden></div>
    </div>
    <div class="lx-actions">
      <select class="lx-history" aria-label="版本历史"></select>${btn('restore','载入')}
      <div class="code-grow"></div>
      <select class="lx-make" aria-label="构建目标" data-verbatim>
        <option value="make">make</option><option value="test">make test</option><option value="run">make run</option>
        <option value="check">make check</option><option value="dtbo">make dtbo</option>
      </select>
      ${btn('build','保存并构建','play','lx-primary')+btn('stop','停止构建','close')+btn('logs','构建输出','terminal','lx-icon')}
    </div>
    <pre class="lx-log" data-verbatim role="log" aria-label="构建输出" hidden></pre>
  </section>
  <footer class="lx-foot">
    <b role="status">连接树莓派…</b><div class="code-grow"></div><small class="lx-cursor" data-verbatim></small>
    <small data-verbatim>UTF-8　LF　　Ctrl + S　　Ctrl + Enter</small>
  </footer>
  <dialog class="lx-prompt">
    <form><h3></h3>
      <code class="lx-dest" data-verbatim></code>
      <div class="lx-templates">${kinds.map(([id,tag,name,hint])=>`<label>
        <input type="radio" name="kind" value="${id}" ${id==='c'?'checked':''}><b>${tag}</b>
        <div><strong>${name}</strong><p>${hint}</p></div></label>`).join('')}</div>
      <label class="lx-new-name"><span>名称</span><input type="text" required maxlength="96" autocomplete="off"></label>
      <p class="lx-hint"></p><p class="lx-prompt-error" role="alert"></p>
      <div class="lx-form-buttons">${btn('cancel','取消')}<button type="submit" class="lx-primary">创建</button></div>
    </form>
  </dialog>
</div>`;

export async function openProjects({url,terminal}){
  const dlg=document.createElement('dialog');
  dlg.className='code-lab linux-projects';dlg.setAttribute('aria-labelledby','lx-title');dlg.innerHTML=markup();
  const q=s=>dlg.querySelector(s),button=id=>q('[data-project="'+id+'"]');
  const status=(msg,error=false)=>{
    const label=q('.lx-foot b');label.classList.toggle('lx-err',error);label.textContent=msg;
  };
  const history=q('.lx-history'),list=q('.lx-list'),log=q('.lx-log'),prompt=q('.lx-prompt'),input=q('.lx-new-name input');
  let editor,lib,channel,active,body='',folder='projects',dirty=false,pending=true,building=false,online=false;
  function controls(){
    const locked=pending||building;
    for(const b of dlg.querySelectorAll('[data-project],.lx-list button,select'))b.disabled=locked||!online;
    button('close').disabled=pending&&online;
    button('menu').disabled=locked;button('logs').disabled=false;
    for(const id of ['find','download'])button(id).disabled=!active||pending;
    for(const id of ['reload','build'])button(id).disabled=locked||!online||!active;
    button('save').disabled=locked||!online||!dirty;
    button('stop').hidden=!building;button('stop').disabled=!building||!online;
    button('build').hidden=building;
    button('up').disabled=locked||!online||!folder.includes('/');
    button('restore').disabled=history.disabled=locked||!online||!active?.history.length;
    q('.lx-make').disabled=locked||!online||!active;
    q('.code-text').inert=pending;
    q('.lx-bar i').hidden=!dirty;
    for(const root of ['work','projects'])button(root).setAttribute('aria-pressed',String(folder.split('/')[0]===root));
    for(const b of list.querySelectorAll('button'))b.setAttribute('aria-current',String(active?.path===b.dataset.path));
  }
  const unsaved=()=>!dirty||confirm(t('当前草稿未保存，确定放弃修改吗？'));
  const warn=e=>{if(dirty||building||pending){e.preventDefault();e.returnValue='';}};
  const quit=()=>{
    if(!dlg.open||(pending&&online)||!unsaved())return;
    if(building&&!confirm(t('关闭编辑器将停止构建，确定继续吗？')))return;
    dlg.close();return true;
  };
  dlg.oncancel=e=>{e.preventDefault();if(!q('.cm-search'))quit();};
  dlg.onclose=()=>{channel?.close();window.removeEventListener('beforeunload',warn);editor?.destroy();dlg.remove();};
  window.addEventListener('beforeunload',warn);
  button('close').onclick=quit;
  const busy=async fn=>{
    if(pending||building||!online)return;
    pending=true;controls();
    try{await fn();}
    catch(e){status(e.message,true);}
    finally{pending=false;controls();}
  };
  const ask=(op,fields,output)=>channel.ask(op,fields,output);
  const output=text=>{
    if(log.textContent.length>180000)log.textContent=log.textContent.slice(-120000);
    log.append(document.createTextNode(text));log.scrollTop=log.scrollHeight;
  };
  function versions(){
    history.replaceChildren();
    for(const name of active?.history||[]){
      const when=new Date(Number(name.slice(0,13))).toLocaleString(locale(),{hour12:false});
      history.add(new Option(when,name));
    }
    if(!history.length)history.add(new Option('暂无备份',''));
  }
  async function browse(path){
    const {entries}=await ask('list',{path});
    folder=path;
    q('.lx-path code').textContent='~/'+path;q('.lx-path code').title='~/'+path;
    list.replaceChildren();
    for(const item of entries){
      const b=document.createElement('button');b.type='button';b.className=item.folder?'lx-dir':'lx-src';
      b.innerHTML=(item.folder?icon('folder'):'<em></em>')+'<span></span>';
      b.querySelector('span').textContent=item.name;b.title=item.name;
      if(!item.folder)b.querySelector('em').textContent=item.name==='Makefile'?'MK':item.name.split('.').at(-1).slice(0,3).toUpperCase();
      b.dataset.path=folder+'/'+item.name;
      b.onclick=()=>item.folder?busy(()=>browse(b.dataset.path)):open(b.dataset.path);
      list.append(b);
    }
    list.scrollTop=0;controls();
  }
  const parent=path=>path.slice(0,path.lastIndexOf('/'));
  function mount(file){
    editor?.destroy();active=file;body=file.body;dirty=false;versions();
    q('.lx-empty').hidden=true;q('.code-text').hidden=false;log.hidden=true;
    q('.lx-bar code').textContent='~/'+file.path;q('.lx-bar code').title='~/'+file.path;
    q('.lx-make').value='make';
    editor=lib.createCodeEditor(q('.code-text'),{body,language:locale(),file:active.path,label:t('工程源码'),
      save:()=>save(false),build:()=>save(true),change:text=>{
        body=text;dirty=body!==active.body;
        status(dirty?'草稿有改动':'与磁盘一致');controls();
      },cursor:(line,col)=>q('.lx-cursor').textContent=`Ln ${line}　Col ${col}`});
    dlg.classList.remove('lx-menu');status('与磁盘一致');controls();
    requestAnimationFrame(()=>editor?.focus());
  }
  async function load(path){
    const file=await ask('read',{path});
    if(parent(path)!==folder)await browse(parent(path));
    mount(file);
  }
  function open(path){if(unsaved())busy(()=>load(path));}
  async function compile(){
    const path=parent(active.path),target=q('.lx-make').value;
    log.textContent='';log.hidden=false;
    pending=false;building=true;controls();status('正在构建…');
    try{
      const {code}=await ask('build',{path,target},output);
      status(code===0?'构建完成':code<0?'构建已停止':'构建失败，请查看输出。',code!==0);
      output('\n[exit '+code+']\n');
    }finally{building=false;}
  }
  function save(build){
    if(!active)return;
    busy(async()=>{
      if(dirty){
        status('正在写入…');
        active=await ask('save',{path:active.path,body,rev:active.rev});
        body=active.body;dirty=false;versions();status('已保存到项目');
      }else if(build){
        const latest=await ask('read',{path:active.path});
        if(latest.rev!==active.rev)throw Error(errors.conflict);
      }
      if(build)await compile();
    });
  }
  function create(op,upload){
    const project=op==='project',file=op==='new';
    if((file||project)&&!unsaved())return;
    q('.lx-templates').hidden=!project;q('.lx-prompt h3').textContent=upload?'导入本地文件':project?'新建工程':file?'新建文件':'新建目录';
    q('.lx-dest').textContent='~/'+(project?'projects':folder)+'/';
    q('.lx-prompt-error').textContent='';
    q('.lx-hint').textContent=upload?'在当前目录新建 UTF-8 文本文件。同名文件会保留。':project?errors.project:file?'可创建 .c、.h、.dts、.py、Makefile 等文件。':'在当前目录下创建文件夹。';
    input.placeholder=project?'motor_control':file?'main.c':'src';input.value=upload?.name||'';input.maxLength=project?40:96;
    const form=q('form'),submit=q('button[type=submit]');
    submit.disabled=false;
    form.onsubmit=async ev=>{
      ev.preventDefault();
      if(submit.disabled)return;
      const name=input.value.trim();
      if(!name)return;
      const template=q('input:checked').value;
      submit.disabled=true;button('cancel').disabled=true;
      try{
        const result=await ask(op,{path:folder,name,template,body:upload?.body});
        prompt.close();await browse(result.folder||parent(result.path));
        if(result.path)mount(result);
      }catch(e){
        if(prompt.open)q('.lx-prompt-error').textContent=e.message;
        else status(e.message,true);
      }finally{submit.disabled=false;button('cancel').disabled=false;}
    };
    prompt.showModal();input.focus();
  }
  button('cancel').onclick=()=>prompt.close();
  prompt.oncancel=e=>{if(q('button[type=submit]').disabled)e.preventDefault();};
  button('menu').onclick=()=>dlg.classList.toggle('lx-menu');
  button('newProject').onclick=()=>create('project');
  for(const op of ['new','mkdir'])button(op).onclick=()=>create(op);
  const local=q('.lx-local');
  button('upload').onclick=()=>local.click();
  local.onchange=()=>{
    const file=local.files[0];local.value='';
    if(file)busy(async()=>{
      const body=await localText(file,512*1024,errors.size,errors.encoding);
      if(dlg.open&&online)create('new',{name:file.name,body});
    });
  };
  for(const root of ['work','projects'])button(root).onclick=()=>busy(()=>browse(root));
  button('up').onclick=()=>busy(()=>browse(parent(folder)));
  button('refresh').onclick=()=>busy(()=>browse(folder));
  button('find').onclick=()=>editor?.find();
  button('save').onclick=()=>save(false);
  button('build').onclick=()=>save(true);
  button('logs').onclick=()=>{log.hidden=!log.hidden;};
  button('stop').onclick=()=>ask('stop',{}).catch(e=>status(e.message,true));
  button('restore').onclick=()=>{
    if(unsaved())busy(async()=>{
      const {body}=await ask('previous',{path:active.path,backup:history.value});
      editor.replace(body);status('已载入备份，点击保存后写入项目。');
    });
  };
  button('reload').onclick=()=>open(active.path);
  button('download').onclick=()=>{
    const link=document.createElement('a');
    link.download=active.path.split('/').at(-1);
    link.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),8000);
  };
  button('terminal').onclick=()=>{
    const path=active?parent(active.path):folder;
    // Preserve the user's prompt. The SSH terminal only inserts the command.
    if(quit())terminal('cd -- "$HOME"/\''+path.replaceAll("'","'\\''")+"'");
  };
  for(const [key,path] of Object.entries({alarm:'projects/pilab_alarm/pilab_alarm.c',bus:'projects/pilab_peripherals/pilab_bus.c',
    ros:'projects/ros/curve.py',sensor:'work/sensor.c'}))button(key).onclick=()=>open(path);
  (document.fullscreenElement||document.body).append(dlg);
  dlg.showModal();versions();controls();
  if(!url){
    pending=false;controls();status('请通过启动实验室.cmd 打开');
    q('.lx-empty h2').textContent='连接树莓派后可编辑工程';
    q('.lx-empty p').textContent='工程文件保存在虚拟机内。可在预演中查看支持的工程类型。';
    const grid=q('.lx-examples');
    grid.replaceChildren(...kinds.map(([key,tag,name])=>{
      const label=document.createElement('span');label.textContent=name;return label;
    }));return;
  }
  try{
    channel=connect(url,()=>{
      if(!dlg.open)return;
      online=false;pending=building=false;controls();status('工程连接中断，请下载未保存的草稿。',true);
    });
    [lib]=await Promise.all([import('/generated/editor.js'),channel.ready]);
    if(!dlg.open)return;
    await browse('projects');
    if(!dlg.open)return;
    online=true;status('已连接 · ARM64');
  }catch(e){status(e.message,true);}
  finally{pending=false;controls();}
}
