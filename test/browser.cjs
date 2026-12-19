const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
module.exports=async function test(run,{w=1440,h=900,connect=false,mcu=false}={}){
  fs.mkdirSync('.state',{recursive:true});
  const b=await chromium.launch({channel:process.env.PILAB_BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await b.newPage({viewport:{width:w,height:h},acceptDownloads:true});
    page.setDefaultTimeout(13500);
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message,e.stack?.slice(0,550));errors.push(e.message);});
    page.on('console',m=>{if(m.type()==='error'){console.error('ERROR',m.text().slice(0,170));errors.push(m.text().slice(0,170));}});
    page.on('response',r=>{if(r.status()>=400)console.log('HTTP error',r.status(),new URL(r.url()).pathname)});
    const port=Number(process.env.PILAB_PORT||8765),state=process.env.PILAB_TEST_STATE||'.state';
    const apiPort=Number(process.env.PILAB_BRIDGE||port);
    const suffix=mcu?'~mcu':apiPort===port?'':'~'+apiPort;
    const auth=connect?fs.readFileSync(path.join(state,apiPort===8765?'web.token':'web-'+apiPort+'.token'),'utf8').trim()+suffix:'';
    try{await page.goto('http://127.0.0.1:'+port+'/'+(connect?'#'+auth:''));}
    catch{throw Error('Could not load PiLab on port '+port);}
    const shot=async(name,wait=550)=>{await page.waitForTimeout(wait);await page.screenshot({path:'.state/'+name+'.png'});};
    const click=selector=>page.locator(selector).first().click();
    const act=cmd=>click('.ws-edit [data-cmd="'+cmd+'"]');
    const modal=cmd=>click('.ws-modal [data-cmd="'+cmd+'"]');
    await page.locator(mcu?'.m-state':'.ws-node').first().waitFor({timeout:24000}).catch(async e=>{console.error((await page.locator('#robots').innerText()).slice(0,180));throw e;});
    await run({page,shot,click,act,modal});
    if(errors.length)throw Error('Unexpected browser errors ('+errors.length+')');
  }finally{await b.close();}
};
