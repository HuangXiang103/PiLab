const fs=require('node:fs'),assert=require('node:assert/strict');
require('./browser.cjs')(async({page,click,act,shot})=>{
 const upload=file=>page.locator('[data-ui=file]').setInputFiles(file);
 const n=async num=>page.waitForFunction(num=>document.querySelectorAll('[data-row]').length===num,num,{timeout:40000});
 const fixture=`<?xml version="1.0"?>
 <robot name="工业滑台">
 <link name="base"><visual><origin xyz="0 0 0.02"/><geometry><box size="0.25 0.15 0.04"/></geometry></visual></link>
 <link name="tower"><visual><origin xyz="0 0 0.045"/><geometry><cylinder radius=".025" length="0.09"/></geometry><material name="orange"><color rgba="1 .55 .14 1"/></material></visual></link>
 <link name="eye"><visual><geometry><sphere radius=".017"/></geometry></visual></link>
 <joint name="yaw" type="revolute"><parent link="base"/><child link="tower"/>
 <origin xyz="0.05 0 0.04"/><axis xyz="0 0 1"/><limit lower="-1.57" upper="1.57"/></joint>
 <joint name="rail" type="prismatic"><parent link="tower"/><child link="eye"/><origin xyz=".03 .01 .081"/>
 <axis xyz="1 0 0"/><limit lower="0" upper="0.04"/></joint></robot>`;
 await upload({name:'stage.urdf',mimeType:'text/xml',buffer:Buffer.from(fixture)});await n(3);
 const geom=await page.evaluate(async text=>{
   const {parseRobot}=await import('./studio/urdf.js'),{compileRobot}=await import('./studio/rig.js');
   const {Vector3}=await import('three');
   const obj=await parseRobot(new File([text],'sample.urdf'));
   const r=compileRobot(obj);const target=r.items.get(obj.parts[2].id).offset;
   r.set([Math.PI/3,.035]);const p=target.getWorldPosition(new Vector3());
   if(p.distanceTo(new Vector3(65*Math.sin(Math.PI/3)+5,121,50+32.5-10*Math.sin(Math.PI/3)))>.001)throw Error('invalid URDF FK '+p.toArray());
   return p.toArray();
 },fixture);console.log('rotary + prismatic FK',geom);
 await act('run');await page.locator('[data-el=sliders] input').first().fill('25');
 await page.locator('[data-el=sliders] output').last().click();
 const manual=page.locator('[data-el=sliders] input[type=number]');
 await manual.fill('20');await manual.press('Enter');await shot('urdf-stage');
 assert.match(await page.locator('[data-el=sliders] output').last().textContent(),/20\.0 mm/);
 await click('[data-el=return]');
 await upload('.state/export.zip');await n(18);
 await shot('urdf-zip',950);
 const specs=await page.locator('[data-ui=size]').textContent();console.log('ZIP dimensions',specs);
 await act('run');await page.locator('[data-el=demo]').waitFor();
 assert.match(await page.locator('[data-el=motion]').textContent(),/4 轮差速/);
 await page.keyboard.down('w');await page.waitForTimeout(800);await page.keyboard.up('w');await page.waitForTimeout(450);
 const travel=+await page.locator('[data-el=r0]').textContent();assert.ok(travel>.12);
 await click('[data-el=return]');await page.locator('[data-ui=saved]').filter({hasText:'已保存'}).waitFor();
 await page.reload();await n(18);assert.equal(await page.locator('[data-ui=size]').textContent(),specs);
 const event=page.waitForEvent('download');await page.keyboard.press('Control+s');
 await (await event).saveAs('.state/urdf.robot.json');
 const saved=JSON.parse(fs.readFileSync('.state/urdf.robot.json'));assert.equal(saved.files.length,1);
 await act('new');await click('[data-kit=empty]');await upload('.state/urdf.robot.json');await n(18);
 assert.equal(await page.locator('[data-ui=size]').textContent(),specs);
 console.log('PASS primitive URDF and zipped STL assembly, drive',travel,'indexedDB and JSON round trip');
},{connect:process.env.PILAB==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
