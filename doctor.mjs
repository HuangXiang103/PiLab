// Read-only checks. No installs, project mutation, VM boot or key disclosure.
import {closeSync,existsSync,openSync,readFileSync,readSync,readdirSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {sshOptions,sshPort} from './runtime.mjs';
import {stmTargets,avrTargets,picoTargets} from './panel/library/targets.js';

process.chdir(import.meta.dirname);
const options=new Set(process.argv.slice(2));
const en=options.has('--en'),full=options.has('--full');
const report=[];
const say=(zh,english)=>en?english:zh;
function check(name,ok,fix,needed=false,details=''){
  report.push({name,status:ok?'ok':needed?'missing':'optional',info:ok?details:fix});
}
function run(file,args,timeout=10000){
  const result=spawnSync(file,args,{encoding:'utf8',windowsHide:true,timeout,stdio:['ignore','pipe','pipe']});
  return result.status===0?result.stdout.trim():'';
}
const exe=cmd=>!!run('where.exe',[cmd]);
const [major,minor]=process.versions.node.split('.').map(Number);
check('Node.js',major>22||major===22&&minor>=13,'Node.js >= 22.13',true,process.versions.node);
const manifest=JSON.parse(readFileSync('package.json','utf8'));
const libraries=Object.entries(manifest.dependencies).every(([name,version])=>{
  try{return JSON.parse(readFileSync('node_modules/'+name+'/package.json','utf8')).version===version;}
  catch{return false;}
});
check(say('网页依赖','Web dependencies'),libraries,'npm ci',true);
check('Playwright',existsSync('node_modules/playwright/package.json'),'npm ci');
check(say('Windows 主机','Windows host'),process.platform==='win32'&&process.arch==='x64','Windows x64',full);
check('OpenSSH',['ssh.exe','ssh-keygen.exe','scp.exe'].every(exe),'Install Windows OpenSSH Client',full);
const qemu='.state/ucrt64/bin/qemu-system-aarch64.exe';
const version=existsSync(qemu)&&run(qemu,['--version']);
check('QEMU',!!version,'python setup/install.py qemu',full,version&&version.split('\n')[0]);
let gib=0;
if(existsSync('.state/os.img')){
  const file=openSync('.state/os.img','r');
  try{
    const b=Buffer.alloc(512);
    if(readSync(file,b,0,512,0)===512&&b.readUInt16LE(510)===0xaa55&&b[466]===0x83){
      gib=b.readUInt32LE(474)*512/2**30;
    }
  }finally{closeSync(file);}
}
check('Raspberry Pi OS',gib===20,gib?gib+' GiB':'python setup/install.py core',full,gib+' GiB');
const credentials=['Image','bcm2711-rpi-4-b.dtb','dev_key','known_hosts'].every(p=>existsSync('.state/'+p));
check(say('树莓派启动文件','Boot files & SSH'),credentials,'python setup/install.py core',full,'127.0.0.1:'+sshPort);
const extensions=join(homedir(),'.vscode','extensions');
const remote=existsSync(extensions)&&readdirSync(extensions).some(f=>f.startsWith('ms-vscode-remote.remote-ssh-'));
check('VS Code Remote SSH',exe('code.cmd')&&remote,'VS Code + ms-vscode-remote.remote-ssh');
const arm=join(process.env.PILAB_ARM_BIN||'.state/arm-toolchain/xpack-arm-none-eabi-gcc-15.2.1-1.1/bin','arm-none-eabi-gcc.exe');
check('Arm GNU GCC',existsSync(arm)||exe('arm-none-eabi-gcc.exe'),'stm32/install.ps1',full);
check('Renode',existsSync('.state/renode/renode_1.17.1-portable/renode.exe'),'stm32/install-renode.ps1',full);
const ready=(image,input)=>existsSync(image)&&input.every(f=>statSync(image).mtimeMs>=statSync(f).mtimeMs);
const stm=Object.entries(stmTargets).filter(([key,p])=>
  ready('.state/stm32/'+key+(p.renode?'/app.elf':'/app.bin'),['stm32/app.c','stm32/startup.c','stm32/firmware.ld']));
check('STM32',stm.length===Object.keys(stmTargets).length,'node stm32/stm32.mjs build all',full,stm.length+' images');
check('Arduino CLI + Espressif QEMU',['arduino-cli.exe','xtensa/qemu/bin/qemu-system-xtensa.exe',
  'riscv32/qemu/bin/qemu-system-riscv32.exe','data/packages/esp32/hardware/esp32/3.3.12/platform.txt']
  .every(p=>existsSync('esp32/.state/'+p)),'python setup/esp.py',full);
check('AVR GCC + QEMU',(existsSync('.state/avr-tools/avr/bin/avr-gcc.exe')||exe('avr-gcc.exe')||!!process.env.PILAB_AVR_BIN)
  &&existsSync('.state/ucrt64/bin/qemu-system-avr.exe'),'python setup/avr.py',full);
for(const [family,profiles,ext,inputs] of [
  ['avr',avrTargets,'elf',['app.c','startup.c']],
  ['pico',picoTargets,'bin',['app.c','startup.c','firmware.ld']]
]){
  const keys=Object.keys(profiles);
  const images=keys.filter(key=>ready('.state/'+family+'/'+key+'/app.'+ext,inputs.map(file=>family+'/'+file)));
  check(family==='avr'?'Arduino AVR':'Pico RP2040',images.length===keys.length,
    'node '+family+'/'+family+'.mjs build all',full,images.length+' images');
}
const esp=['s3wroom','s3mini','c3mini','lolin32'].filter(k=>ready('esp32/.state/'+k+'/flash.bin',['esp32/pilab/pilab.ino']));
check('ESP32',esp.length===4,'node esp32/esp32.mjs build all',full,esp.length+' images');
if(options.has('--guest')){
  const command=`
    echo arch=$(uname -m)
    echo kernel=$(uname -r)
    df -h --output=avail / | tail -1 | xargs echo avail
    test -d /lib/modules/$(uname -r)/build && echo headers
    for cmd in gcc make gdbserver cmake ninja gpiodetect git dtc; do command -v $cmd >/dev/null && echo tool-$cmd; done
    for s in pilab-alarm pilab-desktop pilab-ros; do systemctl is-active --quiet $s && echo service-$s; done
    test -f ~/projects/pilab_peripherals/pilab_bus.c && echo peripherals
    test -f ~/projects/ros/bridge.py && echo bridge
    true`;
  const s=credentials?run('ssh.exe',[...sshOptions,'-T','pi@127.0.0.1',command],60000):'';
  const lines=s.split(/\r?\n/);
  const kernel=s.match(/^kernel=([a-zA-Z0-9_.+-]+)/m)?.[1]||'';
  const free=s.match(/^avail ([0-9.,]+[MGKTP]?)/m)?.[1]||'';
  const ok=lines.includes('arch=aarch64');
  check('Linux ARM64',ok,'node lab.mjs ready',true,kernel+' · '+free+say(' 可用',' available'));
  if(ok){
    check('Kernel headers',lines.includes('headers'),'linux-headers matching uname -r',true);
    check('Build tools',['gcc','make','gdbserver','cmake','ninja','gpiodetect','git','dtc'].every(t=>lines.includes('tool-'+t)),
      'python setup/install.py dev',full);
    check('Device tree + I/O',lines.includes('service-pilab-alarm')&&lines.includes('peripherals'),
      'systemctl status pilab-alarm',full);
    check('Linux desktop',lines.includes('service-pilab-desktop'),'python setup/install.py desktop',full);
    check('ROS 2 Jazzy',lines.includes('service-pilab-ros')&&lines.includes('bridge'),'python setup/install.py ros',full);
  }
}
if(options.has('--json'))console.log(JSON.stringify(report,null,2));
else for(const {status,name,info} of report){
  const label={ok:'OK',missing:say('缺失','MISSING'),optional:say('可选','OPTIONAL')}[status];
  console.log('['+label+'] '+name+(info?'  '+info:''));
}
if(report.some(row=>row.status==='missing'))process.exitCode=1;
