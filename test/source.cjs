// Optional pre-publish check. Reads the Git index, including staged changes.
// It never stages files or opens a connection to a remote.
const {execFileSync}=require('node:child_process');
const {resolve,relative,posix}=require('node:path');
const root=resolve(__dirname,'..');
const git=(args,opts={})=>execFileSync('git',args,{cwd:root,maxBuffer:64*1024*1024,windowsHide:true,...opts});
if(relative(root,git(['rev-parse','--show-toplevel']).toString().trim()))throw Error('Run this in an independent PiLab checkout.');
const rows=git(['ls-files','--stage','-z']).toString('utf8').split('\0').filter(Boolean).map(row=>{
  const [record,file]=row.split('\t'),[mode,id,stage]=record.split(' ');
  if(!file||stage!=='0'||!['100644','100755'].includes(mode))throw Error('Unmerged or unsupported file in the index');
  return {file,id};
});
if(!rows.length)throw Error('No tracked files');
const files=new Set(rows.map(r=>r.file));
const failed=[];
const report=(file,reason)=>failed.push(file+' ('+reason+')');
const restricted=/(?:^|\/)(?:\.state|node_modules|\.env(?:\..*)?|\.downloads|panel\/generated|solidworks\/exports|known_hosts|dev_key(?:\.pub)?|id_rsa|id_ed25519)(?:\/|$)|\.(?:exe|dll|img|qcow2|iso|deb|tgz|tar|zip|xz|zst|elf|uf2|bin|hex|pem|key|token|step|stp|stl|sldprt|sldasm|glb|obj|wasm|log|bak|robot\.json|circuit\.json|field\.json|poses\.json)$/i;
const credential=/-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----|github_pat_[\w]{38,}|gh[oprsu]_[a-zA-Z0-9]{32,}|AKIA[0-9A-Z]{16}|https?:\/\/[^\s/]+:[^\s/]+@/;
const local=/\b[A-Za-z]:[\\/]Users[\\/][^\\/\s]+[\\/]|\/Users\/[a-zA-Z0-9_-]+\/(?:Desktop|Documents)\//i;
const blobs=git(['cat-file','--batch'],{input:rows.map(r=>r.id+'\n').join('')});
let offset=0,links=0,images=0;
for(const {file,id} of rows){
  const nl=blobs.indexOf(10,offset);
  const [hash,kind,size]=blobs.subarray(offset,nl).toString().split(' ');
  if(id!==hash||kind!=='blob'||!Number.isInteger(+size))throw Error('Invalid index contents');
  const bytes=blobs.subarray(nl+1,nl+1+Number(size));
  offset=nl+2+Number(size);
  if(restricted.test(file))report(file,'unexpected runtime data or archive');
  if(size>5*1024*1024)report(file,'larger than 5 MiB');
  if(file.endsWith('.png')){
    if(!file.startsWith('preview/')||bytes.readUInt32BE(0)!==0x89504e47)report(file,'unexpected image');
    images++;continue;
  }
  if(bytes.includes(0)){report(file,'unexpected binary data');continue;}
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  if(credential.test(text))report(file,'possible credential');
  if(local.test(text))report(file,'personal home directory');
  if(file.endsWith('.json')||file.endsWith('.code-workspace'))JSON.parse(text);
  if(!file.endsWith('.md'))continue;
  for(const [,url] of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)){
    if(/^(?:https?:|mailto:|#)/.test(url))continue;
    const name=posix.normalize(posix.join(posix.dirname(file),decodeURIComponent(url.split(/[?#]/)[0]))).replace(/\/$/,'');
    if(!files.has(name)&&![...files].some(f=>f.startsWith(name+'/')))report(file,'missing link '+name);
    links++;
  }
}
if(failed.length)throw Error('Review these staged files\n'+failed.join('\n'));
console.log('PASS',files.size,'files,',links,'local Markdown links,',images,'preview images,',Math.round(offset/1024),'KiB');
