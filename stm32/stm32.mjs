import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync,mkdirSync,renameSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {serialQemu} from '../serial-qemu.mjs';
import {renode} from './renode.mjs';
import {stmTargets as profiles} from '../panel/library/targets.js';
export {profiles};
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const suffix=process.platform==='win32'?'.exe':'';
const local=path.join(root,'.state','arm-toolchain','xpack-arm-none-eabi-gcc-15.2.1-1.1','bin');
const tool=name=>path.join(process.env.PILAB_ARM_BIN||(existsSync(local)?local:''),'arm-none-eabi-'+name+suffix);
const qemuPath=path.join(root,'.state','ucrt64','bin','qemu-system-aarch64'+suffix);
const cpu=process.env.PILAB_ARM_QEMU||(existsSync(qemuPath)?qemuPath:'qemu-system-arm'+suffix);
const folder=key=>path.join('.state','stm32',key);
function check(key) {
  if(!Object.hasOwn(profiles,key))throw Error('Unknown STM32 profile');
  return profiles[key];
}
function exec(name,args) {
  const child=spawnSync(tool(name),args,{cwd:root,windowsHide:true,stdio:'inherit'});
  if(child.error?.code==='ENOENT')throw Error('Arm GCC not found. Run stm32/install.ps1 or set PILAB_ARM_BIN.');
  if(child.error)throw child.error;
  if(child.status!==0)throw Error(name+' compilation failed');
}
export function build(key) {
  const p=check(key);
  const dir=folder(key);
  mkdirSync(path.join(root,dir),{recursive:true});
  const out=path.join(dir,'app');
  console.log('Building',p.name,p.cpu,p.board);
  exec('gcc',['-mcpu='+p.cpu,'-mthumb','-std=gnu11','-Os','-g3','-ffreestanding','-fno-builtin',
    '-Wall','-Wextra','-Werror','-fdata-sections','-ffunction-sections','-nostdlib','-nostartfiles',
    '-DCPU_HZ='+p.mhz+'000000u','-DFAMILY='+p.series,'-DBOARD_NAME="'+p.name+'"',
    '-Wl,--defsym=ROM_BYTES='+(p.flash*1024)+',--defsym=RAM_BYTES='+(p.ram*1024),
    '-Wl,--gc-sections,-Map='+out+'.map','-T','stm32/firmware.ld',
    'stm32/startup.c','stm32/app.c','-o',out+'.elf']);
  exec('size',[out+'.elf']);
  exec('objcopy',['-O','binary',out+'.elf',out+'.tmp']);
  renameSync(path.join(root,out+'.tmp'),path.join(root,out+'.bin'));
}
// QEMU is the client of a one-connection local listener. Bind before launch
// so no predictable port or physical COM port needs to be opened.
export function start(key) {
  const p=check(key),kernel=path.join(folder(key),p.renode?'app.elf':'app.bin');
  if(!existsSync(path.join(root,kernel)))throw Error('请先编译该板固件。');
  if(p.renode)return renode(key,p);
  return serialQemu(cpu,root,p.board,['-kernel',kernel],'USART1');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [, ,action,arg='stm32f405']=process.argv;
  const key=Object.keys(profiles).find(k=>profiles[k].name.toLowerCase()===arg.toLowerCase())??arg;
  try{
    if(action==='list')console.table(profiles);
    else if(action==='build')for(const k of key==='all'?Object.keys(profiles):[key])build(k);
    else if(action==='run'){
      const task=start(key);
      task.stdout.pipe(process.stdout);task.stderr.pipe(process.stderr);
      process.stdin.pipe(task.stdin);
      task.on('error',e=>console.error(e.message));
      process.on('SIGINT',()=>task.kill());
      process.on('exit',()=>task.kill());
      task.on('close',code=>{process.stdin.pause();process.exitCode=code||0;});
    }else throw Error('node stm32/stm32.mjs list | build all | run stm32f405');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
