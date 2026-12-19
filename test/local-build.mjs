// Validate the shared VS Code task commands. No vendor extension, security
// preference change or interactive desktop is needed to exercise the CLI.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {create,build} from '../build.mjs';

const root=resolve(import.meta.dirname,'..');
const guest=process.argv.includes('--guest');
const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
const config=read('PiLab.code-workspace');
const manifest=read('guest/starters/manifest.json');
const get=id=>config.tasks.inputs.find(input=>input.id===id);
const actions=config.tasks.tasks;
assert.equal(config.folders[0].path,'.');
assert.deepEqual(new Set(get('starter').options.map(o=>o.value)),new Set(Object.keys(manifest)));
assert.equal(new Set(actions.map(t=>t.label)).size,actions.length);
for(const t of actions){
  assert.equal(t.type,'process');assert.equal(t.command,'node');
  assert.ok(t.args[0].endsWith('.mjs')&&readFileSync(join(root,t.args[0])).length);
  if(t.dependsOn)assert.ok(actions.some(other=>other.label===t.dependsOn));
  if(t.group?.isDefault)assert.equal(t.args[2],'${file}');
}
mkdirSync(join(root,'.state'),{recursive:true});
const workspace=mkdtempSync(join(root,'.state','build-fixture-'));
const paths={};
for(const [kind,files] of Object.entries(manifest)){
  const name='local_'+kind;
  const folder=paths[kind]=create(kind,name,workspace);
  const actual=readdirSync(folder).sort();
  assert.deepEqual(actual,files.map(f=>kind==='module'&&f==='driver.c'?name+'.c':f).sort());
  for(const filename of actual)assert.doesNotMatch(readFileSync(join(folder,filename),'utf8'),/@(NAME|NODE)@/);
  assert.throws(()=>create(kind,name,workspace),/EEXIST/);
}
for(const name of ['../','a','bad/name','con','LZ','1abc','test+foo'])assert.throws(()=>create('c',name,workspace));
assert.throws(()=>build('test',join(root,'guest'),workspace),/Choose work/);
console.log('PASS local project creation for all eight starters, task inputs and duplicate handling');
if(guest){
  // Check the project selected by an absolute editor path in a directory
  // outside the package. Actual build calls still use the PiLab host keys.
  const src=join(paths.c,'main.c');
  writeFileSync(src,readFileSync(src,'utf8').replace(/\r?\n/g,'\r\n'));
  for(const [kind,path] of Object.entries(paths)){
    const result=build('test',kind==='c'?src:path,workspace);
    assert.equal(result.machine,'aarch64');
    if(kind==='module'){
      assert.ok(result.files.includes('local_module.ko'));
      const ko=readFileSync(join(result.out,'local_module.ko'));
      assert.equal(ko.readUInt16LE(18),183);
      assert.ok(ko.includes(Buffer.from('vermagic='+result.kernel+' ')));
      const dt=readFileSync(join(result.out,'sample.dtbo'));
      assert.equal(dt.readUInt32BE(0),0xd00dfeed);
      assert.ok(dt.includes(Buffer.from('pilab,local-module')));
    }
    if(['c','cpp','iio','can'].includes(kind)){
      assert.ok(result.files.length);
      for(const file of result.files){
        const data=readFileSync(join(result.out,file));
        assert.equal(data.readUInt32BE(0),0x7f454c46);
        assert.equal(data.readUInt16LE(18),183);
      }
    }
  }
  assert.ok(readFileSync(src,'utf8').includes('\r\n'));
  assert.ok(!readdirSync(paths.module).includes('local_module.ko'));
  console.log('PASS eight guest builds and tests, ARM64 binaries, vermagic, DTBO and source preservation');
}
