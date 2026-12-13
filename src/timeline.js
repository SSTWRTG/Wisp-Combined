function resting(t){
 const k=newest(looks,t).n;
 return k>=0?{n:'gaze',row:9+(k>>3),col:k%8,dy:0,k}:
  {n:'idle',k:Math.floor(mod(t,9600)/40+1e-6)%240,dy:0};
}
function cell(n,k){
 return {n,row:R[n].row,col:n==='hop'?chain[k][0]:k,dy:n==='hop'?chain[k][1]:0,k};
}
function bridge(from,to,d,age){
 const k=frame(d,age);
 return k<0?null:{...to,mix:{from,to,k,count:d.length},phase:'bridge',step:k};
}
function pose(t){
 const state=newest(states,t),{n,t:start,from}=state;
 let age=t-start;
 const end=resting(t);
 if(!from)return end;
 const entry=state.entry;
 const first=n==='idle'?end:cell(n,0);
 const entering=bridge(from,first,entry,age);
 if(entering)return entering;
 if(n==='idle')return end;
 age-=entry.reduce((a,b)=>a+b,0);
 const d=n==='hop'?chain.map(c=>c[2]):R[n].durationsMs;
 const k=frame(d,age,n==='review');
 if(k>=0)return cell(n,k);
 age-=d.reduce((a,b)=>a+b,0);
 return bridge(cell(n,d.length-1),end,D.bridges.standard,age)||end;
}
function change(n,t=clock){
 if(n!=='idle'&&!R[n])throw Error('Unknown action '+n);
 const from=freezePose(pose(t));
 const entry=n==='review'?D.bridges.sleep:mode==='review'?D.bridges.wake:D.bridges.standard;
 mode=n;states.push({n,t,from,entry});sparse(states,t);
}
function look(n,t=clock){
 if(n===face)return;
 const old=pose(t);
 face=n;looks.push({n,t});sparse(looks,t);
 if(!old.mix&&['idle','gaze'].includes(old.n)&&(old.n==='idle'||n<0)){
  mode='idle';states.push({n:'idle',t,from:freezePose(old),entry:D.bridges.standard});sparse(states,t);
 }
}
