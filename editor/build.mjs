import {buildSync} from 'esbuild';
import {resolve} from 'node:path';
import {existsSync,statSync,mkdirSync,copyFileSync} from 'node:fs';

export function ensureEditor(){
  const root=resolve(import.meta.dirname,'..');
  // The optional STEP worker runs only when a user creates a mounting plate.
  // Keep its ES modules next to the WASM file so URL resolution also works offline.
  const dist=resolve(root,'node_modules/occt-wasm/dist'),local=resolve(root,'panel/generated/solid');
  mkdirSync(local,{recursive:true});
  for(const file of ['index.js','types.js','font5x7.js','svg.js','png.js','views.js','xcaf-document.js','occt-wasm.js','occt-wasm.wasm']){
    const src=resolve(dist,file),dest=resolve(local,file),s=statSync(src),d=statSync(dest,{throwIfNoEntry:false});
    if(!d||s.size!==d.size||s.mtimeMs>d.mtimeMs)copyFileSync(src,dest);
  }
  const entry=resolve(root,'editor/entry.mjs'),output=resolve(root,'panel/generated/editor.js');
  if(existsSync(output)&&[entry,resolve(root,'package-lock.json')].every(f=>statSync(f).mtimeMs<statSync(output).mtimeMs))return;
  buildSync({entryPoints:[entry],outfile:output,bundle:true,format:'esm',platform:'browser',
    minify:true,legalComments:'inline',target:'es2022'});
}
