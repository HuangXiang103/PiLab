// Independent of the network and vendor meshes. The optional Go2 test uses
// the actual, pinned description, while this fixture exercises the importer.
const assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,modal})=>{
  await act('new');await modal('go2');
  assert.match(await page.innerText('.ws-go2'),/42/);
  const before=await page.locator('[data-row]').count();
  let requests=0,offline=true;
  console.log('Simulating an unavailable upstream (HTTP 503), then invalid content');
  await page.context().route('https://raw.githubusercontent.com/**',async route=>{
    requests++;
    if(offline)return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:''});
    const {assets}=await import('../panel/studio/go2-source.js');
    const asset=assets.find(([path])=>route.request().url().endsWith('/'+path));
    await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:Buffer.alloc(asset[1])});
  });
  await click('[data-go2-load]');
  await page.locator('.ws-go2 [role=status]').filter({hasText:'下载失败'}).waitFor({timeout:30000});
  assert.equal(await page.locator('[data-row]').count(),before);
  offline=false;
  await click('[data-go2-load]');
  await page.locator('.ws-go2 [role=status]').filter({hasText:'校验失败'}).waitFor({timeout:30000});
  assert.ok(requests>0);
  await modal('close');
  assert.equal(await page.locator('[data-row]').count(),before);
  const stats=await page.evaluate(async()=>{
    const {zipSync,strToU8}=await import('three/addons/libs/fflate.module.js');
    const {loadFile,encode,decode}=await import('/studio/projects.js');
    const {compileRobot}=await import('/studio/rig.js');
    const {Box3,Vector3}=await import('three');
    const mesh=`<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
      <asset><unit name="mm" meter="0.001"/><up_axis>Z_UP</up_axis></asset>
      <library_geometries><geometry id="g"><mesh>
      <source id="p"><float_array id="a" count="9">0 0 0 150 0 0 0 80 20</float_array>
      <technique_common><accessor source="#a" count="3" stride="3">
      <param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/>
      </accessor></technique_common></source>
      <vertices id="v"><input semantic="POSITION" source="#p"/></vertices>
      <triangles count="1"><input semantic="VERTEX" source="#v" offset="0"/><p>0 1 2</p></triangles>
      </mesh></geometry></library_geometries>
      <library_visual_scenes><visual_scene id="s"><node id="n"><instance_geometry url="#g"/></node></visual_scene></library_visual_scenes>
      <scene><instance_visual_scene url="#s"/></scene></COLLADA>`;
    const robot=`<robot name="fixture"><link name="base"><visual><origin xyz=".05 .01 .02"/>
      <geometry><mesh scale="2 1 1" filename="package://fixture/shape.dae"/></geometry></visual></link></robot>`;
    function open(xml){
      return loadFile(new File([zipSync({'fixture/shape.dae':strToU8(xml),'fixture/robot.urdf':strToU8(robot)})],'fixture.zip'));
    }
    const {doc}=await open(mesh),again=await decode(await encode(doc,true));
    const rig=compileRobot(again);
    const box=new Box3().setFromObject(rig.group,true);
    const size=b=>b.getSize(new Vector3()).toArray().map(Math.round);
    const yup=compileRobot((await open(mesh.replace('Z_UP','Y_UP'))).doc);
    let rejected=0;
    for(const xml of ['<!DOCTYPE invalid>'+mesh,mesh.replace('<asset>','<image/><asset>'),mesh.replace('Z_UP','X_UP')]){
      try{await open(xml);}catch(e){if(/URDF/.test(e.message))rejected++;}
    }
    return {min:box.min.toArray().map(Math.round),size:size(box),yup:size(yup.box),rejected};
  });
  assert.deepEqual(stats,{min:[10,20,50],size:[80,20,300],yup:[20,80,300],rejected:3});
  console.log('PASS static DAE axes, units, scale, project reload, external data restrictions and Go2 digest checks');
}).catch(e=>{console.error(e);process.exitCode=1;});
