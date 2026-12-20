import {createServer} from 'node:http';
import {createReadStream,writeFileSync,existsSync,readFileSync,mkdirSync,realpathSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {resolve,sep,extname} from 'node:path';
import {WebSocketServer} from 'ws';
import {ensureEditor} from './editor/build.mjs';

export const address='127.0.0.1';
export const local=port=>'http://'+address+':'+port;
export const tokenPath=port=>resolve('.state',port===8765?'web.token':'web-'+port+'.token');
export const revision='pilab-2.1';
export function portFor(command){
  const fallback=command==='preview'?8787:command==='mcu'?8788:8765;
  const port=Number(process.env.PILAB_PORT||fallback);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid PILAB_PORT');
  return port;
}
export async function service(port){
  try{
    const get=async path=>(await fetch(local(port)+path,{signal:AbortSignal.timeout(900),redirect:'error'})).text();
    if(await get('/health')!=='PiLab')return 'occupied';
    const status=await get('/api-version');
    return status.startsWith('pilab-')?status:'legacy';
  }catch{return '';}
}
export function launchURL(uiPort,apiPort){
  const token=readFileSync(tokenPath(apiPort),'utf8').trim();
  if(!/^[a-f0-9]{48}$/.test(token))throw Error('Invalid launch credentials.');
  return local(uiPort)+'/#'+token+(apiPort===uiPort?'':'~'+apiPort);
}

// Static preview exposes no process or device endpoints. Live mode accepts
// exact, local, authenticated WebSocket paths. The V1 compatibility bridge
// leaves open SSH terminals and browser project storage on their old origin.
export function serveUI({port,mode,connect,onReady}){
  ensureEditor();
  const live=mode!=='preview';
  const token=live?randomBytes(24).toString('hex'):'';
  const roots=[['/occt/','node_modules/occt-import-js/dist'],['/three/','node_modules/three'],
    ['/novnc/','node_modules/@novnc/novnc'],['/xterm/','node_modules/@xterm'],['/','panel']]
    .map(([prefix,path])=>[prefix,realpathSync(path)]);
  const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript',
    '.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
  const server=createServer((req,res)=>{
    const reject=()=>{res.writeHead(404);res.end();};
    if(req.headers.host!==address+':'+port||req.method!=='GET')return reject();
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    if(req.url==='/health')return res.end('PiLab');
    if(req.url==='/api-version')return res.end(revision+'-'+mode);
    let url=req.url.split('?')[0];
    if(url==='/')url='/index.html';
    if(!/^\/[a-zA-Z0-9_./-]+$/.test(url)||url.includes('..')||!types[extname(url)])return reject();
    const [prefix,root]=roots.find(([p])=>url.startsWith(p));
    const path=resolve(root,url.slice(prefix.length));
    if(!path.startsWith(root+sep)||!existsSync(path))return reject();
    try{if(!realpathSync(path).startsWith(root+sep))return reject();}catch{return reject();}
    const mime=types[extname(path)];
    res.setHeader('Content-Type',mime.startsWith('text/')?mime+'; charset=utf-8':mime);
    createReadStream(path).on('error',()=>res.destroy()).pipe(res);
  });
  let sockets;
  if(live){
    mkdirSync('.state',{recursive:true});
    sockets=new WebSocketServer({noServer:true,maxPayload:4*1024*1024});
    const origins=new Set([local(port)]);
    if(mode==='bridge'&&port===8766)origins.add(local(8765));
    const channels=mode==='mcu'?['esp']:['sensor','module','drive','desktop','shell','esp','ros','io','workspace','teach'];
    server.on('upgrade',(req,socket,head)=>{
      const allowed=origins.has(req.headers.origin)&&req.headers.host===address+':'+port;
      const channel=channels.find(name=>req.url==='/'+name+'/'+token);
      if(!allowed||!channel)return socket.destroy();
      sockets.handleUpgrade(req,socket,head,ws=>{
        ws.on('error',()=>ws.terminate());
        try{connect(channel,ws);}catch{ws.close(1011);}
      });
    });
  }
  server.listen(port,address,()=>{
    if(live)writeFileSync(tokenPath(port),token,{mode:0o600});
    onReady?.(live?launchURL(port,port):local(port)+'/',()=>{
      server.close();
      server.closeAllConnections();
      // The channel close handlers release virtual serial and SSH processes.
      for(const ws of sockets?.clients??[])ws.terminate();
    });
  });
  return server;
}
