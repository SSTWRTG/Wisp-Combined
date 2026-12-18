// Capture the same renderer as the single-file player. Never scale or
// re-quantize the artwork. Sampling is at the centre of each 4 x 4 cell.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright'),{PNG}=require('pngjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist/Wisp-Kit/godot/art');
const html=path.join(root,'dist/Wisp-Developer.html');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file)));
const W=106,H=114,bytes=W*H*4;
const beats=read('assets/beats.json'),eyes=read('assets/eye-layer.json');
const {normalIds}=read('assets/wisp.json'),{anchor}=read('originals/pivot.json');
if(anchor.length!==2||!anchor.every(Number.isInteger))throw Error('Integer [x,y] anchor required');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function sheet(file,cols){
 const imgs=[],known=new Map();
 return {
  add(pixels){
   if(pixels.length!==bytes)throw Error('Unexpected frame size');
   const key=hash(pixels);
   if(!known.has(key)){known.set(key,imgs.length);imgs.push(pixels);}
   const id=known.get(key);
   return [id%cols*W,Math.floor(id/cols)*H,W,H];
  },
  save(){
   const png=new PNG({width:cols*W,height:Math.ceil(imgs.length/cols)*H});
   png.data.fill(0);
   imgs.forEach((pixels,i)=>{
    for(let y=0;y<H;y++)pixels.copy(png.data,((Math.floor(i/cols)*H+y)*cols*W+i%cols*W)*4,y*W*4,(y+1)*W*4);
   });
   fs.writeFileSync(path.join(out,file),PNG.sync.write(png));
   console.log(file,imgs.length,'unique cells',png.width,png.height);
   return file;
  }
 };
}
const body=sheet('body.png',16),dust=sheet('fx.png',24),gaze=sheet('eyes.png',8);
const masks=[],index=new Map();
function overlay(a,b){
 // Fully transparent holes cannot be represented by drawing a second
 // transparent PNG alone. Mark only runs which first require a clear.
 const ink=Buffer.alloc(bytes),clear=[];
 for(let y=0;y<H;y++){
  let run=-1;
  for(let x=0;x<=W;x++){
   const i=(y*W+x)*4;
   const changed=x<W&&a.readUInt32LE(i)!==b.readUInt32LE(i);
   const erase=changed&&a[i+3]&&b[i+3]<255;
   if(changed)ink.writeUInt32LE(b.readUInt32LE(i),i);
   if(erase&&run<0)run=x;
   if(!erase&&run>=0){clear.push(run,y,x-run);run=-1;}
  }
 }
 const entry={rect:dust.add(ink),clear},key=JSON.stringify(entry);
 if(!index.has(key)){index.set(key,masks.length);masks.push(entry);}
 return index.get(key);
}
function stencil(pixels){
 const buf=Buffer.alloc(bytes);
 for(const [x,y,rgb] of pixels)buf.writeUInt32BE(parseInt(rgb+'ff',16),(y*W+x)*4);
 return gaze.add(buf);
}
const dirs=Array.from({length:16},(_,id)=>{
 const a=id*Math.PI/8;
 return {id,rect:stencil(eyes.eyes['gaze'+id]),focus:stencil(eyes.eyes['cue/focus'+id]),
         halfOffset:[Math.round(Math.sin(a))||0,-Math.round(Math.cos(a))||0]};
});
async function sample(page,name){
 // Each non-interactive clip has a documented origin (phase 0). Live
 // interaction must keep release history, and is handled by the runtime.
 const state=await page.evaluate(({name,beats})=>{
  Wisp.pause(true);
  const q=WispQA,stamp=new Set([0]),meta={},stages=[];
  const add=(entry,t)=>{for(const [,ms] of entry){stamp.add(t);t+=ms;}return t;};
  let end=9600;
  if(name==='idle'){
   meta.mode='loop';meta.loopMs=[0,end];meta.clipMs=[0,end];
  }else{
   q.change(name,0);
   const plan=q.currentPlan(0);let t=add(plan.entry,0);
   plan.times.forEach((ms,k)=>{
    stamp.add(t);stages.push(t);
    for(const [delta] of beats[name+k]||[])stamp.add(t+delta);
    for(const [delta] of q.routes.tail[name+k]||[])if(delta<ms)stamp.add(t+delta);
    for(const [delta] of q.routes.tip[name+k]||[])if(delta<ms)stamp.add(t+delta);
    t+=ms;
   });
   meta.clipMs=[plan.clipAt,t];
   if(name==='review'){
    meta.mode='sleep';meta.loopMs=[plan.clipAt,t];
    q.change('idle',t);
    const waking=q.currentPlan(t);
    end=add(waking.entry,t);meta.wakeMs=[t,end];
   }else{
    meta.mode='once';end=add(plan.exit,t);
    if(end!==plan.end)throw Error('Exit drift '+name);
    if(name==='hop')meta.commitMs=[stages[1],plan.exitAt];
   }
  }
  for(let ms=0;ms<end;ms+=40)stamp.add(ms);
  const times=[...stamp].sort((a,b)=>a-b);
  meta.durationMs=end;
  return {times,meta};
 },{name,beats});
 const frames=[];
 for(let offset=0;offset<state.times.length;offset+=32){
  const pack=await page.evaluate(times=>{
   const q=WispQA,g=document.querySelector('#cat').getContext('2d');
   function pixels(t,dust){
    q.options.particles=dust;q.render(t);
    const a=new Uint32Array(g.getImageData(0,0,424,456).data.buffer);
    const v=new Uint32Array(106*114);
    for(let y=0;y<114;y++)for(let x=0;x<106;x++)v[y*106+x]=a[(4*y+2)*424+4*x+2];
    return btoa(String.fromCharCode(...new Uint8Array(v.buffer)));
   }
   return times.map(t=>{
    const p=q.pose(t);
    return {t,pose:p.beat||p.cel||p.n+p.k,a:pixels(t,false),b:pixels(t,true)};
   });
  },state.times.slice(offset,offset+32));
  for(const {t,pose,a,b} of pack){
   const base=Buffer.from(a,'base64'),composite=Buffer.from(b,'base64');
   const ms=(state.times[frames.length+1]??state.meta.durationMs)-t;
   const f={ms,pose,rect:body.add(base),fx:overlay(base,composite)};
   if(name==='idle'){
    const id=normalIds[t/40];
    f.lid=eyes.blink[t/40];
    if(f.lid!==2)f.under=stencil(eyes.erase[id]);
    if(f.lid===1)f.half=stencil(eyes.half[id]);
   }
   frames.push(f);
  }
 }
 return {...state.meta,frames};
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  fs.mkdirSync(out,{recursive:true});
  const actions={},routes=read('assets/routes.json');
  for(const name of ['idle',...Object.keys(routes.enter)]){
   const page=await browser.newPage();
   await page.goto(pathToFileURL(html).href+'?qa');
   await page.waitForFunction(()=>!!window.WispQA);
   actions[name]=await sample(page,name);
   await page.close();
  }
  const atlas={
   schema:'wisp.atlas/1',version:read('package.json').version,
   cell:[W,H],anchor,origin:'top-left',clockMs:0,
   alignment:{seated:anchor,prone:anchor},body:body.save(),
   switch:{default:'finish current support, latest request wins',afterOnce:'idle',
    hop:'defer until commitMs[1] during commitMs',review:'repeat loopMs until requested, then play wakeMs',
    steps:'in-place',ranges:'start inclusive, end exclusive; milliseconds'},
   actions,particles:{texture:dust.save(),clearRuns:'x,y,width',frames:masks},
   gaze:{texture:gaze.save(),type:'eyes-only',neutral:-1,angle:'clockwise from up, 22.5 degrees',directions:dirs},
   credit:'SST_WRTG / Wisp · CAT-normal + CAT-work-pet · CC BY 4.0 · derived frames'
  };
  fs.writeFileSync(path.join(out,'wisp.json'),JSON.stringify(atlas)+'\n');
  console.log('Exported',Object.keys(actions).length,'actions including idle, 16 eye directions,',masks.length,'FX masks');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
