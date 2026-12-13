function attachInput(){
 const controller=new AbortController(), opts={signal:controller.signal};
 function follow(e){
  if(!options.follow||paused||pose(clock).n==='review'||playAt!==null||
     (e.pointerType==='touch'&&e.type==='pointermove'&&!e.buttons))return;
  const r=C.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H);
  const x=(e.clientX-r.left-(r.width-W*s)/2)/s,y=(e.clientY-r.top-(r.height-H*s)/2)/s;
  const [cx,cy]=D.stage.neutral;
  const direction=sector(x,y,cx,cy);
  if(direction<0){clear();return;}
  look(direction);
  point=[Math.round(x),Math.round(y)];
 }
 function clear(){if(playAt===null){look(-1);point=null;}}
 C.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')C.setPointerCapture(e.pointerId);follow(e);},opts);
 C.addEventListener('pointermove',follow,opts);
 for(const type of ['pointerleave','pointercancel','pointerup','lostpointercapture'])C.addEventListener(type,clear,opts);
 return ()=>controller.abort();
}
