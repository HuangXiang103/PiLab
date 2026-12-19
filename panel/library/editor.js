import {locale,t} from '../i18n/locale.js';
import {localText} from './local-text.js';
import {families,sourceFile} from './targets.js';
import {profiles,engine} from './controller.js';
import {icon} from '../studio/ui.js';

// Request IDs keep source responses separate from the real-time serial stream.
export function sourceChannel(socket){
  let sequence=0;
  const waiting=new Map();
  function finish(id,ok,value){
    const req=waiting.get(id);if(!req)return;
    clearTimeout(req.timer);waiting.delete(id);
    if(ok)req.resolve(value);else req.reject(Error(value));
  }
  return {
    request(profile,operation,data={}){
      const ws=socket();
      if(ws?.readyState!==WebSocket.OPEN)return Promise.reject(Error('本地服务未连接'));
      return new Promise((resolve,reject)=>{
        const id=++sequence;
        const timer=setTimeout(()=>finish(id,false,'读取超时，请重新连接本地服务。'),8000);
        waiting.set(id,{resolve,reject,timer});
        ws.send(JSON.stringify({action:'source',id,profile,operation,...data}));
      });
    },
    reply(msg){if(msg.id)finish(msg.id,!msg.sourceError,msg.sourceError||msg.source);},
    close(){for(const id of waiting.keys())finish(id,false,'本地服务未连接');}
  };
}
const act=(key,label,cls='')=>`<button class="${cls}" type="button" data-source="${key}">${label}</button>`;
export async function editFirmware({profile,channel,live,compile,refresh}){
  const p=profiles[profile],file=sourceFile(profile),family=families[profile];
  const scope={
    esp32:'所有 ESP32 共用此文件。保存时会在本机备份上一版。',
    stm32:'所有 STM32 共用此文件。保存时会在本机备份上一版。',
    avr:'AVR 板卡共用此文件。保存时会在本机备份上一版。',
    pico:'Pico 与 Pico W 共用此文件。保存时会在本机备份上一版。'
  };
  const dlg=document.createElement('dialog');
  dlg.className='code-lab';
  dlg.setAttribute('aria-labelledby','firmware-title');
  dlg.innerHTML=`<div class="code-window">
    <div class="code-title">
      <div class="code-logo">&lt;/&gt;</div>
      <div><strong id="firmware-title">固件源码</strong><small>${p.name}　·　${engine(profile)}</small></div>
      <div class="code-grow"></div>
      ${act('find','查找')+act('import','打开文件')+act('download','下载草稿')}
      <input type="file" accept=".c,.cpp,.ino,.txt" hidden>
      <button type="button" data-source="close" title="关闭" aria-label="关闭">${icon('close')}</button>
    </div>
    <div class="code-nav">
      <div><span>${family==='esp32'?'C++':'C'}</span><code>${file}</code><i hidden></i></div>
      <div class="code-grow"></div>
      ${live?`<select aria-label="版本历史"></select>${act('restore','载入')+act('reload','重新读取')}`:'<b>离线草稿</b>'}
    </div>
    <div class="code-text" data-verbatim></div>
    <div class="code-foot">
      <span data-verbatim>UTF-8　LF</span><span class="code-cursor"></span>
      <div class="code-grow"></div><span>Ctrl + F</span>
      ${live?'<span>Ctrl + S</span><span>Ctrl + Enter</span>':''}
    </div>
    <div class="code-save"><div>
      <b role="status">正在读取源码…</b>
      <p>${!live?'本地预演可打开文件和下载草稿。启动本地服务后可保存和编译。':scope[family]}</p></div>
      <div class="code-grow"></div>
      ${live?act('save','保存')+act('build','保存并编译','code-primary'):act('export','下载文件','code-primary')}
    </div>
  </div>`;
  const q=s=>dlg.querySelector(s),button=id=>q('[data-source="'+id+'"]');
  let source={body:'',history:[]},body='',pending=true,editor,dirty=false;
  const status=(message,error=false)=>{
    const node=q('[role=status]');
    node.textContent=message;node.classList.toggle('code-error',error);
  };
  const enabled=()=>{
    for(const b of dlg.querySelectorAll('button,select')){
      if(b.dataset.source!=='close')b.disabled=pending||!editor;
    }
    if(live){
      button('save').disabled=pending||!dirty;
      button('restore').disabled=q('select').disabled=pending||!source.history.length;
    }
    q('.code-text').inert=pending;
    q('.code-nav i').hidden=!dirty;
  };
  function refreshList(){
    if(!live)return;
    const select=q('select');
    select.replaceChildren();
    for(const backup of source.history){
      const time=new Date(Number(backup.slice(0,13))).toLocaleString(locale(),{hour12:false});
      select.add(new Option(time,backup));
    }
    if(!source.history.length)select.add(new Option('暂无备份',''));
    select.title='版本历史';
  }
  const unsaved=e=>{if(dirty||pending){e.preventDefault();e.returnValue='';}};
  const safe=()=>!dirty||confirm(t('当前草稿未保存，确定放弃修改吗？'));
  function close(){if(!pending&&safe()||!editor)dlg.close();}
  dlg.oncancel=e=>{if(q('.cm-search'))return e.preventDefault();e.preventDefault();close();};
  dlg.onclose=()=>{window.removeEventListener('beforeunload',unsaved);editor?.destroy();dlg.remove();};
  window.addEventListener('beforeunload',unsaved);
  button('close').onclick=close;
  const busy=async fn=>{
    if(pending)return;
    pending=true;enabled();
    try{await fn();}
    catch(e){status(e.message,true);}
    finally{pending=false;enabled();}
  };
  const save=build=>busy(async()=>{
    if(!live)return;
    if(dirty){
      status('正在写入…');
      source=await channel.request(profile,'save',{rev:source.rev,body});
      dirty=false;body=source.body;refreshList();
      status('已保存到项目');refresh();
    }else if(build){
      const current=await channel.request(profile,'inspect');
      if(current.rev!==source.rev)throw Error('磁盘上的文件已更新。请先下载当前草稿，再重新读取。');
    }
    if(build){dlg.close();compile();}
  });
  function download(){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
    a.download=file.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000);
  }
  if(live){
    button('save').onclick=()=>save(false);
    button('build').onclick=()=>save(true);
    button('reload').onclick=()=>{if(safe())busy(async()=>{
      source=await channel.request(profile,'read');refreshList();
      editor.replace(source.body);dirty=false;status('已重新读取磁盘文件');refresh();
    });};
    button('restore').onclick=()=>{if(safe())busy(async()=>{
      const prev=await channel.request(profile,'previous',{backup:q('select').value});
      editor.replace(prev.body);status('已载入备份，点击保存后写入项目。');
    });};
  }else button('export').onclick=download;
  button('download').onclick=download;
  button('find').onclick=()=>editor.find();
  const input=q('[type=file]');
  button('import').onclick=()=>input.click();
  input.onchange=()=>{
    const file=input.files[0];input.value='';
    if(!file||!safe())return;
    busy(async()=>{
      const text=await localText(file,128*1024,'文件过大，最多 128 KiB。','固件源文件需要使用 UTF-8 编码');
      editor.replace(text);status('已导入草稿');
    });
  };
  (document.fullscreenElement||document.body).append(dlg);
  dlg.showModal();enabled();
  try{
    const [lib,initial]=await Promise.all([import('/generated/editor.js'),live?channel.request(profile,'read'):source]);
    if(!dlg.open)return;
    source=initial;body=source.body;refreshList();
    editor=lib.createCodeEditor(q('.code-text'),{body,language:locale(),save:()=>save(false),build:()=>save(true),
      change:text=>{
        body=text;dirty=body!==source.body;
        status(dirty?'草稿有改动':live?'与磁盘一致':'离线草稿');enabled();
      },
      cursor:(ln,col,total)=>q('.code-cursor').textContent=`Ln ${ln}　Col ${col}　·　${total}`});
    pending=false;enabled();editor.focus();
    status(live?'与磁盘一致':'离线草稿');
  }catch(e){status(e.message,true);pending=false;enabled();}
}
