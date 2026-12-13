/* Export editable, particle-free bridge cels from the shipping renderer. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
const p=await b.newPage();await p.goto(require('url').pathToFileURL(path.resolve('Wisp-Combined-RC1.html')).href+'?qa');
await p.waitForSelector('[data-ready=yes]');
const result=await p.evaluate(()=>{
 Wisp.pause(true);const q=WispQA,sheet=document.createElement('canvas');sheet.width=5*424;sheet.height=16*456;
 const g=sheet.getContext('2d'),clips={};let row=0,t=0;
 for(const n of ['movingLeft','movingRight','working','greeting','waiting','sad','hop','review']){
  t+=9600;q.change(n,t);
  for(const entering of [true,false]){
   const d=n==='review'?(entering?[85,95,110,100,90]:[95,100,110,90,85]):[50,60,65];
   if(!entering){
    t+=n==='review'?1850:175+(n==='hop'?q.chain.map(c=>c[2]):q.rows[n].durationsMs).reduce((a,b)=>a+b,0);
    if(n==='review')q.change('idle',t);
   }
   let age=0;for(const [k,ms] of d.entries()){
    const pose=q.pose(t+age+1);if(!pose.mix)throw Error('Expected bridge '+n);
    g.drawImage(q.bitmap(pose).canvas,k*424,row*456);age+=ms;
   }
   clips[n+(entering?'In':'Out')]={row:row++,durationsMs:d};
  }
 }
 return {png:sheet.toDataURL().split(',')[1],layout:{texture:'bridges.png',frameWidth:424,frameHeight:456,clips}};
});
fs.writeFileSync('assets/bridges.png',Buffer.from(result.png,'base64'));
fs.writeFileSync('assets/bridges.json',JSON.stringify(result.layout,null,2));
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
