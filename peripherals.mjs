import {createInterface} from 'node:readline';

const modes=new Set(['all','adc','imu','climate','eeprom','rtc','expander','oled','spi','flash','gpio','can','stream','alarm']);
let busy=false;
export function attach(ws,launch) {
  let proc=null,ready=false,pending,stopped=false;
  const send=msg=>{if(ws.readyState===1&&ws.bufferedAmount<1048576)ws.send(JSON.stringify(msg));};
  const stop=()=>{
    if(!proc||stopped)return;
    stopped=true;proc.stdin.end();
    // Normal EOF lets the guest's EXIT trap unregister its own devices.
    const p=proc;
    const timeout=setTimeout(()=>{if(proc===p)p.kill();},25000);
    timeout.unref();p.once('close',()=>clearTimeout(timeout));
  };
  ws.on('close',stop);
  ws.on('message',buf=>{
    if(buf.length>180)return;
    let msg;
    try{msg=JSON.parse(buf.toString());}catch{return;}
    if(!msg||typeof msg!=='object')return;
    if(msg.action==='stop'){stop();return;}
    if(msg.action==='sample'){
      if(!proc||stopped||!ready||!Number.isInteger(msg.raw)||msg.raw<0||msg.raw>4095)return;
      if(pending!==undefined){pending=msg.raw;return;}
      pending=null;
      proc.stdin.write(String(msg.raw)+'\n');return;
    }
    if(msg.action!=='start'||!modes.has(msg.mode)||proc)return;
    if(busy){send({error:'另一个外设实验正在使用总线，请先停止采样。'});return;}
    busy=true;ready=false;stopped=false;pending=undefined;
    const name=msg.mode;
    const cmd=name==='alarm'?'cd ~/projects/pilab_alarm && exec sudo -n bash test.sh':
      'cd ~/projects/pilab_peripherals && make -s -j2 --no-print-directory && exec sudo -n bash test.sh '+name;
    try{proc=launch(cmd);}catch(e){busy=false;send({error:e.message});return;}
    proc.stdin.on('error',()=>{});
    proc.once('error',e=>send({error:e.message}));
    for(const stream of [proc.stdout,proc.stderr]) {
      createInterface({input:stream,crlfDelay:Infinity}).on('line',line=>{
        if(name==='stream'&&/^READY \d+ \d+$/.test(line)){
          ready=true;send({ready:line.slice(6).split(' ').map(Number)});return;
        }
        if(name==='stream'&&/^SAMPLE \d+ -?\d+ -?\d+ -?\d+ \d+ -?\d+$/.test(line)){
          send({sample:line.slice(7).split(' ').map(Number)});
          if(stopped||!proc)return;
          if(pending!=null){const n=pending;pending=null;proc.stdin.write(n+'\n');}
          else pending=undefined;
          return;
        }
        send({line:line.slice(0,1800),stderr:stream===proc?.stderr});
      });
    }
    proc.once('close',code=>{
      proc=null;busy=false;ready=false;send({done:true,ok:code===0});
    });
  });
}
