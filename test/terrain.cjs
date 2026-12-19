const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser.cjs')(async({page:p,act,click})=>{
  const el=name=>p.locator('[data-el="'+name+'"]'),go=name=>el(name).click();
  const tool=kind=>click('[data-prop-kind="'+kind+'"]');
  const here=async(x,y)=>{
    await el('forward').fill(String(x));await el('left').fill(String(y));await go('put');
  };
  const download=async action=>{
    const done=p.waitForEvent('download');
    await action();
    const f=await done;return {file:await f.path(),name:f.suggestedFilename()};
  };
  const exportField=async()=>{
    const out=await download(()=>go('saveField'));
    assert.match(out.name,/\.field\.json$/);
    return JSON.parse(fs.readFileSync(out.file,'utf8'));
  };
  const count=async n=>assert.match(await el('fieldTip').textContent(),new RegExp('已放置 '+n+' / 48'));
  const changeSite=i=>el('sites').selectOption(String(i));
  await act('run');await go('layout');
  assert.equal(await p.locator('.field-palette button').count(),8);
  await tool('rack');await p.keyboard.press('r');
  assert.equal(await el('turnValue').textContent(),'90°');
  await here(0,0);assert.match(await el('fieldTip').textContent(),/出生点/);
  await here(1.5,0);await count(1);
  const exact=await exportField();
  assert.deepEqual(exact.items,[{kind:'rack',x:0,z:1.5,turn:1}]);
  await tool('move');
  const b=await el('stage').boundingBox();
  const meters=13.5*2*Math.tan(25*Math.PI/180)/Math.min(1,b.width/b.height);
  await p.mouse.click(b.x+b.width/2,b.y+b.height*(.5-1.5/meters));
  assert.equal(await el('put').isDisabled(),false);
  await go('turn');await here(2.84,-.15);await count(1);
  const moved=await exportField();
  assert.deepEqual(moved.items,[{kind:'rack',x:-.15,z:2.84,turn:2}]);
  await go('clear');await count(0);await p.keyboard.press('Control+z');await count(1);
  assert.deepEqual(await exportField(),moved);
  await p.keyboard.press('Control+y');await count(0);
  await go('unplace');await go('unplace');assert.deepEqual(await exportField(),exact);
  await changeSite(5);await count(0);await tool('post');await here(1.25,0);await count(1);
  await go('finish');await go('return');
  const json=await download(()=>p.keyboard.press('Control+s'));
  const saved=JSON.parse(fs.readFileSync(json.file,'utf8'));
  assert.equal(saved.terrain.site,5);
  assert.deepEqual(saved.terrain.layouts[0],exact.items);
  assert.equal(saved.terrain.layouts[5][0].kind,'post');
  await act('new');await click('[data-kit=rover]');await act('run');await go('layout');await count(0);
  await changeSite(2);
  const load=async data=>el('fieldFile').setInputFiles({name:'sample.field.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(data))});
  await load(exact);
  await el('fieldTip').filter({hasText:'已放置 1'}).waitFor();
  assert.equal(await el('sites').inputValue(),'0');
  await go('unplace');await count(0);await go('replaceProp');await count(1);
  await load({...exact,items:[{...exact.items[0],turn:13}]});
  await el('fieldTip').filter({hasText:'场地数据无效'}).waitFor();
  await load({...exact,items:[...exact.items,...exact.items]});
  await el('fieldTip').filter({hasText:'场地与当前机器人'}).waitFor();
  assert.deepEqual(await exportField(),exact);
  await go('finish');await go('return');
  await p.locator('[data-ui=file]').setInputFiles({name:json.name,mimeType:'application/json',buffer:fs.readFileSync(json.file)});
  await p.waitForFunction(async()=>{
    const {listProjects}=await import('/studio/projects.js');
    return (await listProjects()).length>=3;
  });
  await act('run');await go('layout');await count(1);assert.equal(await el('sites').inputValue(),'5');
  await changeSite(0);assert.deepEqual(await exportField(),exact);
  await go('finish');await go('return');await p.reload();
  await p.locator('[data-row]').first().waitFor();await act('run');await go('layout');
  assert.deepEqual(await exportField(),exact);
  const stats=await p.evaluate(async()=>{
    const {propTypes,makeProp,propBounds,range}=await import('/studio/world.js');
    const {readField,validateLayout}=await import('/studio/terrain.js');
    const {fresh,encode,decode,projectBlob,loadFile}=await import('/studio/projects.js');
    const bounds=turn=>propBounds({kind:'wall',x:0,z:2,turn});
    const test=[0,1].map(i=>range(0,0,0,[bounds(i)]));
    const shapes=Object.keys(propTypes).every(k=>makeProp(k,0,1,1).group.children.length);
    const doc=fresh('rover');doc.terrain.layouts[0]=[{kind:'wall',turn:1,x:1,z:1}];
    const blob=await projectBlob(doc,true);
    const roundtrip=await loadFile(new File([blob],'demo.robot.zip'));
    const row=await encode(doc,false);
    delete row.terrain;
    localStorage.setItem('pilab.terrains.v1.0','[{"kind":"drum","x":1,"z":1.1}]');
    const legacy=await decode(row,true);
    const clean=await decode(row);
    let bad=0;
    for(const items of [Array(49).fill({kind:'post',x:1,z:2}),[{kind:'post',x:NaN,z:3}],
      [{kind:'invalid',x:1,z:2}],[{kind:'rack',x:5.9,z:2}]]){
      try{validateLayout(items);}catch{bad++;}
    }
    try{await readField(new Blob(['x'.repeat(65537)]));}catch{bad++;}
    return {bad,test,shapes,legacy:legacy.terrain.layouts[0],clean:clean.terrain.layouts[0],zip:roundtrip.doc.terrain.layouts[0]};
  });
  assert.deepEqual(stats,{bad:5,test:[1.895,1.42],shapes:true,legacy:[{kind:'drum',x:1,z:1.1,turn:0}],
    clean:[],zip:[{kind:'wall',turn:1,x:1,z:1}]});
  console.log('PASS exact position, move, turn, undo, per-project layouts, field sharing, imports, archive, legacy and rotated lidar bounds');
}).catch(e=>{console.error(e);process.exitCode=1;});
