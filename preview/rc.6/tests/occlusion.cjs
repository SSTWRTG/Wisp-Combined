// Pass an older offline entry as argv[2] for the negative control.
// The expected contact, air and hip cells are independent of the masks.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const tab=await b.newPage();
  await tab.goto(pathToFileURL(path.resolve(process.argv[2]||'dist/Wisp-Developer.html')).href+'?qa');
  await tab.waitForFunction(()=>!!window.WispQA);
  const report=await tab.evaluate(()=>{
   Wisp.pause();const q=WispQA;q.options.particles=false;
   const result={};
   for(const id of ['steps','tail','support'])result[id]={checks:0,failed:0,first:[]};
   const test=(id,ok,...detail)=>{
    const r=result[id];r.checks++;
    if(!ok){r.failed++;if(r.first.length<8)r.first.push(detail);}
   };
   const c=document.createElement('canvas');c.width=106;c.height=114;
   const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;
   const read=canvas=>{g.clearRect(0,0,106,114);g.drawImage(canvas,0,0,106,114);
    return new Uint32Array(g.getImageData(0,0,106,114).data.buffer);};
   const ix=(x,y)=>106*y+x;
   const frame=t=>{
    const p=q.pose(t);q.render(t);
    const s=p.s1??p.k;
    return [read(Wisp.canvas),read(q.sourceCel({n:'idle',dy:0,k:s}).canvas)];
   };
   let base=0;
   const start=(n,phase)=>{base+=19200;const t=base+phase;q.change('idle',t-3000);q.change(n,t);return t;};
   const solid=(v,x,y)=>(v[ix(x,y)]>>>24)===255;
   const flank=(id,v,when)=>{
    let gaps=0;
    for(let y=82;y<90;y++)for(let x=47;x<=63;x++)if(!solid(v,x,y))gaps++;
    test(id,!gaps,'exposed belly',when,gaps);
   };
   // Source wrist, support and open floor are independent checks. Under
   // a lifted paw y=82..89 is the cat, the contact line is at y=90.
   const phases=[0,360,760,1620,2070,4720,4890,5100,5200,5280,5460,5540,7250,8000,8300,9310];
   for(const phase of phases){
    for(const side of ['movingLeft','movingRight'])for(const [k,dt] of [[1,235],[2,355],[4,595],[5,715]]){
     const left=side==='movingLeft',near=k<3;
     const air=left?(near?49:59):(near?52:62);
     const t=start(side,phase)+dt;
     const checkFoot=(time,half)=>{
      const [v,s1]=frame(time);
      flank('steps',v,time);
      for(let x=near?48:56;x<=(near?52:59);x++)test('steps',v[ix(x,90)]===0,'floor',side,k,time,x);
      test('steps',solid(v,near?57:50,90),'support',side,k,time);
      if(half)return;
      const raw=read(q.sourceCel(q.pose(time)).canvas);
      for(let y=76;y<=(left?81:83);y++)for(let x=air-2;x<=air+1;x++){
       const j=ix(x,y);
       if(raw[j]>>>24===255)test('steps',v[j]===raw[j],side,k,'toe',x,y);
      }
      // If the source has air beyond the lifted limb, the *live*
      // seated haunch must show through. No mirrored or duplicated foot.
      for(let y=82;y<90;y++)for(let x of (near?[44,45,46]:[61,62,63,64])){
       const j=ix(x,y);
       if(!raw[j])test('steps',v[j]===s1[j],side,k,'haunch',x,y);
      }
     };
     for(const d of [0,56,119])checkFoot(t+d,false);
     if(k===5)for(const d of [120,142,171])checkFoot(t+d,true);
     q.change(left?'movingRight':'movingLeft',t+45);
     test('steps',q.pose(t+82).cel===side+'Toe'+k,'half landing',side,k);
     for(const d of [77,82,128])checkFoot(t+d,true);
    }
    // The other foreleg remains seated. For the lifted side, check the
    // entire newly uncovered patch against the wrist-up exposure, not
    // just its alpha. The last row must still reveal the floor.
    const under=read(q.sourceCel({n:'working',k:4,dy:0}).canvas);
    function foot(time){
     const [v,s1]=frame(time),p=q.pose(time),part=p.beat||p.cel;
     flank('support',v,time);
     if(p.n==='working'&&!part&&p.k===2){
      const coat=read(q.sourceCel({n:'working',k:3,dy:0}).canvas);
      test('support',solid(v,45,89)&&v[ix(45,89)]===coat[ix(45,89)],'belly corner',time);
     }
     for(let y=81;y<=86;y++)test('support',v[ix(54,y)]===s1[ix(54,y)],'support',time,54,y);
     if(!['unweight','pad','toe'].includes(part))return;
     for(let y=part==='unweight'?86:87;y<90;y++)for(let x=47;x<=53;x++){
      const j=ix(x,y);
      if(x===47&&y>(part==='unweight'?86:87))continue;
      test('support',v[j]===under[j],'coat',part,time,x,y);
     }
     for(let x=48;x<=52;x++)test('support',!v[ix(x,90)],'air',time,x);
    }
    const u=start('working',phase);
    for(const d of [130,197,198,220,249,250,306,370,422,490,610,704,754,808,868,933,934,960,997,998,1153])foot(u+d);
    for(const d of [198,207,249,626,630,769,929,934,940,997]){
     const cut=start('working',phase)+d;q.change('idle',cut);
     for(let at=0;at<=252;at+=12)foot(cut+at);
    }
   }
   // All the haunch and every pre-existing root pixel must survive. The
   // small underside join may expose original S1 pixels only in empty air.
   function curl(time){
    const [v,s1]=frame(time),p=q.pose(time);
    const curlBase=p.curlTick===undefined?s1:read(q.sourceCel({n:'idle',k:p.curlTick,dy:0}).canvas);
    let top=99,bad=0;
    for(let y=68;y<=90;y++)for(let x=24;x<=48;x++){
     const i=ix(x,y),free=x>=27&&x<=42&&y>=72&&y<=89&&(x<35||y>=79);
     const seam=x>=43&&x<=44&&y>=87&&y<=89&&!s1[i]&&v[i]===curlBase[i];
     if(!free&&!seam&&v[i]!==s1[i])bad++;
     if(x>=27&&x<=34&&y>=70&&solid(v,x,y))top=Math.min(top,y);
    }
    test('tail',!bad,'hip/root',time,bad);
    // A diagonal pinch can trap a single bright background pixel in the
    // bend, even when the two outermost tip coordinates look right.
    const open=new Set(),todo=[];
    for(let y=70;y<=90;y++)for(let x=25;x<=45;x++)if(!solid(v,x,y)){
     const j=ix(x,y);open.add(j);
     if(x===25||x===45||y===70||y===90)todo.push(j);
    }
    while(todo.length){
     const j=todo.pop();
     if(open.delete(j))todo.push(j-1,j+1,j-106,j+106);
    }
    test('tail',!open.size,'internal void',time,[...open].slice(0,3));
    return {v,top};
   }
   function adjacent(a,b,time){
    // Each exposed cell has a neighbour on the previous silhouette and
    // vice versa. A superimposed second tail fails the clearance check.
    for(const [u,w] of [[a,b],[b,a]]){
     let skip=0;
     for(let y=72;y<=89;y++)for(let x=27;x<=42;x++)if(solid(u,x,y)&&!solid(w,x,y)){
      let near=false;
      for(let m=-1;m<=1;m++)for(let n=-1;n<=1;n++)near||=solid(w,x+m,y+n);
      if(!near)skip++;
     }
     test('tail',!skip,'skipped cells',time,skip);
    }
   }
   for(let phase=0;phase<9600;phase+=40){
    const t=start('greeting',phase);
    let prev=null,first=null;
    for(const [dt,y] of [[130,77],[207,77],[208,77],[270,77],[335,77],[336,76],[384,75],[410,75],
        [434,74],[493,74],[494,75],[549,75],[550,76],[626,77],[694,77],[766,77],[829,77],[830,77]]){
     const {v,top}=curl(t+dt);
     test('tail',top===y,'height',dt,phase,top);
     if(prev)adjacent(prev,v,t+dt);
     if(!first)first=v;
     if(dt===434){
      let add=0,leave=0;
      for(let y=72;y<=89;y++)for(let x=27;x<=42;x++){
       if(solid(first,x,y)&&!solid(v,x,y))leave++;
       if(!solid(first,x,y)&&solid(v,x,y))add++;
      }
      test('tail',add>=17&&leave>=3,'swing',phase,add,leave);
     }
     prev=v;
    }
   }
   for(const phase of phases)for(const dt of [190,207,208,254,328,382,403,409,436,454,489,500,549,559,629,710,757]){
    const cut=start('greeting',phase)+dt;
    let prev=curl(cut);q.change('idle',cut);
    for(let lag=0;lag<195;lag+=8){
     const next=curl(cut+lag);
     test('tail',next.top>=prev.top&&next.top-prev.top<=1,'cut',dt,lag,prev.top,next.top);
     adjacent(prev.v,next.v,cut+lag);prev=next;
    }
   }
   return result;
  });
  console.log(JSON.stringify(report));
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  if(Object.values(report).some(r=>r.failed))process.exitCode=1;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

