'use strict';
// Orthographic software mesh renderer. Vertices are in game units (Y up, Z
// towards the viewer). Joint transforms are evaluated before lighting and depth
// testing. No GPU/context requirement in the WebView or the offline export.
const heroHeight=54;
function makeHeroRenderer(heroPaint){
const heroModel=(()=>{
  const bones=[], polys=[], palette=new Map();
  function bone(parent,x,y,z){bones.push({parent,x,y,z});return bones.length-1;}
  function face(b,hex,vertices,smooth=false,paint=null){
    if(!palette.has(hex))palette.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
    polys.push({b,color:palette.get(hex),vertices,smooth,paint});
  }
  // Elliptical cross-sections; offsets in rings allow asymmetric hair tips,
  // the projecting toe box, and a tapered jaw instead of flat painted sprites.
  function solid(b,color,x,y,z,rings,n=14,paint=null){
    if(rings[0][0]>rings[rings.length-1][0])rings=rings.slice().reverse(); // downward-swept fringe: outward normals too
    const rows=rings.map(([h,w,d,ox=0,oz=0])=>Array.from({length:n},(_,i)=>{
      const a=(i+.5)*2*Math.PI/n;return [x+ox+w*Math.sin(a),y+h,z+oz+d*Math.cos(a)];}));
    face(b,color,[...rows[0]].reverse());
    for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;const front=Math.cos((i+1)*2*Math.PI/n)>=0;
      face(b,color,[rows[j-1][i],rows[j-1][k],rows[j][k],rows[j][i]],n>=8,paint&&paint[front?0:1]);
    }face(b,color,rows[rows.length-1]);
  }
  function gem(b,col,x,y,z,w,h,d){solid(b,col,x,y,z,[[-h,w*.55,d*.55],[0,w,d],[h,w*.62,d*.62]]);}
  const body=bone(-1,0,0,0),head=bone(body,0,37.1,0),legs=[],arms=[];
  const navy='#273952',red='#c93f30',blue='#294d7c',gold='#ffc944',skin='#ffb888';
  const jacket=(tex,direction)=>({tex,uv:([x,y])=>[.5+direction*x/12,(30-y)/13]});
  // Tailored jacket: fitted ribbed hem, full chest, recessed waist and a
  // raised hood wrapped down onto the back. The badge supplies the front UVs.
  solid(body,blue,0,16,0,[[0,4.25,2.95],[1.2,4.95,3.3],[3,4.85,3.5],[5.8,4.62,3.32],[8.6,5.46,3.75,0,.22],[11.7,6.1,4.04],[13.6,5.32,3.62],[14.7,3.62,2.62]],24,[jacket(1,1),jacket(2,-1)]);
  solid(body,'#8e3636',0,16,0,[[0,4.42,3.18],[.48,4.95,3.38],[1,4.98,3.4]]);
  solid(body,'#8d2928',0,28,-1.05,[[-3.2,2.1,3.5,0,-.65],[-1.25,4.35,4,0,-.67],[.2,5,3.85,0,-.4],[1.55,4.55,3.22],[2.6,2.9,2.5]],20);
  for(const side of [-1,1])solid(body,red,side*2.65,28,1.0,[[-2.2,.35,.64,-side*1.4,2.75],[.5,1.28,1.73,0,1.89],[2.55,1.55,1.87],[3.25,.82,1.45,-side*.28,-.6]],14);
  face(body,'#885638',[[-4.55,18,-2.5],[-3.65,17.9,-3.55],[3.8,28.7,-3.7],[2.62,29.2,-3.74]]);
  solid(body,'#966039',-4.65,19,-.8,[[-2,1.5,1.58],[-1.45,2.06,1.92],[1.6,2.2,2],[2.25,1.88,1.72]],12);
  solid(body,skin,0,29,0,[[-.4,2.45,2.02],[1.1,2.08,1.87],[3.6,1.84,1.81],[5.4,2.17,2.05]]);
  const portrait={tex:0,uv:([x,y])=>[.5+x/11.2,(3.8-y)/8.65]};
  solid(head,skin,0,0,0,[[-4.85,1.12,1.82,0,1.48],[-4.32,2.36,2.75,0,1.02],[-3.35,3.66,3.75,0,.64],[-2.05,4.82,4.35,0,.39],[-.85,5.52,4.66,0,.20],[.38,5.69,4.83],[1.85,5.78,4.79],[3.2,5.55,4.45],[4.2,4.9,3.96]],28,[portrait,null]);
  // Raised comic splat with a hanging drip; sits on the same cheek as the UV smear.
  const stainStart=polys.length;
  for(const [x,y,z,w,h,d] of [[1.6,-.7,4.6,2.9,1.4,.65],[3.6,-1.75,3.8,1.15,1.8,.65],[-1.65,-1.4,4.45,.85,.68,.55],[2.9,.85,4.2,.8,.58,.5]])
    solid(head,'#714022',x,y,z,[[-h,.38*w,d*.42],[0,w,d],[h,.55*w,d*.64]],7);
  for(const f of polys.slice(stainStart))f.stain=true;
  for(const side of [-1,1]){
    gem(head,'#c18062',side*5.48,-.58,.1,.95,1.36,.93);
    gem(head,'#f0ae80',side*5.56,-.4,.45,.68,.98,.54);
  }
  // Raised bridge and a short rounded nose under the portrait's brows.
  solid(head,'#efa877',0,-1.02,4.56,[[-.15,.45,.29],[.14,.66,.67],[.52,.43,.5],[1.3,.19,.15]],12);
  solid(head,'#512c29',0,0,-.7,[[-3.3,2.71,2.92,0,-1.2],[-.2,5.42,4.37],[2.75,6,5.08],[4.95,5.92,5.05],[6.55,4.71,4.25],[7.48,2.8,2.6],[7.83,1.15,1.08]],24,[{tex:3,uv:([x,y])=>[.5+x/12,(7.8-y)/6]},null]);
  // Each lock has a rounded root, curved amber-lit ridge and a fine swept
  // tip. Layer the fringe across the forehead without covering both eyes.
  function lock(x,y,z,dx,dy,dz,w,d,col){solid(head,col,x,y,z,[[0,w*.7,d*.75],[dy*.18,w,d,dx*.07,dz*.08],[dy*.52,.74*w,.77*d,dx*.40,dz*.35],[dy*.82,.35*w,.36*d,dx*.76,dz*.73],[dy,.035,.04,dx,dz]],12);}
  for(const args of [[-3,5,1.5,-3.9,3.45,-1.7,2.42,1.88,'#7c4934'],[-.2,6.1,-.7,2.65,3.25,-2.25,2.12,1.94,'#81513a'],[3,4.4,-2.4,3.3,2.65,-2.6,2.03,1.85,'#603c31'],[-3.5,3.8,-1.55,-3.56,-1.8,-3.1,2,1.65,'#523029'],[.65,5.55,3.0,-1.8,-4.95,2.0,2.05,1.46,'#75402d'],[-2.2,4.6,3.12,-2.16,-3.5,1.15,1.9,1.34,'#814a31'],[3.13,4.65,2.52,1.22,-3.6,1.56,1.8,1.38,'#75402f']])lock(...args);
  for(const side of [-1,1]){lock(side*4.68,2.72,.85,side*1.17,-5.32,1.43,1.57,2,'#522d29');lock(side*4.4,3.2,-1.7,side*2.87,-2.55,-2.35,1.71,1.64,'#61382c');}
  for(const side of [-1,1]){
    const hip=bone(body,side*2.8,17.6,0),knee=bone(hip,0,-7.2,0),ankle=bone(knee,0,-7,0);legs.push([hip,knee,ankle]);
    solid(hip,navy,0,0,0,[[-7.8,1.92,2.12],[-6.7,2.23,2.43,0,.22],[-5.45,2.05,2.37],[-3.5,2.52,2.82],[-1.6,2.76,2.93],[0,2.5,2.53]]);
    solid(knee,'#304560',0,0,0,[[-7.4,1.72,1.86],[-6.2,1.99,2.08],[-5.45,1.85,2],[-3.2,2.12,2.38,0,-.24],[-1.32,1.96,2.30],[.4,2.17,2.35]]);
    const normalStart=polys.length;
    solid(ankle,'#1a569b',0,0,0,[[-2.74,2.27,3.48,0,1.23],[-2.06,2.46,3.85,0,1.28],[-1.30,2.32,3.5,0,1.16],[-.5,2.08,2.8,0,.58],[.78,1.99,1.94],[1.33,1.85,1.86]]);
    solid(ankle,'#ece2cf',0,-3,1,[[0,2.4,3.5],[.8,2.5,3.5]]);
    for(const [y,z] of [[-.5,3.11],[-.88,3.54],[-1.25,3.95]])face(ankle,'#e0d7bb',[[-1.28,y+.22,z-.04],[1.33,y-.04,z-.04],[1.22,y-.32,z+.12],[-1.17,y-.07,z+.14]]);
    face(ankle,'#edcd71',[[-1.5,-.9,3.2],[1.5,-.9,3.2],[1.5,-1.3,3.85],[-1.5,-1.3,3.85]]);
    for(const f of polys.slice(normalStart))f.shoe='normal';
    const boostStart=polys.length;
    solid(ankle,'#ed2635',0,0,0,[[-2.6,2.65,3.8,0,1.1],[-1.45,2.8,4.55,0,1.48],[-.35,2.66,3.9,0,1.2],[1.25,2.18,2.45]],14);
    solid(ankle,'#fff0ce',0,-3.1,1.55,[[0,2.62,3.95],[.82,2.8,4.4]],14);
    solid(ankle,'#fff7e8',0,1,0,[[0,2.2,2.4],[1.15,2.35,2.5]],12);
    face(ankle,'#fff4df',[[-2.35,-.95,3.75],[-1.9,-.15,2.6],[1.95,-.15,2.6],[2.35,-.95,3.75]]);
    gem(ankle,'#ffc642',side*2.52,-.4,1.5,.53,.98,1.18);
    // Broader toe box, tall cuffs and flared white speed fins.
    for(const k of [0,1])face(ankle,'#fff9d8',[[side*2.2,.3,1],[side*2.65,1.9,-1],[side*2.8,3.6-k,-4-k],[side*2.5,.4,-2]]);
    for(const f of polys.slice(boostStart)){f.shoe='boost';f.vertices=f.vertices.map(([x,y,z])=>[x*1.27,(y+3.1)*1.32-3.1,z*1.38]);}
    face(hip,'#374d66',[[side*1.4,-2,2.3],[side*2.4,-2.2,1.6],[side*2.15,-5.4,1.5],[side*1.4,-5.1,2.2]]);
    const shoulder=bone(body,side*5.5,28,.1),elbow=bone(shoulder,side*.7,-4.8,0),hand=bone(elbow,0,-4.3,0);arms.push([shoulder,elbow,hand]);
    solid(shoulder,red,0,0,0,[[-5.3,1.83,2.0],[-4.6,2.15,2.23],[-3.8,1.94,2.18],[-2,2.46,2.52],[-.4,2.7,2.72],[1.1,2.25,2.13],[1.6,1.35,1.42]]);
    solid(elbow,red,0,0,0,[[-3.76,1.55,1.67],[-3.32,1.85,2.0],[-2.73,1.64,1.77],[-1.45,1.96,2.1],[-.64,2.17,2.23],[.62,1.86,1.97]]);
    solid(elbow,'#802f2c',0,-3.52,0,[[-.38,1.65,1.69],[.15,1.81,1.83],[.63,1.82,1.9]]);
    gem(hand,'#243446',0,0,0,1.85,1.65,1.7);gem(hand,'#de956e',-.65,-.3,-1.26,.95,.66,.48);gem(hand,gold,0,1.1,0,1.7,.55,1.7);
  }
  // Arcade heavy-launcher silhouette: squared receiver, offset wire drum,
  // flared shoulder stock and a long jacketed muzzle. Cosmetic parts only.
  const grip=bone(arms[0][2],0,0,0);
  const block=(color,x,y,z,w,h,d)=>solid(grip,color,x,y,z,[[0,w,d],[h,w,d]],4);
  solid(grip,'#273445',0,0,0,[[-8,2.6,2.1,2.1,-.1],[-6,2.2,1.9,1.6,0],[-3.2,1.3,1.35,.2,0]],6);
  block('#222e3e',0,-4.3,0,3.25,8.0,2.95);
  block('#506776',-.25,2.8,0,3.0,1.2,2.65);
  block('#2f7d9d',0,-4,2.0,2.1,4.5,1.25);
  // A side-mounted round spool is visible from both the carry and rear poses.
  gem(grip,'#26313d',-2.45,-2.4,-.55,2.45,2.95,2.55);
  gem(grip,'#7891a0',-3.45,-2.4,-.7,1.58,2.26,1.95);
  gem(grip,'#eab55d',-4.7,-2.4,-.7,.55,1.05,.8);
  solid(grip,'#607785',0,3.6,0,[[0,1.65,1.65],[5,1.65,1.65]],10);
  for(const y of [4.0,5.6,7.2])solid(grip,'#26313f',0,y,0,[[0,2.05,2.05],[.63,2.05,2.05]],8);
  solid(grip,'#adbfc6',0,8.6,0,[[0,.95,.95],[2.2,.95,.95]]);
  solid(grip,'#384b59',0,10.4,0,[[0,1.6,1.6],[1.45,1.6,1.6]],8);
  solid(grip,gold,0,11.7,0,[[0,1.55,1.55],[.55,1.55,1.55]],8);
  // Cosmetic blued-steel muzzle sleeve, with turned silver highlight bands.
  solid(grip,'#435667',0,12,0,[[0,1.3,1.3],[.6,1.9,1.9],[4.35,1.9,1.9],[4.75,1.55,1.55]],16);
  for(const y of [12.8,14.1,15.4])solid(grip,'#223547',0,y,0,[[0,1.94,1.94],[.34,1.94,1.94]],16);
  solid(grip,'#19242e',0,16.76,0,[[0,1.03,1.03],[.07,1.03,1.03]],12);
  block('#233749',1.7,-5.7,0,1.1,2.7,1.55);
  solid(grip,'#243646',-.55,.1,-1.7,[[-1.1,1.7,.88],[.95,1.7,.88]]);
  for(const y of [-.55,.35])gem(grip,'#d69a77',-.75,y,-2.3,.9,.28,.22);
  // Camera-facing fingerless glove: a broad palm, two separate raised
  // fingers, two curled knuckles and the thumb crossing their lower joints.
  const fingerStart=polys.length,hand=arms[1][2];
  solid(hand,'#663c32',0,0,1.55,[[-1.15,1.2,.56],[-.3,1.94,.8],[1.5,2.1,.84],[2.05,1.65,.64]],10);
  for(const [x,spread,h] of [[-.96,-1.25,4.1],[.22,1.12,4.65]])
    solid(hand,skin,x,1.4,1.65,[[0,.58,.57],[1.1,.55,.56,spread*.31],[1.53,.53,.55,spread*.43],[h-.68,.44,.48,spread*.94],[h-.27,.40,.40,spread],[h,.19,.24,spread]],10);
  for(const [x,s] of [[-.96,-1],[.22,1]])solid(hand,'#54352c',x,1.49,1.65,[[0,.62,.62],[.7,.62,.61,s*.17],[1.03,.57,.58,s*.28]],12);
  for(const [x,y] of [[.87,1.77],[1.97,1.35]]){
    solid(hand,'#d88d68',x,y,2.21,[[-.95,.48,.48],[.42,.54,.64],[.86,.38,.49]],8);
    gem(hand,'#ffcb9e',x,y+.25,2.81,.40,.55,.32);
  }
  solid(hand,skin,-1.34,-.52,2.2,[[0,.62,.52],[.57,.67,.68,.47,.3],[1.15,.57,.6,1.37,.43],[1.43,.28,.38,1.66,.44]],10);
  for(const f of polys.slice(fingerStart))f.peace=true;
  const petStart=polys.length;
  // Palm down, relaxed fingertips emerging from the dark glove.
  for(const [z,length] of [[-1.1,1.55],[-.35,2.05],[.45,1.96],[1.2,1.62]])
    solid(hand,skin,1.05,-.35,z,[[-1.25,.31,.25,length],[-.81,.58,.36,length-.35],[0,.79,.44,.42]],8);
  gem(hand,skin,.1,-.7,1.45,.66,.75,.45);
  for(const f of polys.slice(petStart))f.pet=true;
  return {bones,polys,legs,arms,head,grip};
})();

