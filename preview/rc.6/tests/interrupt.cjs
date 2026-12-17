// Exercise real Canvas frames both sides of repeated button presses.
// With the RC2 HTML as optional argument this test must report a failure.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(process.argv[2]||'dist/Wisp-Developer.html')).href+'?qa');
  await p.waitForFunction(()=>!!window.WispQA);
  const report=await p.evaluate(()=>{
   Wisp.pause(true);
   const q=WispQA,c=document.createElement('canvas');c.width=106;c.height=114;
   const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;
   const out={cuts:0,retargets:0,samples:0,features:0,latestMs:0,failures:0,first:[],traces:[]};
   function test(ok,...where){if(!ok){out.failures++;if(out.first.length<10)out.first.push(where);}}
   const diff=(a,b,mask=false,x1=0,y1=0,x2=105,y2=113)=>{
    let sum=0;
    for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
     const i=y*106+x;
     if(mask?(a[i]^b[i])>>>31:a[i]!==b[i])sum++;
    }
    return sum;
   };
   const shot=(t,fx=false)=>{
    q.options.particles=fx;
    q.render(t);out.samples++;
    g.clearRect(0,0,106,114);g.drawImage(Wisp.canvas,0,0,106,114);
    return new Uint32Array(g.getImageData(0,0,106,114).data.buffer);
   };
   const label=t=>{const p=q.pose(t);return p.beat||p.cel||p.n+p.k;};
   const requests=[
    ['greeting',500,'movingRight',['softNote','tailCurl','letGo']],
    ['working',625,'idle',['ease','unhook','swing','fold','toe']],
    ['working',769,'idle',['swing','fold','toe']],
    ['movingLeft',540,'movingRight',['movingLeftEars','movingLeftBalance']],
    ['movingRight',540,'movingLeft',['movingRightEars','movingRightBalance']],
    ['movingLeft',390,'movingRight',['movingLeftToe2','movingLeftEars','movingLeftBalance']],
    ['movingRight',777,'movingLeft',['movingRightToe5','movingRightEars','movingRightBalance']]
   ];
   let t=0;
   const begin=(a,offset,phase)=>{
    t+=19200;
    const origin=t+phase;
    q.change('idle',origin-3800);q.change(a,origin);
    return origin+offset;
   };
   const change=(n,s)=>{
    const a=shot(s),fx=shot(s,true);
    q.change(n,s);out.cuts++;
    const d=diff(a,shot(s)),edge=diff(a,shot(s),true);
    test(!d&&!diff(fx,shot(s,true)),'cut',s,n,d,edge);
    return [d,edge];
   };
   for(const [src,offset,dest,expected] of requests){
    for(const phase of [0,440,1450,1680,1780,6490,6850,9310]){
     const s=begin(src,offset,phase);
     let prev=shot(s);
     const press=change(dest,s),pieces=[];
     for(let i=1;i<=258;i++){
      const cur=q.pose(s+i),id=label(s+i);
      if(id===label(s+i-1))continue;
      const v=shot(s+i),withFx=shot(s+i,true);
      for(let y=22;y<46;y++)for(let x=38;x<70;x++){
       const j=y*106+x,w=v[j],r=w&255,green=w>>>8&255,b=w>>>16&255;
       const eye=Math.min(r,green,b)>=193;
       const lip=src==='greeting'&&x>=52&&x<=59&&y>=35&&y<=44&&r>80&&r-green>20&&r-b>7;
       if(eye||lip){out.features++;test(w===withFx[j],'particle on face',src,offset,id,x,y);}
      }
      if(cur.n===dest)break;
      test(q.sourceCel(cur).canvas.width===424,'source lookup',id);
      const edge=diff(prev,v,true);
      // The authored raised tail curls back under the hip to column 46.
      // Include that arc in the tail test, not in either planted forepaw.
      const rightmost=src==='greeting'?46:38;
      const tail=diff(prev,v,false,24,66,rightmost,91);
      const feet=diff(prev,v,false,rightmost+1,72,73,93);
      const eyeTop=diff(prev,v,false,31,10,74,25);
      pieces.push({id,at:i,edge,tail,feet,eyeTop});
      if(!phase&&expected[0]==='softNote'){
       test(!feet,'meow support',id,feet);
       if(id==='softNote')test(!tail&&!eyeTop&&diff(prev,v)>0&&diff(prev,v)===diff(prev,v,false,50,34,60,45),'mouth isolation');
       if(id==='tailCurl')test(tail>0&&!eyeTop,'tail follows mouth');
      }
      if(src==='working')test(!diff(prev,v,false,56,50,76,94),'support changed',id);
      if(src.startsWith('moving')&&offset===540&&!phase)test(!feet&&edge<55,'planted wrist',id,edge);
      prev=v;
     }
     test(pieces.map(x=>x.id).join()===expected.join(),'order',src,offset,phase,pieces.map(x=>x.id));
     if(!phase)out.traces.push({src,offset,dest,press,pieces});
    }
   }
   const byAction={greeting:[150,304,473,548,582,663,777],
    working:[154,227,266,345,395,444,526,631,717,772,819,915,959,1040],
    movingLeft:[216,260,386,540,635,752,843,1000],
    movingRight:[212,246,399,540,627,744,837,1099],waiting:[166,326,490,713,800,1036],sad:[200,561,1050]};
   for(const [src,offsets] of Object.entries(byAction))for(const lag of offsets){
    for(const delay of [9,46,91,137,174]){
     const s=begin(src,lag,(out.retargets*997)%9600);
     const dest=src==='movingRight'?'movingLeft':'movingRight';
     change('greeting',s);
     // If the first choice has already reached its pickup the new click
     // can interrupt that hold, but may never recall an earlier gesture.
     const m=s+delay;
     change('working',m);change(dest,m+6);out.retargets++;
     let reached=false;
     for(let i=0;i<530;i++){
      const qn=q.pose(m+6+i);
      if(qn.n===dest&&!qn.cel){reached=true;out.latestMs=Math.max(out.latestMs,i);break;}
      if(!qn.cel&&qn.n!==src)test(qn.n!=='working','revived',src,lag,delay,qn.n);
     }
     test(reached&&q.pose(s+2800).n==='idle','destination',src,lag,delay);
    }
   }
   return out;
  });
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  const {traces,...brief}=report;console.log(JSON.stringify({...brief,errors}));
  if(report.failures||errors.length)process.exitCode=1;
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
