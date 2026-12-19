import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';

function editorScript(){
  const guest=new URL('./guest/',import.meta.url);
  const read=file=>readFileSync(new URL(file,guest),'utf8');
  const manifest=JSON.parse(read('starters/manifest.json'));
  const sources=Object.fromEntries(Object.entries(manifest).map(([kind,files])=>[
    kind,Object.fromEntries(files.map(file=>[file,read('starters/'+kind+'/'+file)]))
  ]));
  const payload=Buffer.from(JSON.stringify(sources)).toString('base64');
  return Buffer.from(["import base64,json","STARTERS=json.loads(base64.b64decode('"+payload+"'))",
    read('templates.py'),read('workspace.py')].join('\n'));
}

// Stream the fixed editor helper over SSH. Browser messages never form part
// of the host or guest shell command, and no HTTP file APIs are exposed.
export function attach(ws,ssh){
  const script=editorScript();
  const child=ssh('python3 -u -c \'import sys;exec(compile(sys.stdin.buffer.read('+script.length+'),"pilab-workspace","exec"))\'');
  const ready=()=>ws.readyState===1;
  const close=()=>{if(ready())ws.close(1011);};
  child.on('error',close);
  child.on('exit',close);
  child.stdin.on('error',close);
  child.stderr.resume();
  child.stdin.write(script);
  const reader=createInterface({input:child.stdout,crlfDelay:Infinity});
  reader.on('line',line=>{
    if(!ready())return;
    if(ws.bufferedAmount>4*1024*1024)return close();
    ws.send(line);
  });
  ws.on('message',(data,binary)=>{
    if(binary||!child.stdin.writable||data.length>3300000||child.stdin.writableLength>4*1024*1024)return close();
    let msg;
    try{msg=JSON.parse(data.toString('utf8'));}catch{return close();}
    if(!msg||!Number.isSafeInteger(msg.id)||typeof msg.op!=='string')return close();
    child.stdin.write(JSON.stringify(msg)+'\n');
  });
  ws.on('close',()=>{
    reader.close();
    child.stdin.end();
    const timer=setTimeout(()=>child.kill(),3500);
    timer.unref();child.once('close',()=>clearTimeout(timer));
  });
}
