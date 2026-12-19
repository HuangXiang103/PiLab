// Run the actual Thumb instructions. Sleep until a device event or the end
// of the current wall-clock slice. Never fabricate firmware responses.
import {Simulator} from 'rp2040js';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';

const {rp2040:chip,clock}=new Simulator();
const image=readFileSync('app.bin');
const sp=image.readUInt32LE(0),entry=image.readUInt32LE(4);
if(sp<0x20000000||sp>0x20042000||!(entry&1)||entry<0x10000000||entry>=0x10000000+image.length)
  throw Error('Invalid RP2040 startup vectors');
chip.flash.set(image);
const cpu=chip.core;
cpu.VTOR=0x10000000;cpu.SP=sp;cpu.PC=entry&~1;
const uart=chip.uart[0],input=[];
let tx=[],blocked=false;
uart.onByte=byte=>{
  tx.push(byte);
  if(byte===10||tx.length===512){blocked=!process.stdout.write(Buffer.from(tx));tx=[];}
};
process.stdout.on('drain',()=>blocked=false);
process.stdin.on('data',chunk=>{
  for(const c of chunk)if(input.length<2048)input.push(c);
});
process.stdin.on('end',()=>process.exit(0));
let last=performance.now(),deadline=0;
function run(){
  const now=performance.now();
  // Keep the GUI responsive under continuous polling or a broken program.
  deadline=Math.min(clock.nanos+5e7,deadline+Math.round((now-last)*1e6));
  last=now;
  if(uart.rxEnabled&&input.length&&(uart.readUint32(0x18)&0x10)){
    for(const byte of input.splice(0,24))uart.feedByte(byte);
  }
  for(let n=0;n<500000&&clock.nanos<deadline&&!blocked;n++){
    if(cpu.waiting)clock.tick(Math.min(deadline-clock.nanos,clock.nanosToNextAlarm));
    else clock.tick(cpu.executeInstruction()*8);
  }
  if(tx.length&&!blocked){blocked=!process.stdout.write(Buffer.from(tx));tx=[];}
  setTimeout(run,4);
}
run();
