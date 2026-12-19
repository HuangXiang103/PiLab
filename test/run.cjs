const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const host=require('./host.cjs');
process.chdir(path.resolve(__dirname,'..'));

const preview=['sources','designs','kinematics','layout','language','inventory','circuits',
  'editor','transfer','measure','cad','plate','archive','solids','export','urdf','collada','roundtrip','field','terrain','program','poses','record','kits'];
const live=['language','linux-editor','drivers','legacy','controllers','embedded','ros','play','teach','camera','dock'];
const args=new Set(process.argv.slice(2));
const results=[];

async function suite(names,env){
  for(const name of names){
    const start=Date.now();
    console.log('\n▶',name);
    const file=name.includes('/')?name:'test/'+name+'.cjs';
    const child=spawn(process.execPath,[file],{stdio:'inherit',windowsHide:true,env});
    const [code]=await once(child,'close');
    results.push({name,seconds:Math.round((Date.now()-start)/100)/10,ok:code===0});
    if(code!==0)console.error('FAILED',name);
  }
}
async function main(){
  if([...args].some(s=>!['--live','--all','--mcu'].includes(s)))throw Error('Use --live, --mcu or --all');
  if(!args.size||args.has('--all')){
    await host('preview',env=>suite(preview,{...env,PILAB:'0'}));
  }
  if(args.has('--mcu')||args.has('--all')){
    await suite(['stm32/test.mjs','avr/test.mjs','pico/test.mjs','esp32/test.mjs','firmware-edit'],process.env);
  }
  if(args.has('--live')||args.has('--all')){
    const port=Number(process.env.PILAB_PORT||8765);
    const {service,revision}=await import('../server.mjs');
    const mode=await service(port);
    const env={...process.env,PILAB:'1'};
    if(mode==='legacy'&&port===8765&&await service(8766)===revision+'-bridge')env.PILAB_BRIDGE='8766';
    else if(mode!==revision+'-live')throw Error('Start the full workbench with node lab.mjs start before live tests.');
    await suite(live,env);
  }
  console.table(results);
  if(results.some(r=>!r.ok))throw Error('Failed tests: '+results.filter(r=>!r.ok).map(r=>r.name).join(', '));
  console.log('PASS',results.length,'test groups');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
