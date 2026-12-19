import {spawn,spawnSync} from 'node:child_process';
import {resolve,join,relative} from 'node:path';
import {existsSync,mkdirSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {picoTargets as profiles} from '../panel/library/targets.js';
export {profiles};

const root=resolve(import.meta.dirname,'..');
const prefix=resolve(root,'.state/arm-toolchain/xpack-arm-none-eabi-gcc-15.2.1-1.1/bin');
const bin=process.env.PILAB_ARM_BIN||(existsSync(prefix)?prefix:'');
function exec(name,args){
  const cmd=join(bin,'arm-none-eabi-'+name+(process.platform==='win32'?'.exe':''));
  const child=spawnSync(cmd,args,{cwd:root,windowsHide:true,stdio:'inherit'});
  if(child.error?.code==='ENOENT')throw Error('Install Arm GCC with stm32/install.ps1');
  if(child.error)throw child.error;
  if(child.status!==0)throw Error('RP2040 '+name+' failed');
}
function check(key){
  if(!Object.hasOwn(profiles,key))throw Error('Unknown RP2040 profile');
  return profiles[key];
}
export function build(key){
  const p=check(key),dir='.state/pico/'+key;
  mkdirSync(resolve(root,dir),{recursive:true});
  const out=dir+'/app';
  console.log('Building',p.name,p.cpu,'UART0');
  const runtime=join(bin,'../lib/gcc/arm-none-eabi/15.2.1/thumb/v6-m/nofp/libgcc.a');
  const libgcc=bin&&existsSync(runtime)?relative(root,runtime).replaceAll('\\','/'):'-lgcc';
  exec('gcc',['-mcpu=cortex-m0plus','-mthumb','-std=gnu11','-Os','-g3','-ffreestanding','-fno-builtin',
    '-Wall','-Wextra','-Werror','-ffunction-sections','-fdata-sections','-nostdlib','-nostartfiles',
    '-DPICO_W='+Number(key==='picoW'),'-DBOARD_NAME="'+p.name+'"','-Wl,--gc-sections,-Map='+out+'.map',
    '-T','pico/firmware.ld','pico/startup.c','pico/app.c',libgcc,'-o',out+'.elf']);
  exec('size',[out+'.elf']);
  exec('objcopy',['-O','binary',out+'.elf',out+'.tmp']);
  renameSync(resolve(root,out+'.tmp'),resolve(root,out+'.bin'));
}
export function start(key){
  check(key);
  const cwd=resolve(root,'.state/pico',key);
  if(!existsSync(join(cwd,'app.bin')))throw Error('Run node pico/pico.mjs build '+key);
  return spawn(process.execPath,[resolve(root,'pico/emulate.mjs')],{cwd,windowsHide:true,stdio:'pipe'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [, ,cmd,key='pico']=process.argv;
  if(cmd==='build')for(const k of key==='all'?Object.keys(profiles):[key])build(k);
  else if(cmd==='run'){
    const child=start(key);
    process.stdin.pipe(child.stdin);child.stdout.pipe(process.stdout);child.stderr.pipe(process.stderr);
    child.stdin.on('error',()=>{});child.on('close',code=>{process.stdin.unpipe();process.stdin.pause();process.exitCode=code;});
    process.on('SIGINT',()=>child.kill());
  }else throw Error('Usage: node pico/pico.mjs build all | run pico');
}
