const out=C.getContext('2d');
const S=document.createElement('canvas');S.width=424;S.height=456;const ctx=S.getContext('2d');
const idleImage=new Image(), gridImage=new Image(), R=D.layout.animationRows, T=9.6,G=4,W=424,H=456;
const N={idle:'原版待机',movingLeft:'向左踏步',movingRight:'向右踏步',working:'舔右前爪',hop:'灵动小跳',waiting:'好奇歪头',greeting:'爱心喵叫',sad:'伤心眼',review:'闭眼趴睡',gaze:'视线跟随'};
const A=['上','上偏右','右上','右偏上','右','右偏下','右下','下偏右','下','下偏左','左下','左偏下','左','左偏上','左上','上偏左'];
const mod=(x,m)=>((x%m)+m)%m,grid=x=>Math.floor(x/4)*4,clamps=x=>Math.max(0,Math.min(1,x));
let face=-1,clock=0,last=0,playAt=null,playStep=-1;
const chain=D.hop;
