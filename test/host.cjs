const {createServer}=require('node:net');
const {once}=require('node:events');
const {spawn}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const path=require('node:path');

async function testHost(mode,run,{cwd=path.resolve(__dirname,'..'),extra={}}={}){
  const findPort=createServer();
  findPort.listen(0,'127.0.0.1');
  await once(findPort,'listening');
  const port=String(findPort.address().port);
  await new Promise(done=>findPort.close(done));
  const env={...process.env,...extra,PILAB_PORT:port,PILAB_TEST_STATE:path.join(cwd,'.state')};
  delete env.PILAB_BRIDGE;
  const server=spawn(process.execPath,['lab.mjs',mode,'--no-open'],{
    cwd,env,stdio:['ignore','inherit','inherit'],windowsHide:true
  });
  const closed=once(server,'close');
  try{
    for(let i=0;i<120;i++){
      if(server.exitCode!==null)throw Error('Lab server exited before startup');
      try{
        const res=await fetch('http://127.0.0.1:'+port+'/api-version',{signal:AbortSignal.timeout(600)});
        if((await res.text()).endsWith('-'+mode))break;
      }catch(error){
        if(!['TypeError','TimeoutError'].includes(error.name))throw error;
      }
      if(i===119)throw Error('Local test server timeout');
      await wait(150);
    }
    return await run(env);
  }finally{
    if(server.exitCode===null)server.kill();
    await closed;
  }
}
module.exports=testHost;
