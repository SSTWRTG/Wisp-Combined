const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  for(const [width,height,motion] of [[1280,900,'no-preference'],[390,844,'no-preference'],[320,568,'reduce']]){
   const context=await browser.newContext({viewport:{width,height},isMobile:width<400,hasTouch:width<400,deviceScaleFactor:width<400?3:1,reducedMotion:motion,offline:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
   await page.goto(pathToFileURL(resolve('dist/Wisp-Developer.html')).href);
   await page.waitForFunction(()=>document.querySelector('#cat').dataset.ready==='yes');
   const aligned=()=>page.waitForFunction(()=>{
    const c=document.querySelector('#cat').getBoundingClientRect(),r=document.querySelector('.night-scene').getBoundingClientRect();
    return c.width>0&&Math.abs(c.left-r.left)<.1&&Math.abs(c.top-r.top)<.1&&Math.abs(c.width-r.width)<.1&&Math.abs(c.height-r.height)<.1;
   });
   await aligned();
   const look=()=>page.evaluate(async()=>{
    await document.fonts.ready;
    const style=selector=>getComputedStyle(document.querySelector(selector));
    return {scene:style('.night-scene').display,stars:style('.night-star').animationName,
      color:style('.cat-scene').backgroundColor,pixel:style('#cat').imageRendering,
      columns:style('.keys').gridTemplateColumns.split(' ').length,
      overflow:document.documentElement.scrollWidth-innerWidth,
      font:[...document.fonts].find(f=>f.family==='Wisp Pixel Web')?.status};
   });
   let s=await look();
   assert.equal(s.scene,'block');assert.equal(s.stars,motion==='reduce'?'none':'night-twinkle');
   assert.equal(s.font,'loaded');assert.equal(s.pixel,'pixelated');assert.ok(s.overflow<=1);
   assert.equal(s.columns,width<400?3:2);
   await page.getByRole('button',{name:'背景：夜间房间',exact:true}).click();
   s=await look();
   assert.equal(s.scene,'none');assert.equal(s.color,'rgb(174, 187, 189)');
   await page.getByRole('button',{name:'背景：纯色',exact:true}).click();
   assert.equal((await look()).scene,'block');
   await aligned();
   await page.getByRole('button',{name:'暂停',exact:true}).click();
   assert.equal((await look()).stars,'none');
   await page.getByRole('button',{name:'继续',exact:true}).click();
   if(motion==='no-preference'){
    await page.getByRole('checkbox',{name:'低动态',exact:true}).setChecked(true);
    assert.equal((await look()).stars,'none');
    await page.getByRole('checkbox',{name:'低动态',exact:true}).setChecked(false);
    assert.equal((await look()).stars,'night-twinkle');
   }
   await page.locator('[data-action="review"]').click();
   await page.waitForFunction(()=>document.querySelector('#badge').textContent==='闭眼趴睡');
   assert.deepEqual(errors,[]);await context.close();
  }
  console.log('Room/solid, font, offline, pause and reduced motion: verified at 1280, 390 and 320 px.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
