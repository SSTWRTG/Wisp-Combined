const bell=(a,m,w)=>Math.exp(-Math.pow((a-m)/w,2));
function wf(t){const p=mod(t,T)/T*2*Math.PI;return .60*Math.sin(p-.48)+.22*Math.sin(2*p+.75)+.16*Math.sin(4*p-1.1)}
function of(t){const a=(mod(t,4.8)-1.56)/2.52;return a>0&&a<1?Math.sin(Math.PI*a)**2:0}
function tw(t,a,w){let p=(mod(t-a+T*.5,T)-T*.5)/w;return Math.exp(-p*p)}
const tf=t=>.94*tw(t,5.62,.48)-.22*tw(t,6.22,.24)+.47*tw(t,8.18,.42);
function tile(x,y,c){out.fillStyle='rgb('+c.join(',')+')';out.fillRect(x,y,G,G)}
function particles(t,p){
 let list=[],count=0,upstream=true;const tick=Math.floor(t/40+1e-7)*40, sec=mod(tick,9600)/1000;
 for(const [i,e] of D.events.entries()){
  const raw=mod(sec-e.t,T),age=Number((Math.floor((raw+1e-8)/.16)*.16).toFixed(5)),u=age/e.hold;
  if(u<.24||age>e.hold+e.life)continue;
  const [ax,ay]=anchor(i,p),air=Math.max(0,age-e.hold);
  let px,py,living,yoff=0;
  if(u<1){
    const stage=u<.5?0:u<.74?1:2;yoff=-stage*G;
    px=ax+e.s*(1+stage)*G;py=ay+yoff;living=e.tiles;
  }else{
    const birth=Math.round(tick-raw*1000+e.hold*1000),old=pose(birth-1e-5);
    const original=!!old.eye || !!old.still || (old.n==='idle'&&!old.cel);
    if(!original)upstream=false;
    const [fx,fy]=original?[e.fx,e.fy]:anchor(i,old),rr=air/e.life,r=mod(e.t+age,T);
    const flags=of(e.t+e.hold+.14)*bell(e.ref_y,220,62),v=e.tail?(tf(e.t+e.hold+.08)-tf(e.t+e.hold-.08))/.16:0;
    const q=clamps(air/.47),puff=of(r-.08)*bell(e.ref_y-air*20,214,69)*q*q*(3-2*q);
    let dx=e.s*(9+(e.drift+9*flags)*air+13.5*puff)+10*wf(r-.2)*air+5*e.curve*Math.sin(Math.PI*rr);
    let dy=-6-(e.rise+8*flags)*air-6*air**1.37;
    if(e.tail){dx-=(14+Math.max(0,v)*10)*(1-Math.exp(-3*air));dy-=(4+Math.max(0,v)*12)*(1-Math.exp(-2.4*air));}
    px=grid(fx+dx+1.5);py=grid(fy+dy+1.5);
    const k=Math.min(e.tiles.length,Math.floor(clamps((rr-.22)/.78)*e.tiles.length+1e-6));
    const gone=new Set(e.order.slice(0,k));living=e.tiles.filter((_,j)=>!gone.has(j));
    if(living.length)list.push([i,px,py,living.length]);
  }
  for(const z of e.tiles){
   const x=ax+z.dx,y=ay+z.dy;
   if(x<0||y<0||x>=W-G||y>=H-G)continue;
   if((p.cel||p.n!=='idle')&&bitmap(p).protectedTiles.has(y*W+x))continue;
   if(u<1||air<z.repair)ctx.clearRect(x,y,G,G);
   else if(air<z.repair+.161){
    // The same discrete recovery ink as the signed S1 cycle. Source-atop
    // preserves coverage when the tile touches a partially covered contour.
    const ink=bitmap(p).repair[(y/G)*(W/G)+x/G];
    ctx.save();ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='#'+ink.toString(16).padStart(6,'0');
    ctx.fillRect(x,y,G,G);ctx.restore();
   }
  }
  for(const z of living)tile(px+z.dx,py+z.dy,z.color);
  count+=living.length;
  if(u<1){
   const m=e.tiles.filter(z=>z.dy===0).sort((a,b)=>a.depth-b.depth);
   if(m.length){
    const end=ax-e.s*(m[m.length-1].depth+1)*G;
    for(let x=Math.min(end,px);x<=Math.max(end,px);x+=G){
     const f=Math.abs(x-end)/Math.max(G,Math.abs(px-end)), y=ay+grid(f*yoff+G*.5);tile(x,y,m[0].color);
     if(f<.32&&u<.72)tile(x,y+G,m[0].color);
    }
   }
  }
 }
 return {list,count,upstream};
}