// Reuse the raster when the model is stationary. The source mesh, not an
// atlas, supplies every intermediate yaw and joint pose.
// Index shared vertices once. A tiny depth buffer handles overlapping hands,
// hair and cloth without sorting paths or allocating thousands of canvas calls.
const meshPoints=[], pointIds=new Map(),texUV=[];
const facets=heroModel.polys.map(f=>({shoe:f.shoe,stain:f.stain,peace:f.peace,pet:f.pet,color:f.color,smooth:f.smooth,tex:f.paint&&heroPaint[f.paint.tex],ids:f.vertices.map(p=>{
  const key=[f.b,f.paint?f.paint.tex:-1,...p].join('/');if(!pointIds.has(key)){pointIds.set(key,meshPoints.length);meshPoints.push([f.b,...p]);texUV.push(...(f.paint?f.paint.uv(p).map(n=>Math.min(255,Math.max(0,n*255))):[0,0]));}return pointIds.get(key);
})}));
// Average the adjacent side normals once in bind space. Keep hard caps,
// fabric decals and the swept hair tips sharp; shade rounded parts per vertex.
const normals=new Float32Array(meshPoints.length*3), diffuse=new Float32Array(meshPoints.length);
for(const {smooth,ids} of facets){if(!smooth)continue;
  const a=meshPoints[ids[0]],b=meshPoints[ids[1]],c=meshPoints[ids[2]];
  const ux=b[1]-a[1],uy=b[2]-a[2],uz=b[3]-a[3],vx=c[1]-a[1],vy=c[2]-a[2],vz=c[3]-a[3];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz)||1;
  for(const i of ids){normals[i*3]+=nx/len;normals[i*3+1]+=ny/len;normals[i*3+2]+=nz/len;}
}
for(let i=0;i<normals.length;i+=3){const l=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;for(let k=0;k<3;k++)normals[i+k]/=l;}
// Pose-only vertices are appended to the mesh. Skip them on play frames.
const peaceStart=Math.min(...facets.find(f=>f.peace).ids),petStart=Math.min(...facets.find(f=>f.pet).ids);
const legsSet=new Set(heroModel.legs.flat());
const projected=new Float32Array(meshPoints.length*3);
let depthBuffer,rgba,resolved,mask,scale=0,bw,bh;
function setHeroResolution(s){
  // Three samples per axis per displayed pixel at 1080p, not an enlarged
  // fixed raster. Only the hero's projected rectangle needs supersampling.
  if(s===scale)return;scale=s;bw=38*s;bh=53*s;
  resolved=new Uint8ClampedArray(bw*bh*4/9);mask=new Uint8ClampedArray(resolved.length);
  rgba=new Uint8ClampedArray(bw*bh*4);depthBuffer=new Float32Array(bw*bh);
}
function rasterTri(i,j,k,r,g,b,si,sj,sk,light,tex){
  const tu=texUV[i*2],tv=texUV[i*2+1],du=texUV[j*2]-tu,dv=texUV[j*2+1]-tv,eu=texUV[k*2]-tu,ev=texUV[k*2+1]-tv;
  i*=3;j*=3;k*=3;const v=projected;
  const x=v[i],y=v[i+1],ax=v[j]-x,ay=v[j+1]-y,bx=v[k]-x,by=v[k+1]-y;
  const det=ax*by-ay*bx;if(Math.abs(det)<.01)return;
  const xmin=Math.max(0,Math.floor(Math.min(x,v[j],v[k]))),xmax=Math.min(bw-1,Math.ceil(Math.max(x,v[j],v[k])));
  const ymin=Math.max(0,Math.floor(Math.min(y,v[j+1],v[k+1]))),ymax=Math.min(bh-1,Math.ceil(Math.max(y,v[j+1],v[k+1])));
  const iu=by/det,iv=-ay/det,dz1=v[j+2]-v[i+2],dz2=v[k+2]-v[i+2];
  const ds1=sj-si,ds2=sk-si, stepZ=iu*dz1+iv*dz2,stepS=iu*ds1+iv*ds2;
  const stepU=iu*du+iv*eu,stepV=iu*dv+iv*ev,lr=light[0]*.035,lg=light[1]*.035,lb=light[2]*.035;
  for(let sy=ymin;sy<=ymax;sy++){
    let u=((xmin+.5-x)*by-(sy+.5-y)*bx)/det,w=(ax*(sy+.5-y)-ay*(xmin+.5-x))/det;
    // Skip the empty ends of the bounding box. Each triangle covers one
    // contiguous span per row, with depth, paint and light linear along it.
    let sx=xmin;for(;sx<=xmax && (u<0||w<0||u+w>1);sx++,u+=iu,w+=iv){}
    let z=v[i+2]+u*dz1+w*dz2,sh=si+u*ds1+w*ds2,tx=tu+u*du+w*eu,ty=tv+u*dv+w*ev;
    for(let n=sy*bw+sx;sx<=xmax&&u>=0&&w>=0&&u+w<=1;sx++,n++,u+=iu,w+=iv,z+=stepZ,sh+=stepS,tx+=stepU,ty+=stepV){
      if(z<depthBuffer[n])continue;depthBuffer[n]=z;
      if(tex){const px=3*((((ty+.5)|0)<<8)+((tx+.5)|0));r=tex[px];g=tex[px+1];b=tex[px+2];}
      const o=n*4;rgba[o]=r*sh+lr;rgba[o+1]=g*sh+lg;rgba[o+2]=b*sh+lb;rgba[o+3]=255;
    }
  }
}
// UV-space splatter: the smudge follows both cheeks through every turn.
const dirtyFace=heroPaint[0].slice();
for(let j=0;j<256;j++)for(let i=0;i<256;i++){
 const x=i/2,y=j/2;
 const ell=(a,b,w,h)=>1-((x-a)/w)**2-((y-b)/h)**2;
 const blob=Math.max(ell(78,62,38,15),ell(93,70,15,21),ell(99,83,5,21),ell(63,73,8,13),ell(45,50,9,6),ell(32,70,6,5),ell(82,36,8,6),ell(52,87,4,4));
 const edge=blob+.12*Math.sin(x*.30+y*.11)+.08*Math.cos(y*.43-x*.22);if(edge<=0)continue;
 const ink=Math.min(1,edge*7)*.96,shine=13*Math.max(0,1-Math.abs(edge-.22)*7)+4*Math.sin(x*.31+y*.43);
 const px=3*(256*j+i);for(let k=0;k<3;k++)dirtyFace[px+k]=dirtyFace[px+k]*(1-ink)+([103,60,33][k]+shine)*ink;
}
return function renderHero(facing,t,p,moving,kick,s,energized,victory,flinch,boots,light,action=0,jammed=false,landing=0,sunX=-.46){
  setHeroResolution(s);
  const m=heroModel, ang=m.bones.map(()=>0),wave=Math.sin(p*Math.PI/4), mount=Math.min(1,p/4),brace=Math.sin(Math.PI*mount),yaw=action===4?.62:action===3?Math.PI-1.75*mount:action===1?Math.PI:action===2?.33:jammed?.36:(.66+(2.40-.66)*t+(moving?.07*wave:0))*(1-Math.abs(victory));
  const groundPose=!action&&!victory&&!flinch,run=groundPose&&moving;
  const rootY=groundPose?(run?-1.85+.75*Math.cos(p*Math.PI/2):0)-2.35*landing-.45*kick:(moving?.8*wave*wave:0);
  const carry=run?Math.sin(p*Math.PI/4-.5):0;
  for(let i=0;i<2;i++){
    const s=moving?(i?-wave:wave):0,[hip,knee,ankle]=m.legs[i],[shoulder,elbow]=m.arms[i];
    ang[hip]=-.69*s;ang[knee]=.16+.74*Math.max(0,s);ang[ankle]=-.45*(ang[knee]+ang[hip]);
    if(groundPose&&(moving||landing||kick)){
      // Plant -> roll off the toe -> recover -> reach for the next contact.
      // Solve both leg segments to the boot, so loading the hips bends the
      // knees instead of pushing the soles through the platform.
      const phase=(p/8+i*.5)%1,swing=Math.max(0,(phase-.58)/.42),arc=Math.sin(Math.PI*swing);
      const stride=moving?(phase<.58?1-2*phase/.58:-Math.cos(Math.PI*swing)):0;
      const reach=5.8*stride,lift=moving?4.8*arc*arc:0,down=17.6+rootY-3.3-lift;
      const length=Math.min(14.19,Math.hypot(down,reach));
      ang[hip]=-Math.atan2(reach,down)-Math.acos((7.2**2+length**2-7**2)/(14.4*length));
      ang[knee]=Math.PI-Math.acos((7.2**2+7**2-length**2)/(2*7.2*7));
      ang[ankle]=-(ang[hip]+ang[knee])+(moving?.38*arc-.13*stride:0);
    }
    if(action===1){ang[hip]=-.55+.58*s;ang[knee]=.73-.45*s;ang[ankle]=-.23;}
    if(action===2){ang[hip]=(i?-.57:.28)+.24*s;ang[knee]=(i?.86:.43)-.22*s;ang[ankle]=.22-.27*s;}
    if(action===3){const lead=i?brace:Math.max(0,Math.sin(Math.PI*(mount-.28)/.72));
      ang[hip]=-.48*(1-mount)-1.12*lead;ang[knee]=.68*(1-mount)+1.28*lead;ang[ankle]=-.32*lead;}
    ang[shoulder]=.52*s*(1-t)-(i===0?2.16:.25)*t;ang[elbow]=-.42-(i===0?.64:.2)*t;
  }
  ang[m.head]=-.06*carry-.09*kick-.12*landing-.25*flinch+.065*victory+(action===4?.16*t:0);
  ang[m.legs[0][1]]+=.65*flinch;ang[m.legs[1][0]]-=.45*flinch;
  ang[m.grip]=-ang[m.arms[0][0]]-ang[m.arms[0][1]];
  const joints=[];
  for(const b of m.bones){const j=joints[b.parent],i=joints.length;
    const a=(j?j.a:0)+ang[i];joints.push({a,c:Math.cos(a),s:Math.sin(a),x:(j?j.x:action===1?.9*wave:0)+b.x,
      y:j?j.y+b.y*j.c-b.z*j.s:rootY,z:j?j.z+b.y*j.s+b.z*j.c:0});}
  // Aim targets in model space. Blend from the normal swing to a two-handed
  // brace. Orient and stretch each sleeve between its actual joint endpoints.
  for(let i=0;i<2;i++){
    const [sh,el,wr]=m.arms[i].map(n=>joints[n]);
    // Both wrists share the carry frame, including bob and recoil. The off
    // hand sits on the shroud rather than swinging free between shots.
    const angle=.98*(1-t)+.10*t+.085*carry-.15*kick, sn=Math.sin(angle),cs=Math.cos(angle);
    const bob=groundPose?rootY+(run?.44*Math.sin(p*Math.PI/2-.7):0):moving?.68*wave*wave:0, grip=[-5.8-1.6*t+.55*carry,24.5+4*t+bob-1.65*kick+Math.min(0,victory)*4,4.4+1.15*carry-.75*kick];
    const wrist=i?[grip[0]+1.65,grip[1]+4.4*cs,grip[2]+4.4*sn]:grip;
    const elbow=i?[3.9,22.8+bob,4.1]:[-8.9,23.3+bob,1.7];
    [wr.x,wr.y,wr.z]=wrist;[el.x,el.y,el.z]=elbow;
    const pose=(node,target,f)=>{node.x+=(target[0]-node.x)*f;node.y+=(target[1]-node.y)*f;node.z+=(target[2]-node.z)*f;};
    if(action&&action!==4){
      const side=i?1:-1,reach=i?-wave:wave;
      if(action===1){ // Opposite hand and knee meet the next rung.
        pose(el,[side*9.0,28.5+2.6*reach,2.1],1);
        pose(wr,[side*7.0,31.0+5.3*reach,4.6],1);
      }else if(action===3){ // Hold the lip, press down, then bring the trailing boot over.
        pose(el,[side*(8+brace),30-6*mount+1.5*brace,2+3*brace],1);
        pose(wr,[side*6.8,33-11*mount+(i?1:-1)*brace,5.2+3*brace],1);
      }else{ // Throw both arms out, then windmill from the shoulders.
        const a=p*Math.PI/4+(i?1.5:0);
        pose(el,[side*(8+2*Math.cos(a)),28+3.9*Math.sin(a),1.2],1);
        pose(wr,[side*(11+2.8*Math.cos(a)),30+6.4*Math.sin(a+.4),2*Math.cos(a)],1);
      }
      wr.c=1;wr.s=0;
    }
    if(action===4){ // Shift weight toward Kika, then stroke from crown to ear.
      const stroke=(1-wave)*.5;
      if(i){pose(el,[8.8+t,22.3+1.3*t,2],1);pose(wr,[9+t*(7.8+2.0*stroke),24+t*(2.1-.62*stroke),2.8],1);}
      else{pose(el,[-6,24,.4],1);pose(wr,[-5.4,19,2],1);}
      wr.c=1;wr.s=0;
    }
    if(i&&victory>0&&action!==4){const lift=Math.max(0,(victory-.2)/.8);
      pose(el,[11,26,2],lift);pose(wr,[10.7,34,6],lift);
      wr.c+=(1-wr.c)*lift;wr.s*=1-lift;
    }
    for(const [node,end,length] of [[sh,el,4.8],[el,wr,4.3]]){
      node.lean=(node.x-end.x)/length;node.c=(node.y-end.y)/length;node.s=(node.z-end.z)/length;
    }
  }
  const front=joints[m.arms[0][2]],gun=joints[m.grip];gun.x=front.x+.6;gun.y=front.y-.15;gun.z=front.z+.9;const pitch=.98*(1-t)+.10*t+.085*carry-.15*kick;gun.c=Math.cos(pitch);gun.s=Math.sin(pitch);
  if(action){ // Sling the same launcher across the jacket's leather strap.
    gun.x=-1.4;gun.y=22.2;gun.z=-5.15;gun.c=.93;gun.s=-.07;gun.lean=.39;
  }
  // Hips drive the planted step, shoulders counter-rotate; the crown follows
  // with a smaller, delayed turn. Blend through the pelvis/neck in bind space.
  const gaitTwist=run?.105*Math.sin(p*Math.PI/4-.22):0;
  const hipYaw=yaw-gaitTwist*.65,coatYaw=yaw+gaitTwist,headYaw=yaw+gaitTwist*.38;
  const rot=[[Math.cos(hipYaw),Math.sin(hipYaw)],[Math.cos(coatYaw),Math.sin(coatYaw)],[Math.cos(headYaw),Math.sin(headYaw)]];

  const halfNorm=1/Math.hypot(sunX,.74,1.51);
  let minX=bw,maxX=0;
  const salute=victory>=.6&&action!==4,pointCount=action===4?meshPoints.length:salute?petStart:peaceStart;
  const reach=salute?1+.40*Math.min(1,(victory-.6)/.4):1;
  for(let i=0;i<pointCount;i++){
    if(action===4&&i===peaceStart)i=petStart;
    const [bi,uu,vv,ww]=meshPoints[i],size=bi===m.head?.96:bi===m.arms[1][2]?reach:1,u=uu*size,v=vv*size,w=ww*size,j=joints[bi],x=j.x+u+(j.lean||0)*v,y=j.y+v*j.c-w*j.s,z=j.z+v*j.s+w*j.c;
    const [cy,sy]=rot[bi===m.head?2:legsSet.has(bi)||bi===0&&vv<20?0:1];
    const zz=-x*sy+z*cy;projected[3*i]=bw/2+scale*facing*(x*cy+z*sy);projected[3*i+1]=51*scale-scale*(y-zz*.07);projected[3*i+2]=zz+y*.07;
    minX=Math.min(minX,projected[3*i]);maxX=Math.max(maxX,projected[3*i]);
    const n=i*3,nx=normals[n],ny=normals[n+1]*j.c-normals[n+2]*j.s,nz=normals[n+1]*j.s+normals[n+2]*j.c;
    const front=-nx*sy+nz*cy,key=sunX*facing*(nx*cy+nz*sy)+.74*ny+.51*front;
    // Hemispheric fill, harbor key, grazing rim and soft head-over-collar occlusion.
    const collar=bi===0&&v>24?Math.max(0,1-Math.abs(u)/4)*Math.min(1,(v-24)/4):0;
    const rim=(1-Math.min(1,Math.abs(front)))**3,H=Math.max(0,(key+front)*halfNorm);
    // View-dependent soft satin highlights on the jacket; more concentrated
    // glints on hard equipment. The underside picks up quay bounce light.
    const gloss=bi===m.head?.085:bi===0?.15:.26;
    const shade=.49+.11*ny+.56*Math.max(0,key)+.14*rim+gloss*H**(bi===0?10:22)+.075*Math.max(0,-ny)-.12*collar;
    diffuse[i]=bi===m.head?.22+.81*shade:shade;
  }
  depthBuffer.fill(-Infinity);rgba.fill(0);
  for(const {ids,color,smooth,tex,peace,pet,shoe,stain} of facets){if(pet&&action!==4)continue;if(stain&&!jammed)continue;if(shoe&&shoe!==(boots?'boost':'normal'))continue;if(peace&&!salute)continue;const a=ids[0]*3,b=ids[1]*3,c=ids[2]*3,v=projected;
    const ux=(v[b]-v[a])/scale,uy=(v[a+1]-v[b+1])/scale,uz=v[b+2]-v[a+2];
    const vx=(v[c]-v[a])/scale,vy=(v[a+1]-v[c+1])/scale,vz=v[c+2]-v[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(smooth && nz*facing<=0)continue;
    const shade=.68+.35*Math.max(0,Math.sign(nz)*(-.4*nx+.75*ny+.52*nz)/(Math.hypot(nx,ny,nz)||1));
    for(let i=2;i<ids.length;i++)rasterTri(ids[0],ids[i-1],ids[i],color[0],color[1],color[2],smooth?diffuse[ids[0]]:shade,smooth?diffuse[ids[i-1]]:shade,smooth?diffuse[ids[i]]:shade,light,jammed&&tex===heroPaint[0]?dirtyFace:tex);
  }
  const d=Math.max(1,Math.round(scale*(energized?.95:.53)));
  for(let n=bw*d;n<depthBuffer.length-bw*d;n++)if(depthBuffer[n]===-Infinity &&
    (depthBuffer[n-d]>-Infinity||depthBuffer[n+d]>-Infinity||depthBuffer[n-bw*d]>-Infinity||depthBuffer[n+bw*d]>-Infinity)){
    const o=4*n;rgba[o]=energized===3?255:energized?65:36;rgba[o+1]=energized===2?255:energized?185:32;rgba[o+2]=energized===3?35:energized===2?46:energized?255:55;rgba[o+3]=255;
  }
  // Resolve 3x3 coverage in premultiplied color. Native-resolution uploads
  // avoid GPU readbacks/mipmap generation on two changing canvases per pose.
  const out=resolved, silhouette=mask;
  out.fill(0);silhouette.fill(0);
  const halo=energized?Math.round(scale*2.15):d;
  const left=Math.max(0,3*Math.floor((minX-halo)/3)),right=Math.min(bw,3*Math.ceil((maxX+halo)/3));
  for(let y=0;y<bh;y+=3)for(let x=left,n=4*(y/3*(bw/3)+left/3);x<right;x+=3,n+=4){
    let count=0,r=0,g=0,b=0;
    for(let dy=0;dy<3;dy++){let k=((y+dy)*bw+x)*4;for(let dx=0;dx<3;dx++,k+=4)if(rgba[k+3]){
      count++;r+=rgba[k];g+=rgba[k+1];b+=rgba[k+2];}}
    if(count){out[n]=r/count;out[n+1]=g/count;out[n+2]=b/count;}
    // Light the actual pose, including overlapping limbs and the launcher.
    // Depth discontinuities facing the aura pick up warm reflected light.
    if(energized&&count){
      const center=(y+1)*bw+x+1,z=depthBuffer[center];
      if(Number.isFinite(z)){
        const span=Math.round(scale*.85),edge=Math.min(depthBuffer[center-span]??-Infinity,depthBuffer[center+span]??-Infinity,depthBuffer[center+bw*span]??-Infinity);
        const rim=Math.min(1,Math.max(0,(z-edge)/4));
        out[n]+=energized===3?23+84*rim:5*rim;out[n+1]+=energized===2?23+84*rim:12+54*rim;out[n+2]+=energized===3?3:energized===2?3+6*rim:24+87*rim;
      }
    }
    out[n+3]=silhouette[n+3]=count*255/9;
    // A translucent second rim lights the air outside the silhouette. Bake
    // it with the pose instead of applying a full-canvas blur every frame.
    if(energized&&!count){const k=(y+1)*bw+x+1;
      if(depthBuffer[k-halo]>-Infinity||depthBuffer[k+halo]>-Infinity||depthBuffer[k-bw*halo]>-Infinity||depthBuffer[k+bw*halo]>-Infinity){
        out[n]=energized===3?255:52;out[n+1]=energized===2?255:175;out[n+2]=energized===3?30:energized===2?46:255;out[n+3]=72;
      }
    }
    silhouette[n]=39;silhouette[n+1]=34;silhouette[n+2]=60;
  }
  return {width:bw/3,height:bh/3,body:resolved,shadow:mask};
};
}
const heroShadow=document.createElement('canvas');
const resolvedHero=document.createElement('canvas');
let bodySource=resolvedHero, shadowSource=heroShadow, transient=false;
const poseCache=new Map();
function selectPose(body,shadow,temporary=false){
  if(transient){bodySource.close();shadowSource.close();}
  heroMipCount=0;bodySource=body;shadowSource=shadow;transient=temporary;heroSampleHeight=body.height*3;
}
let heroWorker, busy=false, poseKey='', syncRenderer, heroSampleHeight=0;
function rememberPose(key,body,shadow){
  poseCache.set(key,[body,shadow]);
  if(poseCache.size>72){const oldest=poseCache.keys().next().value;
    for(const image of poseCache.get(oldest))if(image.close)image.close();poseCache.delete(oldest);}
}
function uploadPose({width,height,body,shadow},cacheKey){
  // Raw-worker and main-thread fallback frames used to rerasterize the same
  // running cycle forever. Only cache independent surfaces, never scratch data.
  const c=cacheKey?surface(width,height):resolvedHero,h=cacheKey?surface(width,height):heroShadow;
  if(c.width!==width||c.height!==height){c.width=h.width=width;c.height=h.height=height;}
  c.getContext('2d').putImageData(new ImageData(body,width,height),0,0);
  h.getContext('2d').putImageData(new ImageData(shadow,width,height),0,0);selectPose(c,h);
  if(cacheKey)rememberPose(cacheKey,c,h);
}
function workerEntry(factory){
  let render,bitmapOK=typeof createImageBitmap!=='undefined';
  self.onmessage=async({data})=>{
    if(data.paint){render=factory(data.paint);return;}
    const f=render(...data.args);
    if(bitmapOK){try{
      const [body,shadow]=await Promise.all([f.body,f.shadow].map(p=>createImageBitmap(new ImageData(p,f.width,f.height))));
      self.postMessage({bitmap:true,body,shadow,cache:data.cache,key:data.key},[body,shadow]);return;
    }catch{bitmapOK=false;}}
    // Transfer copies; keep the renderer's scratch arrays reusable.
    const body=f.body.slice(),shadow=f.shadow.slice();
    self.postMessage({width:f.width,height:f.height,body,shadow,key:data.key,cache:data.cache},[body.buffer,shadow.buffer]);
  };
}
// Embed the worker so file:// HTML, WebView and the served game run the same
// code without requesting a secondary script. Never queue obsolete poses.
let triedWorker=false;
function startHeroWorker(){
  if(triedWorker)return;triedWorker=true;
  if(typeof Worker==='undefined')return;
  let url;
  try{
    url=URL.createObjectURL(new Blob(['(',workerEntry.toString(),')(',makeHeroRenderer.toString(),');'],{type:'text/javascript'}));
    heroWorker=new Worker(url);heroWorker.onerror=()=>{heroWorker.terminate();heroWorker=null;busy=false;poseKey='';};
    heroWorker.onmessage=({data})=>{
      busy=false;if(!data.bitmap){uploadPose(data,data.cache&&data.key);return;}
      const {body,shadow}=data;selectPose(body,shadow,!data.cache);
      if(data.cache)rememberPose(data.key,body,shadow);
    };heroWorker.postMessage({paint:heroPaint});
  }catch{heroWorker=null;}finally{if(url)URL.revokeObjectURL(url);}
}
function requestPose(facing,turn,phase,moving,kick,energized,victory,flinch,pet){
  startHeroWorker();if(busy)return;
  // The clear/cry close-up is larger on screen than an ordinary live pose.
  const zoom=1+Math.max(0,-victory)*.8;
  const s=3*Math.min(7,Math.max(2,Math.ceil(1.55*zoom*canvas.height/H)));
  const active=mode==='playing'||mode==='paused';
  const transfer=active&&player.climb?.transfer;
  const action=pet?4:transfer?3:active&&player.climb&&(player.moving||!player.shotHold)?1:active&&player.falling?2:0;
  if(pet){turn=clamp((pet.sitTime+.28)/.55,0,1);phase=Math.round(Math.max(0,pet.sitTime)*48)%64/8;kick=0;moving=false;}
  else if(action){turn=kick=0;phase=transfer?Math.round((transfer.down?1-transfer.t:transfer.t)*12)/3:action===2?player.dy*.025:player.phase;moving=true;}
  const args=[facing,Math.round(turn*48)/48,moving||action?(Math.round(phase*8)%64)/8:0,moving,Math.round(kick*6)/6,s,energized,Math.round(victory*16)/16,Math.round(flinch*8)/8,speedBoots];
  const jammed=shotLock>0,landing=active&&!action?Math.round(player.landing*6)/6:0;const key=[stage,action,jammed,landing,...args].join(':');if(key===poseKey)return;poseKey=key;args.push(channels(stages[stage].sky),action,jammed,landing,stages[stage].light[0]*1.6-.8);
  const cached=poseCache.get(key);if(cached){poseCache.delete(key);poseCache.set(key,cached);selectPose(...cached);return;}
  if(heroWorker){busy=true;heroWorker.postMessage({args,key,cache:turn===0||turn===1});}
  else{syncRenderer??=makeHeroRenderer(heroPaint);uploadPose(syncRenderer(...args),(turn===0||turn===1)&&key);}
}
// Scratch levels are reused; refresh only when a different pose is uploaded.
const heroMips=[];let heroMipCount=0;
function poseShade(level){
 if(!level)return shadowSource;
 while(heroMipCount<level){
   const i=heroMipCount++,src=i?heroMips[i-1]:shadowSource;
   const w=Math.max(2,Math.ceil(src.width/2)),h=Math.max(2,Math.ceil(src.height/2));
   const tile=heroMips[i]||(heroMips[i]=surface(w,h));
   if(tile.width!==w||tile.height!==h){tile.width=w;tile.height=h;}
   const g=tile.getContext('2d');g.clearRect(0,0,w,h);g.drawImage(src,0,0,w,h);
 }
 return heroMips[level-1];
}
function drawPlayerShadow(){
 const v=clearProgress(),scale=celebrationScale(),x=player.x,h=Math.max(0,ground-player.feet)*(1-(pup?v*v*(3-2*v):0)),f=shadowFraction(h),slope=groundSlope(x);
 drawGroundShade(x,h,(10+9*f)*scale,(2.7+2*f)*scale,.58*(1-f)**2);
 if(!heroSampleHeight)return;
 ctx.save();ctx.translate(x+h*slope,ground+1+4*f);ctx.scale(scale,scale);ctx.transform(1+f*.22,0,-slope,-.16-.10*f,0,0);
 shadowLevels(f,(level,w)=>{ctx.globalAlpha=(.41-.23*f)*w;ctx.drawImage(poseShade(level),-22.8,-61.2,45.6,63.6);});ctx.restore();
}
function drawPlayer(x,facing,moving,turn=0,phase=0,kick=0,energized=false,victory=0,flinch=0,pet=null){
  requestPose(facing,turn,phase,moving,kick,energized,victory,flinch,pet);
  if(!heroSampleHeight)return;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(bodySource,x-22.8,player.feet-61.2,45.6,63.6);ctx.restore();
}
