// Entry-only cutouts on the 106 × 114 grid. These are placed *before*
// material assignment, in the same pass as the arm and eyelid artwork.
// + o - are S1 rim, light and shadow. A dot is dark fur. Space leaves the
// previous drawing alone, and _ opens the gap below a lifted wrist.
const {paints:{rim,light,shadow,charcoal}}=require('./materials.cjs');
const idx=(x,y)=>4*(106*y+x);
const get=(im,x,y)=>im.readUInt32BE(idx(x,y));
const put=(im,x,y,c)=>im.writeUInt32BE(c,idx(x,y));
function draw(im,x0,y0,rows){
 for(const [j,row] of rows.entries())for(const [i,key] of [...row].entries()){
  if(key===' ')continue;
  const x=x0+i,y=y0+j;
  put(im,x,y,key==='.'?charcoal(4*x,4*y):{'+':rim,'-':shadow,o:light,_:0}[key]);
 }
}
module.exports=function descend(cel){
 const prone=cel('sigh');
 function piece(im,x1,y1,x2,y2,dx,dy,take=()=>true){
  for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
   const ink=get(prone,x,y);
   if((ink&255)&&take(x,y))put(im,x+dx,y+dy,ink);
  }
 }
 // Screen-left digits take the weight while the second foot is still
 // tucked under the shoulder. The heel and then the wrist fold outward.
 draw(cel('press'),46,83,[
  '   o....+', '   o....+', '  +....-+', ' +....o.+',
  ' o..+.o.+', ' o..+.+.+', '  +----+-', '__-----__']);
 draw(cel('brace'),45,82,[
  '   o.....o...+.....', '   o.....o...+.....', '  +......o...+.....',
  ' +..---..o....+....', ' o.......o....-+...', ' o..o..+.+..+..o...',
  ' +..+..+.+..+..o...', ' -+-----++-----+...', '__------__-----____']);
 const elbows=cel('elbows'),shoulders=cel('shoulders'),fold=cel('foldLeft');
 // Trace a joint from the shoulder to the wrist, one x-coordinate
 // per row. The near foreleg receives the weight first, the other
 // tucks underneath the cheek. Leave the upper thighs behind the arms.
 function chest(im,y0,near,far,fork){
  for(let j=0;j<near.length;j++){
   const y=y0+j,a=near[j],b=far[j];
   for(let x=a;x<=b;x++)put(im,x,y,charcoal(4*x,4*y));
   put(im,a,y,j<2?shadow:j>near.length-6?light:rim);
   put(im,b,y,j<3?shadow:j>far.length-4?light:rim);
  }
  draw(im,51,fork,['-.....-','.-...-.','..-.-..']);
  for(let y=fork+3;y<83;y++)put(im,54,y,y<fork+7?shadow:rim);
 }
 chest(elbows,57,
  [43,43,43,43,44,44,45,45,45,46,46,46,46,46,46,46,46,46,47,47,47,47,47,47,47,46],
  [65,65,65,65,64,64,64,63,63,63,62,62,62,61,61,61,61,61,61,61,61,61,61,61,61,61],63);
 chest(shoulders,60,
  [43,43,43,43,43,44,44,44,44,44,44,43,43,43,43,44,44,44,45,45,46,46,46],
  [65,65,65,65,64,64,63,63,63,63,63,63,63,63,63,63,64,64,64,63,63,62,62],67);
 chest(fold,64,
  [43,43,42,42,42,42,42,42,42,42,42,42,43,43,44,44,45,45,46],
  [65,65,65,64,64,64,64,64,64,65,65,65,65,65,65,65,64,64,64],71);
 draw(elbows,44,83,[
  '  +......-+......+...','  +.---...+......+...',' +--...--.+....---+..',
  ' o.......++..--...+..',' o..o..o..+..+..+..+.',' +..+..+..+..+..+..+.',
  ' ---------+--------- ']);
 draw(shoulders,44,83,[
  '  +.----..+......+....', ' +--....--+...----+...', ' o........+..-....-+..',
  ' o........+.-......+..', ' o..o..+..+..o...o..+.', ' +..+..+..+..+...+..+.',
  ' -----..--+---------- ']);
 draw(fold,55,83,[
  ' +...----+...',' +.--....-+..',' +o.......o..',
  ' o.........+.', ' +..o...o..+.', ' +..+...+..+.', ' .---------..']);
 const pads=(im,right=true)=>piece(im,44,83,right?69:55,89,0,0,
  (x,y)=>y>=86||(y===85&&x>=45&&x<=68)||(y===84&&x>=46&&x<=67)||(x>=47&&x<=66));
 pads(fold,false);
 // In the last four drawings the curled tip arrives before the cheek.
 // Its contact patch stays at y=89. Back and rump settle independently.
 const turn=cel('foldRight');
 function support(im,tail,back){
  // Place the grounded curl first. Only the section above it swings
  // up, so the round lower edge never gets sliced by the floor.
  piece(im,25,78,44,89,tail,0,(x,y)=>x<=(y<80?35:y<82?38:44));
  piece(im,25,62,37,78,tail,tail,(x,y)=>x<=(y<69?37:y<76?34:35));
  if(back)piece(im,69,74,79,89,-back,0,(x,y)=>x>=74||y>=82);
  if(im===turn)chest(im,68,
   [44,44,43,43,42,42,42,42,42,42,43,43,44,45,46],
   [65,65,65,65,65,65,66,66,66,66,66,65,65,65,64],75);
  else chest(im,71,
   [45,44,44,43,43,43,43,43,44,44,45,46],
   [64,65,65,66,66,66,66,66,66,65,65,64],78);
  pads(im);
 }
 support(turn,2,0);
 // The shoulder covers the inner end of the tail on this bent pose.
 draw(turn,36,64,['_+..',' +..']);
 // A first, light closure. Follow the brow rather than dropping the eyes
 // along with the entire head when it nears the ground.
 draw(turn,45,50,Array(7).fill('.'.repeat(22)));
 function lids(im,dy,l,r){
  piece(im,45,73,54,77,l,dy);
  piece(im,59,73,68,77,r,dy);
 }
 lids(turn,-21,1,-2);
 // Original sleep cheek contour, kept separate from the folded tail.
 // The outer ear tufts rotate out by one grid cell at a time, over the
 // fixed dark centre of the brow. No whole-image resizing or blending.
 const left=[38,38,38,38,38,38,37,37,36,35,35,36,37,35,36,37,37,39,40,41,42,44,46];
 const right=[74,74,74,74,75,76,76,76,77,78,78,78,78,79,77,76,75,74,73,72,71,69,67];
 function tuck(name,tail,back,dy,l,r,eyeY,eyeL,eyeR){
  const im=cel(name);
  support(im,tail,back);
  for(let y=49;y<=84;y++){
   const a=y<62?37:left[y-62],b=y<62?76:right[y-62];
   for(let x=a;x<=b;x++){
    const u=x+(x<=56?l:r),v=y+dy;
    let c=get(prone,x,y);
    if((y>=73&&y<=77&&x>=45&&x<=68)||y>=83)c=charcoal(4*u,4*v);
    if(c&255)put(im,u,v,c);
   }
  }
  lids(im,eyeY,eyeL,eyeR);
 }
 tuck('chin',1,3,-11,2,-3,-15,1,-2);
 tuck('lower',0,2,-7,1,-2,-10,0,-1);
 tuck('rest',0,1,-3,0,-1,-5,0,0);
};

