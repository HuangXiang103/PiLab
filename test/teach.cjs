const assert=require('node:assert/strict');
require('./browser.cjs')(async({page:p,act,click,shot})=>{
  const q=k=>p.locator('[data-pose="'+k+'"]'),target=k=>q(k).click();
  const motion=[];
  p.on('websocket',ws=>{
    if(!new URL(ws.url()).pathname.startsWith('/ros/'))return;
    ws.on('framereceived',({payload})=>{
      const value=JSON.parse(payload.toString());
      if(value.names&&value.joints)motion.push(value);
    });
  });
  for(const [kit,count] of [['arm',7],['dog',12]]){
    await act('new');await click('[data-kit="'+kit+'"]');await act('run');
    await click('[data-pane="1"]');await click('[data-pose=panel] summary');
    await target('capture');
    if(kit==='arm'){
      await click('[data-pose=ik] summary');
      for(const [i,v] of [175,112,242,28].entries())await q('axis'+i).fill(String(v));
      await target('apply');
    }else{
      await p.locator('[data-el=sliders] input').evaluateAll(inputs=>{
        for(const index of [0,3,6,9]){
          inputs[index].value=index%2?'-12':'12';
          inputs[index].dispatchEvent(new Event('input'));
        }
      });
    }
    await target('capture');await click('.pose-rail [data-frame="0"]');
    const link=p.locator('[data-el=connect]'),status=p.locator('[data-el=status]');
    await link.click();await status.filter({hasText:'已连接'}).waitFor({timeout:120000});
    motion.length=0;await target('ros');
    await q('tip').filter({hasText:/确认关节反馈|断开|无法运行|未到达|没有收到/}).waitFor({timeout:70000});
    assert.match(await q('tip').innerText(),/确认关节反馈/);
    assert.ok(motion.length>4);
    assert.ok(motion.every(m=>m.names.length===count&&m.joints.length===count));
    const read=async()=>p.locator('[data-el=sliders] output').evaluateAll(ns=>ns.map(n=>parseFloat(n.textContent)));
    await p.waitForTimeout(300);
    if(kit==='arm'){
      await target('read');
      for(const [i,v] of [175,112,242,28].entries())
        assert.ok(Math.abs(Number(await q('axis'+i).inputValue())-v)<.55);
      assert.ok(motion.some(m=>Math.abs(m.joints[0])<.55));
    }else{
      const angles=await read();
      assert.deepEqual([0,3,6,9].map(i=>angles[i]),[12,-12,12,-12]);
    }
    await shot('ros-teach-'+kit);
    console.log('PASS ROS 2 named joint playback',kit,count,'axes',motion.length,'feedback commands');
    await link.click();await click('[data-el=return]');
  }
},{connect:true,w:1440,h:980}).catch(e=>{console.error(e);process.exitCode=1;});
