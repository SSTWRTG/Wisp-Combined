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
   // A curl starts at the toe, not at the outside of the rear loop.
   // These coordinates come from the 106x114 review drawings. Keep this
   // oracle independent of the cutout, atlas, route table and renderer.
   const baseCoat=k=>read(q.sourceCel({n:'idle',k,dy:0}).canvas);
   const coat=baseCoat(0),ref='0001121324253637';
   const tracks=['','0001121324354647','0001122334354657','0011122333444556',
    '1011212233435455','1011213242435464','1011213142525364',
    '1011213242535464','1011213243535465','0011223334445556',
    '0001122334454657','0001121324354647'];
   function mark(seq,j){return ix(36+Number(seq[2*j]),76+Number(seq[2*j+1]));}
   function curl(t,k){
    const [a,s]=frame(t),p=q.pose(t),rest=p.tipBase==null?s:baseCoat(p.tipBase);
    let bad=0;
    for(let y=68;y<=90;y++)for(let x=24;x<=49;x++){
     const moving=y===76&&x>=36&&x<=37||y===77&&x>=36&&x<=39||
      y===78&&x>=37&&x<=45||y>=79&&y<=89&&x>=30&&x<=45;
     // A held mouth has its own S1 stamp. Only the tip returns to
     // the later curl before the body reaches the next exposure.
     const i=ix(x,y);
     if(moving ? !k&&a[i]!==rest[i] : a[i]!==s[i])bad++;
    }
    test('tail',!bad,'root, paw or seated coat',t,k,bad);
    if(k){
     const top=84-Math.min(k,12-k);
     test('tail',a[ix(43,top)]===coat[ix(43,84)]&&a[ix(44,top+1)]===coat[ix(44,85)],'front tip',t,k);
     for(let i=0;i<8;i++)test('tail',a[mark(tracks[k],i)]===coat[mark(ref,i)],'inner strand',t,k,i);
     if(k>=4&&k<=8){
      test('tail',!a[ix(40,87)]&&!a[ix(41,87)]&&solid(a,44,85),'uncovered floor',t,k);
      test('tail',a[ix(45,88)]!==coat[ix(45,88)],'old tip',t,k);
     }
    }
    return a;
   }
   function adjacent(a,b,t){
    if(!a)return;
    let skip=0,loss=0;
    for(const [u,v]of [[a,b],[b,a]])for(let y=76;y<=89;y++)for(let x=29;x<=45;x++){
     const i=ix(x,y);
     if(!solid(u,x,y)||u[i]===v[i])continue;
     let near=false,lit=false;
     for(let j=-1;j<=1;j++)for(let h=-1;h<=1;h++){
      near||=solid(v,x+j,y+h);lit||=(v[ix(x+j,y+h)]>>>16&255)>=70;
     }
     if(!near)skip++;
     if((u[i]>>>16&255)>=84&&!lit)loss++;
    }
    test('tail',!skip&&!loss,'edge continuity',t,skip,loss);
   }
   const at=[270,314,348,381,410,440,468,496,523,550,626,694,756];
   for(const phase of [...Array.from({length:240},(_,i)=>40*i),5540]){
    const t=start('greeting',phase);
    // The first open pink mouth is on greeting1. The earlier head
    // pickup must not count as the cue for the terminal tuft.
    const closed=curl(t+222,0),open=curl(t+270,0),held=curl(t+313,0);
    const lip=ix(52,38);
    test('tail',closed[lip]!==open[lip]&&open[lip]===held[lip]&&
      (open[lip]&255)>(open[lip]>>>8&255)+20,'mouth before tip',phase);
    let prev;
    for(const [i,dt] of at.entries()){
     const a=curl(t+dt,i%12);
     adjacent(prev,a,t+dt);prev=a;
    }
    test('tail',q.pose(t+965).n==='greeting'&&q.pose(t+966).n==='idle','duration',phase);
    const b=start('greeting',phase);q.change('working',b+454);
    prev=null;
    for(const [dt,i] of [[454,5],[486,5],[511,5],[512,8],[540,9],[568,10],[598,11],[628,0]]){
     const a=curl(b+dt,i);
     adjacent(prev,a,b+dt);prev=a;
    }
    test('tail',q.pose(b+628).n==='working','next intent',phase);
   }
   // Inspect both sides of the crease, including the first and last tuck.
   const z=start('review',0);
   for(const dt of [660,744,836,948,1098,1248,1398,1548,1698,1978]){
    const v=frame(z+dt)[0];
    for(const [x,y]of [[44,84],[43,85],[42,86]])
     test('tail',v[ix(x,y)]===v[ix(43,87)]&&solid(v,x,y),'sleep crease',dt,x,y);
    if(dt>=948){
     const r=frame(z+dt+1030)[0];
     test('tail',v.every((w,i)=>w===r[i]),'breathing loop',dt);
    }
   }
   return result;
  });
  console.log(JSON.stringify(report));
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  if(Object.values(report).some(r=>r.failed))process.exitCode=1;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});


