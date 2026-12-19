import {spawnSync} from 'node:child_process';
import {openSync,closeSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';

const [path,mode,...extra]=process.argv.slice(2);
if(!path||mode&&mode!=='--check'||extra.length){
  console.error('将 PiLab 导出的 ROS 描述 ZIP 拖到「模型送到Linux.cmd」，或执行 node model.mjs 文件.zip [--check]。');
  process.exit(2);
}
const file=resolve(path),stat=statSync(file,{throwIfNoEntry:false});
if(!stat?.isFile()||!file.toLowerCase().endsWith('.zip')||stat.size>96*1024*1024){
  console.error('需要 PiLab 工作台导出的 ROS 描述包，大小不能超过 96 MiB。');
  process.exit(2);
}
process.chdir(import.meta.dirname);
const run=(bin,args,options={})=>{
  const child=spawnSync(bin,args,{windowsHide:true,stdio:'inherit',...options});
  if(child.error)throw child.error;
  return child.status??1;
};
if(run(process.execPath,['lab.mjs','ready']))process.exit(1);
console.log(mode?'正在 ARM64 Linux 中检查机器人描述…':'正在检查并导入新模型，原项目保留…');
const fd=openSync(file,'r');
try{
  const ssh=join(process.env.SystemRoot,'System32','OpenSSH','ssh.exe');
  const result=run(ssh,['-F','.state/ssh.config','-o','BatchMode=yes','-T','pilab',
    'python3 ~/projects/ros/model.py -'+(mode?'':' --install')],{stdio:[fd,'inherit','inherit']});
  if(result)console.error('模型传输或检查失败，请检查上方提示。');
  process.exitCode=result;
}finally{closeSync(fd);}
