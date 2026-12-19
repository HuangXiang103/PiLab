import {spawn} from 'node:child_process';
import {sourceRequest} from './firmware-source.mjs';
import {createInterface} from 'node:readline';
import {getRunSpec} from './esp32/esp32.mjs';
import {start as stm32} from './stm32/stm32.mjs';
import {start as avr} from './avr/avr.mjs';
import {start as pico} from './pico/pico.mjs';
import {families,serialPort} from './panel/library/targets.js';
const runners={avr,stm32,pico};

// A single writer per virtual flash image. No access to physical serial ports.
const busy=new Set(),compiling=new Set();
export function attach(ws) {
  let child,profile,building=false,stopping=false;
  const reply=obj=>{if(ws.readyState===1&&ws.bufferedAmount<1048576)ws.send(JSON.stringify(obj));};
  const status=(status,message)=>reply({status,message});
  function stop(){
    if(!child)return status('stopped','已停止');
    if(building)return status('building','编译完成后会自动释放资源');
    stopping=true;
    child.kill();
  }
  ws.on('close',stop);
  ws.on('message',data=>{
    if(data.length>320*1024)return;
    let msg;
    try{msg=JSON.parse(data.toString());}catch{return;}
    if(!msg||typeof msg.action!=='string')return;
    if(msg.action==='source'&&Number.isSafeInteger(msg.id)&&Object.hasOwn(families,msg.profile)){
      const family=families[msg.profile];
      try{
        const writing=[...compiling].some(k=>families[k]===family);
        reply({id:msg.id,source:sourceRequest(msg,writing)});
      }catch(e){reply({id:msg.id,sourceError:e.code?'固件文件读写失败，请检查本机文件权限。':e.message});}
      return;
    }
    if(data.length>600)return;
    if(msg.action==='stop')return stop();
    if(msg.action==='input'){
      const text=String(msg.line??'').trim();
      if(!child||building||!child.stdin.writable)return;
      if(text.length<=128 && /^[\x20-\x7e]+$/.test(text)) child.stdin.write(text+'\n');
      return;
    }
    if(!['build','run'].includes(msg.action)||!Object.hasOwn(families,msg.profile))return;
    if(child)return status(building?'building':'running','请先停止当前任务');
    if(msg.action==='build'&&[...compiling].some(k=>families[k]===families[msg.profile])){
      return status('error','这套工具链正在编译另一个项目，请稍后再试。');
    }
    if(busy.has(msg.profile))return status('error','该虚拟板卡正在使用中');
    building=msg.action==='build';
    profile=msg.profile;
    stopping=false;
    try{
      const family=families[profile];
      if(!building&&family!=='esp32')child=runners[family](profile);
      else{
        const spec=building?{file:process.execPath,args:[family+'/'+family+'.mjs','build',profile],cwd:process.cwd()}:getRunSpec(profile);
        child=spawn(spec.file,spec.args,{cwd:spec.cwd,windowsHide:true,stdio:['pipe','pipe','pipe']});
      }
      busy.add(profile);
      if(building)compiling.add(profile);
      status(building?'building':'starting',building?'正在编译固件':'芯片启动中');
      child.stdin.on('error',()=>{});
      let booted=false;
      // User applications need not print PiLab's banner or implement the
      // teaching protocol. Keep the serial monitor usable for silent programs.
      const serialTimer=building?null:setTimeout(()=>{
        if(!booted&&!stopping&&child){
          booted=true;status('running','虚拟芯片运行中，串口可发送数据。');
        }
      },family==='esp32'||family==='stm32'&&['bluepill','blackpill','h743','f407'].includes(profile)?10000:1800);
      for(const stream of [child.stdout,child.stderr]) {
        const reader=createInterface({input:stream,crlfDelay:Infinity});
        reader.on('line',line=>{
          if(!building&&!booted&&/READY |PILAB raw=/.test(line)){
            booted=true;status('running',serialPort(profile)+' 已就绪');
          }
          reply({line:line.slice(0,1800)});
        });
      }
      child.once('error',e=>status('error',e.message));
      child.once('close',code=>{
        clearTimeout(serialTimer);
        busy.delete(profile);compiling.delete(profile);
        child=null;
        if(stopping||(!building&&code===0))status('stopped','已停止');
        else if(building&&code===0)status('built','编译成功');
        else status('error','任务退出，检查串口或编译日志');
        building=false;
      });
    }catch(e){status('error',e.message);}
  });
}
