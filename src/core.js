// Standalone timing and input math. Load as a classic script or require in Node.
(function(root){
function frame(d,t,loop=false){
 const sum=d.reduce((a,b)=>a+b,0);
 if(loop)t=((t%sum)+sum)%sum;
 for(let i=0;i<d.length;i++){if(t<d[i])return i;t-=d[i];}
 return -1;
}

function sector(x,y,cx,cy,deadZone=18){
 if(Math.hypot(x-cx,y-cy)<deadZone)return -1;
 return (Math.round(Math.atan2(x-cx,cy-y)*8/Math.PI)+16)%16;
}
function rect(col,row,width,height){return [col*width,row*height,width,height];}
const core={frame,sector,rect};
if(typeof module!=='undefined'&&module.exports)module.exports=core;
else root.WispCore=core;
})(globalThis);
