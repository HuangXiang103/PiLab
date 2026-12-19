const fs=require('node:fs'),assert=require('node:assert/strict');
require('./browser.cjs')(async({page,act,click,shot})=>{
 const step='node_modules/occt-import-js/test/testfiles/cax-if/as1_pe_203.stp';
 const upload=file=>page.locator('[data-ui=file]').setInputFiles(file);
 const waitN=n=>page.waitForFunction(n=>document.querySelectorAll('[data-row]').length===n,n,{timeout:42000});
 await act('new');await click('[data-kit=empty]');
 await upload(step);await waitN(1);await shot('cadstep');
 await click('[data-tab=joint]');await page.locator('[data-prop=joint]').selectOption('revolute');
 await act('run');await page.locator('[data-el=control] input[type=range]').waitFor();
 await page.locator('[data-el=control] input[type=range]').fill('45');
 await page.waitForTimeout(610);assert.ok((await page.locator('[data-el=control] output').textContent()).includes('45.'));
 await click('[data-el=return]');
 const glb=await page.evaluate(async()=>{
   const THREE=await import('three'),{GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
   return Array.from(new Uint8Array(await new GLTFExporter().parseAsync(new THREE.Mesh(new THREE.BoxGeometry(.12,.025,.16),new THREE.MeshStandardMaterial()),{binary:true})));
 });
 const obj={name:'flange.obj',mimeType:'text/plain',buffer:Buffer.from('v 0 0 0\nv 20 0 0\nv 0 20 10\nf 1 2 3\n')};
 const stl={name:'plate.stl',mimeType:'model/stl',buffer:Buffer.from('solid one\n facet normal 0 0 1\n  outer loop\n   vertex 0 0 0\n   vertex 26 0 0\n   vertex 0 15 0\n  endloop\n endfacet\nendsolid one\n')};
 await upload([obj,stl,{name:'bracket.glb',mimeType:'model/gltf-binary',buffer:Buffer.from(glb)}]);await waitN(4);
 console.log('GLB',await page.locator('[data-ui=partSize]').textContent());
 await page.locator('[data-ui=saved]').filter({hasText:'已保存'}).waitFor();await page.reload();await waitN(4);
 const out=page.waitForEvent('download');await page.keyboard.press('Control+s');
 await (await out).saveAs('.state/cad.robot.json');
 const data=JSON.parse(fs.readFileSync('.state/cad.robot.json'));
 assert.equal(data.files.length,4);assert.equal(data.parts[0].joint.type,'revolute');
 await act('new');await click('[data-kit=empty]');await upload('.state/cad.robot.json');await waitN(4);
 console.log('PASS: STEP + joint, OBJ, STL, GLB, IndexedDB, export + reimport');
}).catch(e=>{console.error(e);process.exitCode=1;});
