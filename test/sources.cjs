const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');

(async()=>{
  const {sourceRequest}=await import('../firmware-source.mjs');
  fs.mkdirSync('.state',{recursive:true});
  const dir=fs.mkdtempSync(path.resolve('.state','sources-test-'));
  try{
    for(const file of ['stm32/app.c','stm32/startup.c','stm32/firmware.ld','esp32/pilab/pilab.ino']){
      fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});
      fs.writeFileSync(path.join(dir,file),'// '+file+'\r\n');
    }
    const request=(operation,options={},busy=false)=>sourceRequest({profile:'bluepill',operation,...options},busy,dir);
    const current=request('read');
    assert.equal(current.source,'stm32/app.c');
    assert.equal(current.body,'// stm32/app.c\n');
    assert.equal(current.binary,'empty');
    assert.equal(request('inspect').body,undefined);
    assert.equal(request('read',{profile:'s3wroom'}).source,'esp32/pilab/pilab.ino');
    assert.throws(()=>request('read',{profile:'other'}),/未知/);
    assert.throws(()=>request('other'),/未知/);
    for(const body of ['',null,'a\0b','文'.repeat(50000)]){
      assert.throws(()=>request('save',{rev:current.rev,body}),/UTF-8/);
    }
    const draft={rev:current.rev,body:'// 本地草稿\n'};
    assert.throws(()=>request('save',draft,true),/编译/);
    const fresh=request('save',draft);
    assert.equal(fresh.history.length,1);
    assert.notEqual(fresh.rev,current.rev);
    assert.throws(()=>request('save',draft),/更新/);
    assert.equal(request('previous',{backup:fresh.history[0]}).body,current.body);
    assert.throws(()=>request('previous',{backup:'missing.bak'}),/备份/);
    assert.equal(request('read',{profile:'stm32f405'}).body,draft.body);
    assert.equal(request('read',{profile:'c3mini'}).history.length,0);
    fs.writeFileSync(path.join(dir,'stm32/app.c'),Buffer.from([0xff,0xff]));
    assert.throws(()=>request('read'));
    console.log('PASS firmware validation, revision checking and backup isolation');
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
