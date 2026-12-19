import {serialQemu} from '../serial-qemu.mjs';
import {spawnSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {existsSync,mkdirSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {avrTargets as profiles} from '../panel/library/targets.js';
export {profiles};

const root=resolve(import.meta.dirname,'..');
const local=resolve(root,'.state/avr-tools/avr/bin');
const bin=process.env.PILAB_AVR_BIN||(existsSync(local)?local:'');
const suffix=process.platform==='win32'?'.exe':'';
const qemu=resolve(root,'.state/ucrt64/bin/qemu-system-avr'+suffix);
const machine=process.env.PILAB_AVR_QEMU||(existsSync(qemu)?qemu:'qemu-system-avr'+suffix);
function get(key){
  if(!Object.hasOwn(profiles,key))throw Error('Unknown AVR profile');
  return profiles[key];
}
function exec(name,args){
  const result=spawnSync(join(bin,'avr-'+name+suffix),args,{cwd:root,windowsHide:true,stdio:'inherit'});
  if(result.error?.code==='ENOENT')throw Error('Install AVR GCC with python setup/avr.py');
  if(result.error)throw result.error;
  if(result.status!==0)throw Error('AVR '+name+' failed');
}
export function build(key){
  const p=get(key),dir='.state/avr/'+key;
  mkdirSync(resolve(root,dir),{recursive:true});
  console.log('Building',p.name,p.cpu,'USART0');
  const elf=dir+'/next.elf',hex=dir+'/next.hex';
  exec('gcc',['-std=gnu11','-mmcu='+p.cpu.toLowerCase(),'-DF_CPU='+p.mhz+'000000UL',
    '-DBOARD_NAME="'+p.name+'"','-Os','-Wall','-Wextra','-Werror','-g','-ffunction-sections',
    '-fdata-sections','-Wl,--gc-sections','avr/startup.c','avr/app.c','-o',elf]);
  exec('size',['-C','--mcu='+p.cpu.toLowerCase(),elf]);
  exec('objcopy',['-O','ihex','-R','.eeprom',elf,hex]);
  for(const type of ['hex','elf'])renameSync(resolve(root,dir,'next.'+type),resolve(root,dir,'app.'+type));
}
export function start(key){
  const p=get(key),cwd=resolve(root,'.state/avr',key);
  if(!existsSync(join(cwd,'app.elf')))throw Error('Run node avr/avr.mjs build '+key);
  return serialQemu(machine,cwd,p.board,['-bios','app.elf'],'USART0');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [, ,cmd,key='uno']=process.argv;
  if(cmd==='build')for(const k of key==='all'?Object.keys(profiles):[key])build(k);
  else if(cmd==='run'){
    const child=start(key);
    process.stdin.pipe(child.stdin);child.stdout.pipe(process.stdout);child.stderr.pipe(process.stderr);
    child.stdin.on('error',()=>{});child.on('close',code=>{process.stdin.unpipe();process.stdin.pause();process.exitCode=code;});
    process.on('SIGINT',()=>child.kill());
  }else throw Error('Usage: node avr/avr.mjs build all | run uno');
}
