const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const test=require('./browser.cjs'),host=require('./host.cjs');
const root=process.cwd();
async function main(){
  fs.mkdirSync('.state',{recursive:true});
  const cwd=fs.mkdtempSync(path.resolve('.state','editor-test-'));
  const app=path.join(cwd,'stm32','app.c');
  const extra={};
  for(const [key,p] of Object.entries({
    PILAB_ARM_BIN:'.state/arm-toolchain/xpack-arm-none-eabi-gcc-15.2.1-1.1/bin',
    PILAB_ARM_QEMU:'.state/ucrt64/bin/qemu-system-aarch64.exe'
  }))if(!process.env[key]&&fs.existsSync(p))extra[key]=path.resolve(p);
  try{
    // Only copy application sources and dependencies. No guests, keys, user
    // projects, previous workspaces, or build output are touched by this test.
    const files=fs.readdirSync(root).filter(f=>f.endsWith('.mjs'));
    for(const f of [...files,'package.json','package-lock.json','editor','panel','node_modules','stm32','avr','pico',
        'esp32/esp32.mjs','esp32/pilab']){
      fs.cpSync(f,path.join(cwd,f),{recursive:true,filter:p=>path.basename(p)!=='.state'});
    }
    const original=fs.readFileSync(app,'utf8').replace(/\r\n/g,'\n');
    const changed=original.replace(/\n    send\("READY " BOARD_NAME/,'\n    send("PILAB EDIT TEST\\n");\n    send("READY " BOARD_NAME');
    assert.notEqual(original,changed);
    await host('mcu',async env=>{
      process.env.PILAB_PORT=env.PILAB_PORT;process.env.PILAB_TEST_STATE=env.PILAB_TEST_STATE;
      delete process.env.PILAB_BRIDGE;
      await test(async({page,click,shot})=>{
        const wait=s=>page.waitForSelector('.m-state[data-s="'+s+'"]',{timeout:32000});
        const edit=async()=>{await click('[data-m=edit]');await page.waitForSelector('.cm-content');};
        const action=k=>click('[data-source="'+k+'"]');
        const input=body=>page.setInputFiles('.code-lab input[type=file]',
          {name:'app.c',mimeType:'text/plain',buffer:Buffer.from(body)});
        const status=message=>page.locator('.code-save b').filter({hasText:message}).waitFor();
        const read=()=>fs.readFileSync(app,'utf8');
        await wait('stopped');await click('[data-board=stm32f405]');await edit();
        await shot('firmware-editor');
        await action('find');await page.locator('.cm-search').waitFor();
        await page.keyboard.press('Escape');
        await input(Buffer.from([0xff,0xfe,0x80]));await status('UTF-8');
        assert.equal(read(),original);
        await input(changed);await status('已导入草稿');
        await page.locator('.cm-content').focus();await page.keyboard.press('Control+s');
        await status('已保存到项目');assert.equal(read(),changed);
        await page.locator('.cm-content').focus();await page.keyboard.press('Control+Enter');
        await wait('built');await click('[data-m=run]');await wait('running');
        await page.locator('.m-log').filter({hasText:'PILAB EDIT TEST'}).waitFor();
        await click('[data-m=stop]');await wait('stopped');
        await edit();await action('restore');await status('已载入备份');
        await action('save');await status('已保存到项目');assert.equal(read(),original);
        assert.equal(await page.locator('.code-nav select option').count(),2);
        await input(changed);await status('已导入草稿');
        fs.appendFileSync(app,'\n/* external editor */\n');
        await action('save');await status('磁盘上的文件已更新');
        assert.match(read(),/external editor/);
        const event=page.waitForEvent('download');await action('download');
        assert.equal(fs.readFileSync(await (await event).path(),'utf8'),changed);
        page.once('dialog',d=>d.accept());
        await action('reload');await status('已重新读取磁盘文件');
        await action('close');
        await click('[data-lang=en]');await click('[data-board=s3mini]');await edit();
        assert.match(await page.locator('.code-nav code').textContent(),/pilab\.ino/);
        assert.doesNotMatch(await page.locator('.code-lab').innerText().then(t=>t.split('UTF-8').at(-1)),/[\u4e00-\u9fff]/);
        await shot('esp32-editor-en');await action('close');
        for(const [family,board,path] of [['avr','nano','avr/app.c'],['pico','picoW','pico/app.c']]){
          await page.selectOption('.m-family',family);
          await click('[data-board="'+board+'"]');await edit();
          assert.equal(await page.locator('.code-nav code').textContent(),path);
          assert.doesNotMatch(await page.locator('.code-save').innerText(),/[\u3400-\u9fff]/);
          await action('close');
          assert.doesNotMatch(await page.innerText('.m-compat'),/[\u3400-\u9fff]/);
          assert.equal(await page.locator('[data-board][aria-pressed=true]').getAttribute('data-board'),board);
        }
      },{connect:true,mcu:true});
    },{cwd,extra});
    console.log('PASS isolated firmware import, save, compile, UART, history, conflict handling and draft download');
  }finally{
    if(path.dirname(cwd)===path.resolve(root,'.state')&&path.basename(cwd).startsWith('editor-test-'))
      fs.rmSync(cwd,{recursive:true,force:true,maxRetries:6,retryDelay:250});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
