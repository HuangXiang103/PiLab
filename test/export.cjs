const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser.cjs')(async({page,act,click,shot})=>{
  for(const type of ['bom','urdf']){
    await act('export');const event=page.waitForEvent('download',{timeout:90000});await click('[data-download="'+type+'"]');
    await (await event).saveAs('.state/export.'+(type==='bom'?'csv':'zip'));
  }
  assert.equal(fs.readFileSync('.state/export.csv','utf8').trim().split('\n').length,14);
  const stats=await page.evaluate(async()=>{
    const {kitInfo,kit}=await import('/studio/kits.js');
    const {packageFiles}=await import('/studio/robot-export.js');
    const rows=[];
    for(const [id] of kitInfo){
      const files=packageFiles(kit(id)),text=new TextDecoder().decode(files['urdf/robot.urdf']);
      const xml=new DOMParser().parseFromString(text,'application/xml');
      if(xml.querySelector('parsererror')||/NaN|Infinity/.test(text))throw Error('Invalid XML '+id);
      const links=[...xml.querySelectorAll('link')].map(l=>l.getAttribute('name'));
      const unique=new Set(links);if(links.length!==unique.size)throw Error('duplicate link');
      const joints=xml.querySelectorAll('joint');
      if(links.length!==joints.length+1)throw Error('Invalid tree '+id);
      for(const r of xml.querySelectorAll('parent,child'))if(!unique.has(r.getAttribute('link')))throw Error('Missing link '+id);
      for(const m of xml.querySelectorAll('mesh')){
        const name=m.getAttribute('filename').split('pilab_description/').at(-1);
        if(!files[name]||files[name].length<134)throw Error('Missing geometry');
      }
      rows.push([id,links.length,joints.length,xml.querySelectorAll('mesh').length]);
    }
    return rows;
  });console.table(stats);
}).catch(e=>{console.error(e);process.exitCode=1;});
