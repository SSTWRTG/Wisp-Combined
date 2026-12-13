const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
try{
const p=await b.newPage(),url=require('url').pathToFileURL(path.resolve('Wisp-Combined-RC1.html')).href+'?qa';
await p.goto(url);await p.waitForSelector('[data-ready=yes]');await p.evaluate(()=>Wisp.pause(true));
const framesDir=process.argv[2];fs.mkdirSync(framesDir,{recursive:true});
for(let t=0;t<=6560;t+=40){
 const frame=await p.evaluate(t=>{
 const q=WispQA;
 const cues={400:'hop',1520:'review',3440:'idle',4400:'working',4720:'hop',4920:'greeting'};
 if(cues[t])q.change(cues[t],t);
 q.render(t);return document.querySelector('#cat').toDataURL().split(',')[1];
 },t);
 fs.writeFileSync(path.join(framesDir,t+'.png'),Buffer.from(frame,'base64'));
}
for(const [i,n] of ['idle','movingLeft','movingRight','greeting','working','waiting','sad','hop','review','gaze'].entries()){
 const data=await p.evaluate(([i,n])=>{
 const q=WispQA,t=10000+i*2400;
 q.change(n==='gaze'?'idle':n,t);if(n==='gaze')q.look(4,t+700);
 q.render(t+({hop:500,greeting:410,working:440,review:780,gaze:1050}[n]||530));return document.querySelector('#cat').toDataURL().split(',')[1];
 },[i,n]);
 fs.writeFileSync(path.join(framesDir,n+'.png'),Buffer.from(data,'base64'));
}
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
