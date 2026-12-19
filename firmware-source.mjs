// The browser can edit only the four family application source files. No client-supplied path or
// command is accepted. Keep a private local copy before each replacement.
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,realpathSync,renameSync,statSync,existsSync,
  readdirSync,mkdirSync,unlinkSync} from 'node:fs';
import {resolve,dirname,join,relative} from 'node:path';
import {targets,families,sourceFile} from './panel/library/targets.js';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const limit=128*1024;
const revision=/^\d{13}-[a-f0-9]{12}\.bak$/;
const read=file=>{
  if(realpathSync(file)!==file||statSync(file).size>limit)throw Error('只支持项目内不超过 128 KiB 的普通文件');
  const raw=readFileSync(file);
  if(raw.includes(0))throw Error('固件源文件需要使用 UTF-8 编码');
  return {raw,body:new TextDecoder('utf-8',{fatal:true}).decode(raw).replaceAll('\r\n','\n'),rev:digest(raw)};
};
export function sourceRequest(message,building=false,root=import.meta.dirname){
  const {profile,operation}=message;
  if(!Object.hasOwn(families,profile))throw Error('未知单片机型号');
  const family=families[profile],source=sourceFile(profile);
  const project=realpathSync(root);
  const file=resolve(project,source);
  const image=family==='esp32'?resolve(project,'esp32/.state',profile,'flash.bin'):
    resolve(project,'.state',family,profile,targets[profile].renode||family==='avr'?'app.elf':'app.bin');
  const dir=resolve(project,'.state/firmware-history',family);
  const history=()=>{
    if(!existsSync(dir))return [];
    if(realpathSync(dir)!==dir)throw Error('备份目录不可用');
    return readdirSync(dir).filter(name=>revision.test(name)).sort().reverse().slice(0,30);
  };
  let current=read(file);
  if(operation==='save'){
    if(building)throw Error('正在编译，请等待本次编译结束再保存。');
    const {body,rev}=message;
    if(rev!==current.rev)throw Error('磁盘上的文件已更新。请先下载当前草稿，再重新读取。');
    if(typeof body!=='string'||!body.trim()||body.includes('\0')||Buffer.byteLength(body)>limit){
      throw Error('请输入非空的 UTF-8 源码，最多 128 KiB。');
    }
    if(body!==current.body){
      for(const directory of [resolve(project,'.state'),dirname(dir),dir]){
        if(!existsSync(directory))mkdirSync(directory);
        if(realpathSync(directory)!==directory)throw Error('备份目录不可用');
      }
      const backup=join(dir,Date.now()+'-'+current.rev.slice(0,12)+'.bak');
      const tmp=join(dirname(file),'.pilab-'+randomUUID()+'.tmp');
      writeFileSync(backup,current.raw,{flag:'wx',mode:0o600});
      try{
        writeFileSync(tmp,body.replace(/\r\n?/g,'\n'),{flag:'wx',mode:statSync(file).mode});
        if(read(file).rev!==rev)throw Error('磁盘上的文件已更新。请先下载当前草稿，再重新读取。');
        renameSync(tmp,file);
      }finally{if(existsSync(tmp))unlinkSync(tmp);}
      current=read(file);
    }
  }else if(operation==='previous'){
    if(!history().includes(message.backup))throw Error('未找到备份文件');
    return {body:read(join(dir,message.backup)).body};
  }else if(operation!=='read'&&operation!=='inspect')throw Error('未知文件操作');
  const ts=statSync(image,{throwIfNoEntry:false})?.mtimeMs;
  const inputs=[file];
  if(family!=='esp32')inputs.push(resolve(project,family,'startup.c'));
  if(family==='pico'||family==='stm32')inputs.push(resolve(project,family,'firmware.ld'));
  const binary=ts==null?'empty':inputs.some(f=>statSync(f).mtimeMs>ts)?'stale':'ready';
  return {source:relative(project,file).replaceAll('\\','/'),rev:current.rev,binary,
    ...operation==='inspect'?{}:{body:current.body,history:history()}};
}
