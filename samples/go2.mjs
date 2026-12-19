// Optional, local, self-contained URDF package for offline use.
import {resolve,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {zipSync} from 'three/addons/libs/fflate.module.js';
import {assemble,fileName,repo,revision} from '../panel/studio/go2-source.js';

const output=fileURLToPath(new URL('./output/',import.meta.url));
const args=process.argv.slice(2);
if(args.length&&(args.length!==2||args[0]!=='--from'))throw Error('Usage: npm run go2 [-- --from folder]');
const source=args.length?resolve(args[1]):null;
console.log('Unitree Go2 · '+repo+'/tree/'+revision+'/robots/go2_description');
async function read(path,url,size){
  if(source)return readFile(join(source,basename(path)));
  // Use the host certificate store and proxy configuration on Windows.
  const {stdout}=await promisify(execFile)(process.platform==='win32'?'curl.exe':'curl',
    ['-q','--proto','=https','--fail','--silent','--show-error','--max-filesize',String(size),
      '--connect-timeout','20','--max-time','150','--retry','2',url],
    {windowsHide:true,encoding:'buffer',maxBuffer:size+1024});
  return stdout;
}
const files=await assemble(read,(count,n,path)=>console.log(count+'/'+n,path,'OK'));
const pack=zipSync(files,{level:3});
await mkdir(output,{recursive:true});
const dir=await mkdtemp(join(output,'Go2-'));
const path=join(dir,fileName);
await writeFile(path,pack,{flag:'wx'});
console.log('Open in PiLab · '+path);
