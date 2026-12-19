require('./browser.cjs')(async({page,shot,click,act,modal})=>{
 await shot('studio',1250);
 await click('.ws-node:has-text("激光雷达") button[data-pick]');
 await shot('selected');
 await act('none');await act('explode');
 await shot('exploded',930);
 await act('explode');await page.waitForTimeout(480);
 await act('new');await shot('preset');
 await modal('close');
 for(const [width,height] of [[1280,720],[1024,768],[820,730],[390,850]]){
  await page.setViewportSize({width,height});await act('center');await shot('studio'+width);
  console.log(width,await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]));
 }
},{connect:process.env.PILAB==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
