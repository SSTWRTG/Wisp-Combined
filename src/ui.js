function render(t){
 const p=pose(t);art(p);out.clearRect(0,0,W,H);const set=options.particles?particles(t,p):{list:[],count:0};if(p.n==='idle'&&!p.mix&&set.upstream){
  // Use the author's complete Normal drawing whenever all active releases
  // belong to Normal. Mixed-source releases keep their recorded trajectories.
  out.clearRect(0,0,W,H);out.imageSmoothingEnabled=false;
  out.drawImage(normalCycle,p.k%16*106,Math.floor(p.k/16)*114,106,114,0,0,W,H);
 }else out.drawImage(S,0,0);
 if(point&&p.n==='gaze'){let [x,y]=point;out.fillStyle='#56736a';out.fillRect(x-5,y,11,2);out.fillRect(x,y-5,2,11);}
 const short=p.n==='gaze'?'视线：'+A[p.k]:'移动鼠标或手指，小猫会看过去';
 if(badge.textContent!==N[p.n]){badge.textContent=N[p.n];document.querySelectorAll('[data-action]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===p.n)));}
 if(dir.textContent!==short)dir.textContent=short;
 Object.assign(C.dataset,{state:p.n,frame:p.k,phase:p.phase||"clip",step:p.step??-1,tiles:set.count,fragments:set.list.length});return set;
}
function auto(t){
 const spent=t-playAt;if(spent>16500){playAt=null;playStep=-1;point=null;look(-1);change('idle');$('#hint').textContent='全动作演示完毕。';return}
 let k=0;while(k<demo.length-1&&spent>=demo[k+1][1])k++;
 const n=demo[k][0];
 if(k!==playStep){playStep=k;look(-1);point=null;change(n==='gaze'?'idle':n);$('#hint').textContent='演示中：'+N[n];}
 if(n==='gaze'){const g=Math.min(15,Math.floor((spent-demo[k][1])/230));rotateLook(g);}
}
function rotateLook(i){const a=i*Math.PI/8;look(i);point=[Math.round(212+112*Math.sin(a)),Math.round(139-107*Math.cos(a))];}
