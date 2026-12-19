import {Terminal} from '/xterm/xterm/lib/xterm.mjs';
import {FitAddon} from '/xterm/addon-fit/lib/addon-fit.mjs';
import {t} from './i18n/locale.js';

export function openTerminal(url,scope=document.getElementById('dev')) {
  const get=id=>scope.querySelector('#'+id+', [data-term="'+id+'"]');
  const term=new Terminal({cursorBlink:true,scrollback:6000,fontSize:scope.id==='dev'?16:14,
    fontFamily:'Consolas, "Microsoft YaHei UI", monospace',lineHeight:1.25,
    theme:{background:'#0e2128',foreground:'#e0edeb',cursor:'#66e8c0',green:'#77dfac',
      brightGreen:'#62e2a6',blue:'#7ec0ff',brightBlue:'#8abcd9',selectionBackground:'#335d64'}});
  const fit=new FitAddon();
  term.loadAddon(fit);
  term.open(get('tty'));
  const encoder=new TextEncoder();
  let socket,online=false;
  const badge=text=>{get('ptyState').textContent=text;};
  function resize() {
    if(!get('tty').clientWidth||!get('tty').clientHeight)return;
    fit.fit();
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({cols:term.cols,rows:term.rows}));
  }
  new ResizeObserver(resize).observe(get('tty'));
  function connect() {
    if(!url){badge('请通过启动实验室.cmd 打开');return;}
    if(online&&!confirm(t('重新连接会关闭当前终端会话。继续吗？')))return;
    socket?.close();
    online=false;
    term.reset();badge('SSH 连接中…');
    const ws=socket=new WebSocket(url);
    ws.binaryType='arraybuffer';
    ws.onopen=resize;
    ws.onmessage=e=>{
      if(ws!==socket)return;
      if(e.data==='ready'){online=true;badge('已连接 · ARM64');if(get('tty').clientWidth)term.focus();resize();}
      else term.write(new Uint8Array(e.data));
    };
    ws.onclose=()=>{
      if(ws!==socket)return;
      online=false;
      badge('已断开');
      term.writeln('\r\n'+t('会话已结束。树莓派启动后可点击「重新连接」。'));
    };
  }
  term.onData(s=>{if(online&&socket.readyState===WebSocket.OPEN)socket.send(encoder.encode(s));});
  get('retryShell').onclick=connect;
  get('maxTerm').onclick=()=>document.fullscreenElement?document.exitFullscreen():get('console').requestFullscreen();
  scope.querySelectorAll('[data-cmd]').forEach(btn=>btn.onclick=()=>{
    if(!online)return;
    term.paste(btn.dataset.cmd);term.focus();
  });
  connect();
  return {focus(){resize();term.focus();},blur(){term.blur();},insert(line){
    if(!online||/[\r\n]/.test(line))return false;
    term.paste(line);term.focus();return true;
  }};
}
