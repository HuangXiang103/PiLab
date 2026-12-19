import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';


async function exercise(key,start,profiles,port){
  const task=start(key);
  const lines=[],errors=[];
  const log=createInterface({input:task.stdout});
  log.on('line',s=>lines.push(s.trim()));
  task.stderr.on('data',s=>errors.length<10&&errors.push(s.toString().slice(0,200)));
  task.on('error',e=>errors.push(e.message));
  let exited=false;
  const closed=new Promise(resolve=>task.once('close',()=>{exited=true;resolve();}));
  async function expect(pat,input,ms=4000){
    const mark=input?lines.length:0;
    if(input)task.stdin.write(input+'\n');
    const until=Date.now()+ms;
    while(!exited&&Date.now()<until){
      if(lines.slice(mark).some(s=>pat.test(s)))return;
      await new Promise(r=>setTimeout(r,18));
    }
    assert.fail(key+' missing '+pat+' logs '+lines.slice(-6).join(' / ')+' '+errors.join(' '));
  }
  try{
    await expect(new RegExp('^READY '+profiles[key].name+' '+port+'$'),null,profiles[key].renode?42000:16000);
    await expect(/^PILAB raw=2400 /);
    await expect(/^PILAB raw=3000 mv=2418 led=1$/,'3000');
    await expect(/^PILAB raw=2400 mv=1934 led=1$/,'2400');
    await expect(/^PILAB raw=0 mv=0 led=0$/,'0');
    await expect(/^MOTOR 180 -140$/,'drive 180 -140');
    await expect(/^GUARD 180 0 0 0$/,'guard 180 120 120');
    await expect(/^GUARD 330 65 130 65$/,'guard 330 200 100');
    await expect(/^GUARD 80 100 -200 -100$/,'guard 80 -200 -100');
    await expect(/^IO 1 4095 2500$/,'io 1 4095');
    await expect(/^IO 2 2048 50$/,'io 2 2048');
    await expect(/^IO 3 4095 1$/,'io 3 4095');
    await expect(/^ERR /,'drive 100 201');
    await expect(/^ERR /,'4096');
    await expect(/^PILAB raw=1800 /,'auto');
    console.log(key,'PASS',lines.length,port,'messages');
  }finally{task.kill();await closed;}
}
export async function testBoards(start,profiles,port){
  const keys=process.argv.length>2?process.argv.slice(2):Object.keys(profiles);
  for(const key of keys){
    try{await exercise(key,start,profiles,port);}
    catch(e){console.error(e.message);process.exitCode=1;}
  }
}
