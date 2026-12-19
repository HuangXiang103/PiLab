const assert=require('node:assert/strict');
const connect=process.env.PILAB==='1';
require('./browser.cjs')(async({page,act,click,modal,shot})=>{
  const untranslated=new Set(),overflow=new Set();
  const locale=async lang=>{
    await click('[data-lang="'+lang+'"]');
    assert.equal(await page.getAttribute('html','lang'),lang);
    assert.equal(await page.evaluate(()=>localStorage.getItem('pilab.locale')),lang);
  };
  const inspect=async view=>{
    await page.waitForTimeout(230);
    const result=await page.evaluate(()=>{
      const leaks=[],over=[];
      const root=document.querySelector('dialog[open]')||document.body;
      const marked='[data-verbatim], .xterm, .m-wheel, .m-tx, .m-data, .rx-screen,script,style';
      const han={test:s=>/[\u3400-\u9fff]/.test(String(s).replace(/(VSCode开发|启动实验室|开发终端|安全关机)\.cmd/g,''))};
      const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      while(walk.nextNode()){
        const node=walk.currentNode,el=node.parentElement,s=node.data.trim();
        if(!s||!han.test(s)||!el?.getClientRects().length||el.closest(marked))continue;
        leaks.push(s);
      }
      for(const el of root.querySelectorAll('[aria-label], [title], [placeholder], button, [data-default-name]')){
        if(!el.getClientRects().length||el.closest(marked))continue;
        for(const key of ['aria-label','title','placeholder']){
          const s=el.getAttribute(key);if(s&&han.test(s))leaks.push(key+' '+s);
        }
        if(el.hasAttribute('data-default-name')&&han.test(el.value))leaks.push('value '+el.value);
        if(el.matches('button')&&el.scrollWidth>el.clientWidth+4&&getComputedStyle(el).overflowX==='visible')over.push(el.textContent.trim().slice(0,50));
      }
      if(document.documentElement.scrollWidth>innerWidth+2)over.push('document '+document.documentElement.scrollWidth);
      return {leaks,over};
    });
    for(const s of result.leaks)if(!untranslated.has(s)){console.log(view,'untranslated',s.slice(0,160));untranslated.add(s);}
    for(const s of result.over)if(!overflow.has(s)){console.log(view,'overflow',s);overflow.add(s);}
  };
  await locale('en');
  await inspect('studio');await shot('studio-en');
  await click('[data-pick]');await click('[data-tab=joint]');await inspect('joint');
  assert.equal(await page.inputValue('input[data-prop=name]'),'Main chassis');
  await locale('zh-CN');
  assert.equal(await page.inputValue('input[data-prop=name]'),'主车架');
  assert.equal(await page.innerText('#sim'),'机器人工作台');
  await locale('en');
  await act('none');
  for(const id of ['new','projects','guide','inspect','plate','export']){
    await act(id);await inspect(id);
    if(id==='new'){await modal('go2');await inspect('go2');}
    if(id==='plate'){
      await shot('plate-plan-en');
      await page.fill('[data-plate-param=width]','12');await inspect('plate-error');
    }
    await modal('close');
  }
  await click('#help');await inspect('help');await click('#dismiss');
  await act('inventory');await page.waitForSelector('.lib-preview canvas');
  await inspect('inventory');
  await click('[data-section="4"]');await click('[data-item=bluepill]');await inspect('boards');await shot('boards-en');
  await click('[data-do=add]');
  await inspect('added');
  await act('undo');await click('[data-piece=servo]');await act('run');await page.waitForSelector('[data-el=demo]');
  await inspect('simulation');await shot('field-en');
  await click('[data-el=layout]');await inspect('scene-editor');
  await click('[data-prop-kind=move]');await inspect('scene-move');
  await click('[data-el=finish]');
  for(const i of [1,2,3,4,0]){
    await click('[data-pane="'+i+'"]');await inspect('pane '+i);
  }
  await click('[data-el=return]');await act('undo');
  await click('#models');await page.waitForSelector('[data-a=workshop]');await inspect('models');await shot('models-en');
  await click('#hardware');await inspect('bench');await shot('bench-en');
  await click('[data-rx=lessons]');await inspect('lessons');await click('[data-lesson=bme280]');
  await inspect('BME280');await shot('bme-en');
  await click('#esp');await page.waitForSelector('.m-canvas');await inspect('MCU');
  await click('[data-board=stm32f405]');await click('[data-attach=sg90]');await inspect('STM32');await shot('stm32-en');
  await click('#terminal');await page.waitForSelector('#ptyState');await inspect('terminal');
  await click('#driverLab');await inspect('drivers');await shot('drivers-en');await page.keyboard.press('Escape');
  await click('#linux');await inspect('desktop');
  await click('#sim');await page.reload();await page.waitForSelector('[data-pick]');
  assert.equal(await page.getAttribute('html','lang'),'en');
  assert.equal(await page.innerText('#sim'),'Robot Studio');
  const result=await page.evaluate(async()=>{
    const {kit}=await import('/studio/kits.js'),{packageFiles}=await import('/studio/robot-export.js');
    const doc=kit('rover'),files=packageFiles(doc);
    return ['README.md','parts.csv'].map(name=>new TextDecoder().decode(files[name]));
  });
  assert.match(result[0],/PiLab robot description/);assert.match(result[1],/Main chassis/);
  for(const s of result)if(/[\u3400-\u9fff]/.test(s))throw Error(s.split('\n').filter(l=>/[\u3400-\u9fff]/.test(l)).join('\n'));
  for(const [width,height] of [[1280,720],[1024,768],[820,730],[390,850]]){
    await page.setViewportSize({width,height});await act('center');await inspect('studio-'+width);await shot('en-'+width);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.setViewportSize({width:1440,height:900});
  await act('rename');
  await page.fill('.ws-form input','我的机械臂');await click('.ws-form button');
  await click('[data-pick]');
  await page.fill('[data-prop=name]','左前驱动轮');await page.press('[data-prop=name]','Enter');await page.locator('[data-prop=name]').blur();
  await page.waitForTimeout(600);
  for(const lang of ['zh-CN','en']){
    await locale(lang);assert.equal(await page.innerText('[data-ui=name]'),'我的机械臂');
    assert.equal(await page.locator('[data-pick] span').first().innerText(),'左前驱动轮');
  }
  await page.reload();await page.waitForSelector('[data-pick]');
  assert.equal(await page.innerText('[data-ui=name]'),'我的机械臂');
  assert.equal(await page.locator('[data-pick] span').first().innerText(),'左前驱动轮');
  console.log('Language test',untranslated.size,'untranslated,',overflow.size,'overflow candidates');
  assert.equal(untranslated.size,0);
},{connect}).catch(e=>{console.error(e);process.exitCode=1;});
