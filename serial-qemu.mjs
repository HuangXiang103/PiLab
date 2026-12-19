import {spawn} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {createServer} from 'node:net';

// Bind a single-use loopback endpoint before QEMU starts. Never open or
// redirect a physical USB or serial port on the Windows host.
export function serialQemu(cpu,root,board,firmware,port){
  const task=new EventEmitter();
  task.stdin=new PassThrough();task.stdout=new PassThrough();task.stderr=new PassThrough();
  let child,serial,done=false,stopping=false;
  const server=createServer(sock=>{
    if(serial||done){sock.destroy();return;}
    serial=sock;server.close();clearTimeout(timer);
    sock.setNoDelay(true);sock.on('error',()=>{});
    sock.on('close',()=>{if(!done)task.kill();});
    task.stdin.pipe(sock);sock.pipe(task.stdout,{end:false});
  });
  const timer=setTimeout(()=>{task.stderr.write(port+' timeout\n');task.kill();},12000);
  function finish(code){
    if(done)return;
    done=true;clearTimeout(timer);
    if(server.listening)server.close();
    serial?.destroy();task.stdin.destroy();task.stdout.end();task.stderr.end();task.emit('close',code);
  }
  task.kill=()=>{
    stopping=true;
    if(child&&!child.killed)child.kill();
    else if(!child)finish(null);
  };
  server.on('error',e=>{task.emit('error',e);finish(1);});
  server.listen(0,'127.0.0.1',()=>{
    if(stopping||done){server.close();return;}
    const args=['-machine',board,'-display','none','-nodefaults','-monitor','none',
      '-serial','tcp:127.0.0.1:'+server.address().port,...firmware];
    child=spawn(cpu,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
    child.stderr.pipe(task.stderr,{end:false});child.stdout.pipe(task.stderr,{end:false});
    child.on('error',e=>task.emit('error',e));child.once('close',finish);
  });
  return task;
}
