// Manual VS Code / CLI build. The guest receives only this project's source
// and returns ordinary ARM64 build artifacts. No changes to ~/projects.
import {spawnSync} from 'node:child_process';
import {lstatSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,relative,join,sep,dirname,basename} from 'node:path';
import {sshOptions} from './runtime.mjs';

const root=import.meta.dirname;
const templates=join(root,'guest','starters');
const manifest=JSON.parse(readFileSync(join(templates,'manifest.json'),'utf8'));
const help=`PiLab · Windows sources → ARM64 Linux
  node build.mjs new <${Object.keys(manifest).join('|')}> <project_name>
  node build.mjs build <work | projects/name | file>
  node build.mjs test  <work | projects/name | file>
  node build.mjs check <work | projects/name | file>
Run node lab.mjs ready before compiling. Only build trusted projects.
先启动树莓派。构建使用独立临时目录，产物保存在 .state/builds。`;
const valid=s=>/^[\p{L}\p{N}_][\p{L}\p{N}_.+ -]{0,119}$/u.test(s)&&
  !/[. ]$/.test(s)&&!/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(s);
function directory(path,create=false){
  const st=lstatSync(path,{throwIfNoEntry:false});
  if(!st&&create){mkdirSync(path);return;}
  if(!st?.isDirectory()||st.isSymbolicLink())throw Error('Expected a regular directory · '+path);
}
export function create(kind,name,base=root){
  if(!Object.hasOwn(manifest,kind)||!valid(name)||!/^[a-z][a-z0-9_]{1,39}$/.test(name))
    throw Error('Use a starter from the list and a name such as lab_probe.\n'+help);
  const files=manifest[kind].map(key=>{
    if(!valid(key))throw Error('Invalid template');
    const src=readFileSync(join(templates,kind,key),'utf8').replaceAll('@NAME@',name).replaceAll('@NODE@',name.replaceAll('_','-'));
    return [kind==='module'&&key==='driver.c'?name+'.c':key,src];
  });
  directory(join(base,'projects'),true);
  const dest=join(base,'projects',name);
  mkdirSync(dest); // Deliberately fail on an existing project.
  for(const [file,body] of files)writeFileSync(join(dest,file),body,{flag:'wx'});
  console.log('已新建 · Created',join(dest,files[0][0]));
  return dest;
}
function snapshot(path,workspace){
  const [top,name]=relative(workspace,resolve(path)).split(sep);
  if(top!=='work'&&!(top==='projects'&&name&&valid(name)))throw Error('Choose work or a source under projects/<name>.');
  if(!lstatSync(path,{throwIfNoEntry:false}))throw Error('Save the file before compiling.');
  directory(join(workspace,top));
  const project=top==='work'?join(workspace,top):join(workspace,top,name);
  const files=Object.create(null);
  let total=0,count=0;
  function collect(dir){
    directory(dir);
    for(const key of readdirSync(dir)){
      if(key.startsWith('.')||['build','dist','out','CMakeFiles','node_modules','__pycache__'].includes(key))continue;
      const path=join(dir,key),st=lstatSync(path);
      if(st.isSymbolicLink())throw Error('Linked source · '+path);
      if(!valid(key))throw Error('Unsupported file name · '+path);
      if(st.isDirectory()){collect(path);continue;}
      if(!st.isFile()||!(/^(Makefile|GNUmakefile|Kbuild|Kconfig)$/i.test(key)||
        /\.(?:c|cc|cpp|cxx|h|hpp|hxx|s|inc|asm|ld|py|sh|bash|cmake|mk|dts|dtsi|dtso|service|rules|conf|cfg|ini|md|rst|txt|yaml|yml|json|toml|xml|msg|srv|action|xacro|urdf|csv)$/i.test(key)))continue;
      total+=st.size;
      if(++count>2048||total>16*1024*1024)throw Error('Source limit · 16 MiB / 2048 files');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(path));
      files[relative(project,path).split(sep).join('/')]=Buffer.from(text.replaceAll('\r\n','\n')).toString('base64');
    }
  }
  collect(project);
  if(!['Makefile','makefile','GNUmakefile'].some(k=>files[k]))throw Error('No Makefile in '+project);
  return {project,files};
}
export function build(action,path,workspace=root){
  const {project,files}=snapshot(path,workspace);
  const name=basename(project);
  console.log('项目 · Project',project,'·',Object.keys(files).length,'sources');
  const script=readFileSync(join(root,'guest','build.py'));
  const input=Buffer.concat([script,Buffer.from(JSON.stringify({files,name,action}))]);
  const command=`python3 -u -c 'import sys;exec(compile(sys.stdin.buffer.read(${script.length}),"pilab-build","exec"))'`;
  const ssh=join(process.env.SystemRoot,'System32','OpenSSH','ssh.exe');
  const child=spawnSync(ssh,[...sshOptions,'-T','pi@127.0.0.1',command],{
    input,cwd:root,stdio:['pipe','pipe','inherit'],windowsHide:true,maxBuffer:92*1024*1024
  });
  if(child.error)throw child.error;
  if(child.status!==0)throw Error(child.status===255?'Check the VM · node lab.mjs ready':'Build failed · '+action);
  const {machine,kernel,files:products}=JSON.parse(child.stdout);
  if(machine!=='aarch64')throw Error('Unexpected guest architecture');
  const paths=Object.keys(products),unique=new Set();
  for(const path of paths){
    if(!path.split('/').every(valid)||unique.has(path.toUpperCase()))throw Error('Invalid output path');
    unique.add(path.toUpperCase());
  }
  const base=join(root,'.state','builds');
  directory(dirname(base));directory(base,true);
  const out=mkdtempSync(join(base,name+'-'));
  for(const path of paths){
    const dst=join(out,path);
    mkdirSync(dirname(dst),{recursive:true});
    writeFileSync(dst,Buffer.from(products[path],'base64'),{flag:'wx'});
    console.log('  '+path);
  }
  const report={name,action,machine,kernel,files:paths,date:new Date().toISOString()};
  writeFileSync(join(out,'build.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log('构建完成 · Output',out);
  return {...report,out};
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)try{
  const [action,...args]=process.argv.slice(2);
  if(!action||action==='--help'||action==='help')console.log(help);
  else if(action==='new'&&args.length===2)create(...args);
  else if(['build','test','check'].includes(action)&&args.length===1)build(action,args[0]);
  else throw Error(help);
}catch(error){console.error(error.message);process.exitCode=1;}
