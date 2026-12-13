const {chromium}=require('playwright'),path=require('path'),assert=require('assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const p=await b.newPage();await p.goto(require('url').pathToFileURL(path.resolve('Wisp-Combined-RC1.html')).href+'?qa');await p.waitForSelector('[data-ready=yes]');
 const r=await p.evaluate(()=>{
 Wisp.pause(true);const q=WispQA,t=9430;q.change('hop',8750);
 const times=Array.from({length:20},(_,i)=>t+40*i);
 const trace=()=>times.map(stamp=>q.render(stamp).list);
 const before=trace(),born=new Set(before[0].map(z=>z[0]));
 q.change('review',t);q.change('working',t+65);q.change('idle',t+170);
 const after=trace();let compared=0;
 for(let i=0;i<times.length;i++)for(const z of before[i]){
 if(!born.has(z[0]))continue;const item=after[i].find(v=>v[0]===z[0]);
 if(JSON.stringify(item)!==JSON.stringify(z))throw Error('trajectory at '+times[i]+' id '+z[0]);compared++;
 }
 return {comparisons:compared,start:t,end:times.at(-1),ids:[...born]};
 });
 assert(r.comparisons>30);console.log(r);
 await p.locator('#dust').uncheck();assert.equal(await p.locator('#cat').getAttribute('data-tiles'),'0');
 await p.locator('#track').uncheck();await p.locator('#cat').hover();assert.equal(await p.locator('#cat').getAttribute('data-state'),'idle');
 await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.querySelector('#low').checked);
 await p.evaluate(()=>{Wisp.destroy();Wisp.pause(false)});const t=await p.evaluate(()=>WispQA.clock());await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>WispQA.clock()),t);
 console.log('particle toggle, follow toggle, motion preference and teardown verified');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
