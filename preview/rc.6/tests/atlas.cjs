// Independent consumer. Reconstruct transparent pixels with no access to
// masks or the source drawings, then check the actual offline canvas.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const {PNG}=require('pngjs'),{chromium}=require('playwright');
const here=path.resolve('dist/Wisp-Kit/godot/art');
const meta=JSON.parse(fs.readFileSync(path.join(here,'wisp.json')));
const load=file=>PNG.sync.read(fs.readFileSync(path.join(here,file)));
const body=load(meta.body),dust=load(meta.particles.texture),eyes=load(meta.gaze.texture);
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const [w,h]=meta.cell;
assert.deepEqual([w,h],[106,114]);assert.equal(meta.schema,'wisp.atlas/1');
assert.deepEqual(meta.alignment.seated,meta.anchor);assert.deepEqual(meta.alignment.prone,meta.anchor);
const cache=new Map();
function cells(img,rect){
 const [x,y,rw,rh]=rect;
 assert(rw===w&&rh===h&&x>=0&&y>=0&&x+w<=img.width&&y+h<=img.height&&x%w===0&&y%h===0);
 const key=[img===body?'b':img===eyes?'e':'f',x,y].join('/');
 if(!cache.has(key)){
  const p=Buffer.alloc(w*h*4);
  for(let i=0;i<h;i++)img.data.copy(p,i*w*4,((y+i)*img.width+x)*4,((y+i)*img.width+x+w)*4);
  cache.set(key,p);
 }
 return cache.get(key);
}
function apply(a,img,rect,[dx,dy]=[0,0]){
 const b=cells(img,rect);
 for(let i=0;i<a.length;i+=4)if(b[i+3]){
  const p=i+4*(dy*w+dx);
  assert(b[i+3]===255||!a[p+3],'missing clear before a translucent replacement');
  a.writeUInt32LE(b.readUInt32LE(i),p);
 }
}
function rebuild(f,fx,dir){
 const buf=Buffer.from(cells(body,f.rect));
 if(fx){
  const {rect,clear}=meta.particles.frames[f.fx];
  for(let i=0;i<clear.length;i+=3){
   const j=4*(clear[i+1]*w+clear[i]);buf.fill(0,j,j+clear[i+2]*4);
  }
  apply(buf,dust,rect);
 }
 if(dir&&f.lid!==2){
  apply(buf,eyes,f.under);
  if(f.lid===1)apply(buf,eyes,f.half,dir.halfOffset);else apply(buf,eyes,dir.rect);
 }
 return hash(buf);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const counts={actions:0,body:0,withFx:0,gaze:0,loops:0};
  for(const [name,clip] of Object.entries(meta.actions)){
   const page=await browser.newPage();
   await page.goto(pathToFileURL(path.resolve('dist/Wisp-Developer.html')).href+'?qa');
   await page.waitForFunction(()=>!!window.WispQA);
   const test=await page.evaluate(async({name,clip})=>{
    Wisp.pause(true);
    const q=WispQA,g=document.querySelector('#cat').getContext('2d');
    async function sha(t,fx){
     q.options.particles=fx;q.render(t);
     const a=new Uint32Array(g.getImageData(0,0,424,456).data.buffer),v=new Uint32Array(106*114);
     for(let y=0;y<114;y++)for(let x=0;x<106;x++)v[y*106+x]=a[(4*y+1)*424+4*x+1];
     return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',v)),b=>b.toString(16).padStart(2,'0')).join('');
    }
    if(name!=='idle')q.change(name,0);
    if(name==='review')q.change('idle',clip.wakeMs[0]);
    const samples=[];let t=0;
    for(const f of clip.frames){
     // Sample the very end of each hold, not its export instant.
     const time=t+f.ms-.001,p=q.pose(time);
     samples.push([p.beat||p.cel||p.n+p.k,await sha(time,false),await sha(time,true)]);
     t+=f.ms;
    }
    const looks=[];
    if(name==='idle')for(let d=0;d<16;d++){
     const t=19200*(d+1);q.look(d,t-190);
     const track=[];
     for(let i=0;i<240;i++)track.push(await sha(t+i*40,!!(i%2)));
     looks.push(track);
    }
    return {samples,looks,t};
   },{name,clip});
   assert.equal(test.t,clip.durationMs);
   for(const [i,frame] of clip.frames.entries()){
    assert(Number.isInteger(frame.ms)&&frame.ms>0);
    const [pose,off,on]=test.samples[i];
    assert.equal(frame.pose,pose,name+' '+i);
    assert.equal(rebuild(frame,false),off,name+' body '+i);counts.body++;
    assert.equal(rebuild(frame,true),on,name+' fx '+i);counts.withFx++;
   }
   for(const [d,track] of test.looks.entries())for(const [i,sig] of track.entries()){
    assert.equal(rebuild(clip.frames[i],!!(i%2),meta.gaze.directions[d]),sig,'eyes '+d+' '+i);
    counts.gaze++;
   }
   if(clip.loopMs)counts.loops++;
   counts.actions++;
   await page.close();
  }
  assert.equal(counts.gaze,3840);assert.equal(counts.actions,9);
  console.log(JSON.stringify(counts));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
