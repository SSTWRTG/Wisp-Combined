const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const url=require('url').pathToFileURL(path.resolve(__dirname,'../Wisp-Combined-RC1.html')).href+'?qa';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const failures=[], requests=[];
 for(const phone of [false,true]){
 const p=await b.newPage({viewport:phone?{width:390,height:844}:{width:1080,height:900},isMobile:phone,hasTouch:phone});
 p.on('pageerror',e=>failures.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await p.goto(url);await p.waitForSelector('[data-ready=yes]');
 const c=p.locator('#cat'),wait=async(n,phase='clip')=>p.waitForFunction(([n,phase])=>{const d=document.querySelector('#cat').dataset;return d.state===n&&d.phase===phase;},[n,phase],{timeout:4000});
 for(const n of ['movingLeft','movingRight','greeting','working','waiting','sad','hop','review']){
 await p.locator('[data-action='+n+']').click();await wait(n,'bridge');await wait(n);
 }
 await c.scrollIntoViewIfNeeded();
 const box=await c.boundingBox(),s=Math.min(box.width/424,box.height/456),cx=box.x+box.width/2,cy=box.y+(box.height-456*s)/2+139*s;
 const session=await p.context().newCDPSession(p);
 async function aim(x,y,kind){if(phone)await session.send('Input.dispatchTouchEvent',{type:kind,touchPoints:kind==='touchEnd'?[]:[{x,y}]});else await p.mouse.move(x,y);}
 await aim(cx+50,cy,'touchStart');await p.waitForTimeout(1150);await wait('review');
 if(phone)await aim(0,0,'touchEnd');
 await p.locator('[data-action=idle]').click();await wait('idle','bridge');await wait('idle');
 await c.scrollIntoViewIfNeeded();
 for(let i=0;i<16;i++){
 const a=i*Math.PI/8;await aim(cx+64*s*Math.sin(a),cy-64*s*Math.cos(a),i?'touchMove':'touchStart');
 await p.waitForFunction(i=>{const d=document.querySelector('#cat').dataset;return d.state==='gaze'&&Number(d.frame)===i;},i,{timeout:3000});
 }
 await aim(cx,cy,'touchMove');await wait('idle');
 await aim(cx+50,cy,'touchMove');await wait('gaze');
 if(phone)await aim(0,0,'touchEnd');else await p.mouse.move(1,1);
 await wait('idle');
 await p.locator('#bg').click();await p.locator('#bg').click();await p.locator('#pause').click();
 const t=await p.evaluate(()=>WispQA.clock());await p.waitForTimeout(80);assert.equal(await p.evaluate(()=>WispQA.clock()),t);
 console.log(phone?'390x844 simulated touch':'1080x900 mouse','8 actions, sleep, wake, 16 sectors, neutral, release/leave, pause');
 await p.close();
 }
 const p=await b.newPage();await p.goto(url);await p.waitForSelector('[data-ready=yes]');
 const result=await p.evaluate(()=>{
 Wisp.pause(true);const q=WispQA,check=(v,m)=>{if(!v)throw Error(m);};
 let time=9555,common=0;
 for(const n of ['hop','working','review','greeting','sad','waiting','movingRight','movingLeft']){
 const t=time,before=q.render(t);q.change(n,t);const after=q.render(t);
 for(const z of before.list){const a=after.list.find(r=>r[0]===z[0]);check(JSON.stringify(z)===JSON.stringify(a),'teleported '+z);common++;}
 check(q.pose(t).phase==='bridge','entry');
 const start=t+(n==='review'?480:175)+(n==='greeting'?305:0);
 let elapsed=0;const d=n==='hop'?q.chain.map(x=>x[2]):q.rows[n].durationsMs;
 for(let i=0;i<d.length;i++){const f=q.pose(start+elapsed+d[i]/2);check(f.n===n&&f.k===i&&!f.mix,'cadence '+n+' '+i);elapsed+=d[i];}
 if(n!=='review')check(q.pose(start+elapsed+1).phase==='bridge','return');
 time+=2000;
 }
 let t=time;
 for(const n of ['hop','review','working','idle','hop','greeting']){
 const before=q.render(t);q.change(n,t);const after=q.render(t);
 check(JSON.stringify(before.list)===JSON.stringify(after.list),'interrupt release');t+=38;
 }
 check(common>20,'insufficient shard coverage');return {common};
 });
 console.log('same detached IDs at switches',result);
 assert.deepEqual(failures,[]);assert.deepEqual(requests,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
