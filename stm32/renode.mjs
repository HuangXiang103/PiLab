import {spawn} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {PassThrough} from 'node:stream';

export const renodeDir=resolve(import.meta.dirname,'../.state/renode/renode_1.17.1-portable');
export const renodeExe=join(renodeDir,'renode.exe');

// Use the packaged CPU descriptions locally. Removing the optional display
// metadata fetch keeps the lab offline and leaves the installed sources intact.
function platform(key,profile){
  const source=join(renodeDir,'platforms/cpus',profile.board+'.repl');
  const dir=join(renodeDir,'../../stm32',key);
  const config=readFileSync(source,'utf8')
    .replace(/^[ \t]*ApplySVD[^\r\n]+/gm,'')
    .replace(/systickFrequency:\s*[\d_]+/,'systickFrequency: '+profile.mhz+'000000');
  writeFileSync(join(dir,'lab.repl'),config);
}

export function renode(key,p){
  if(!existsSync(renodeExe))throw Error('Renode is missing. Run stm32/install-renode.ps1.');
  platform(key,p);
  const prefix='@../../stm32/'+key+'/';
  const cmd=['mach create','machine LoadPlatformDescription '+prefix+'lab.repl',
    'sysbus LoadELF '+prefix+'app.elf','start','uart_connect sysbus.usart1'].join('; ');
  const child=spawn(renodeExe,['--plain','--disable-gui','--console','--hide-log','-e',cmd],
    {cwd:renodeDir,windowsHide:true,stdio:['pipe','pipe','pipe']});
  const task=new EventEmitter();
  task.stdin=new PassThrough();
  task.stdout=new PassThrough();
  task.stderr=new PassThrough();
  let live=false,buf='',banner='',greeting;
  const timeout=setTimeout(()=>{
    task.stderr.write('Renode startup timeout. '+banner.slice(-550)+'\n');
    task.kill();
  },20000);
  task.kill=()=>{if(!child.killed)child.kill();};
  child.stdin.on('error',()=>{});
  child.stderr.pipe(task.stderr,{end:false});
  child.stdout.setEncoding('utf8');
  child.stdout.on('data',data=>{
    buf+=data.replace(/\r/g,'');
    if(buf.length>65536){task.stderr.write('Renode emitted an overlong line.\n');task.kill();return;}
    let end;
    while((end=buf.indexOf('\n'))!==-1){
      const line=buf.slice(0,end);buf=buf.slice(end+1);
      if(!live){
        banner=(banner+line+'\n').slice(-1100);
        if(line.includes('Redirecting the input to')&&line.includes('.usart1,')){
          live=true;
          // The monitor can attach a fraction of a second after reset.
          // Request the firmware identity over the actual serial interface.
          greeting=setTimeout(()=>child.stdin.write('hello\n'),100);
        }
        continue;
      }
      if(line.includes('Disconnected from')||line.includes('(monitor)')){live=false;task.kill();return;}
      if(line.startsWith('READY '))clearTimeout(greeting);
      if(line.startsWith('READY ')||line.startsWith('PILAB raw='))clearTimeout(timeout);
      task.stdout.write(line+'\n');
    }
  });
  // Nothing originating in the serial widget is accepted by the Renode
  // command interpreter. In particular ESC cannot escape the UART session.
  task.stdin.on('data',bytes=>{
    if(!live||!child.stdin.writable)return;
    const text=bytes.toString('utf8').replace(/\r/g,'');
    if(/^[\x20-\x7e\n]+$/.test(text))child.stdin.write(text);
  });
  child.on('error',error=>task.emit('error',error));
  child.once('close',code=>{
    clearTimeout(timeout);clearTimeout(greeting);
    task.stdin.destroy();task.stdout.end();task.stderr.end();task.emit('close',code);
  });
  return task;
}
