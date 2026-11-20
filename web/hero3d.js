'use strict';
// Orthographic software mesh renderer. Vertices are in game units (Y up, Z
// towards the viewer). Joint transforms are evaluated before lighting and depth
// testing. No GPU/context requirement in the WebView or the offline export.
const heroHeight=45;
const heroModel=(()=>{
  const bones=[], polys=[], palette=new Map();
  function bone(parent,x,y,z){bones.push({parent,x,y,z});return bones.length-1;}
  function face(b,hex,vertices,smooth=false){
    if(!palette.has(hex))palette.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
    polys.push({b,color:palette.get(hex),vertices,smooth});
  }
  // Elliptical cross-sections; offsets in rings allow asymmetric hair tips,
  // the projecting toe box, and a tapered jaw instead of flat painted sprites.
  function solid(b,color,x,y,z,rings,n=14){
    const rows=rings.map(([h,w,d,ox=0,oz=0])=>Array.from({length:n},(_,i)=>{
      const a=(i+.5)*2*Math.PI/n;return [x+ox+w*Math.sin(a),y+h,z+oz+d*Math.cos(a)];}));
    face(b,color,[...rows[0]].reverse());
    for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;face(b,color,[rows[j-1][i],rows[j-1][k],rows[j][k],rows[j][i]],n>=8);
    }face(b,color,rows[rows.length-1]);
  }
  function gem(b,col,x,y,z,w,h,d){solid(b,col,x,y,z,[[-h,w*.55,d*.55],[0,w,d],[h,w*.62,d*.62]]);}
  const body=bone(-1,0,0,0),head=bone(body,0,35,0),legs=[],arms=[];
  const navy='#273952',red='#e6424a',blue='#175eac',gold='#ffc944',skin='#ffb888';
  solid(body,blue,0,16,0,[[0,4.2,3],[2,5.3,3.5],[10,6,3.8],[14,4.4,3.1]]);
  solid(body,red,0,17,0,[[0,5.1,3.5],[1.6,5.3,3.6]]);
  // Front zip panels and asymmetric chest crest; reverse has a raised hood
  // and diagonal satchel strap, distinct even at full rear rotation.
  face(body,red,[[-4.8,28,2.3],[0,28.8,3.8],[0,18,3.6],[-2.8,18,3.1]]);
  face(body,'#fff2cd',[[.4,18,3.65],[.75,18,3.65],[.75,28.3,3.9],[.4,28.3,3.9]]);
  gem(body,'#253d66',3,26.8,3.35,1.6,1.7,.53);
  gem(body,gold,3,26.8,3.7,1.18,1.3,.48);
  face(body,'#ece9d7',[[-3,23,-3.55],[0,24.5,-3.8],[2.5,23.5,-3.65],[-.4,22,-3.8]]);
  gem(body,'#ac253b',0,28.7,-2,5.5,3.4,3.1);
  for(const z of [-1,1]) face(body,'#ab784a',[[-4.9,18,z*2.8],[-3.8,17.9,z*3.4],[4,29,z*3.1],[2.9,29.3,z*3.6]]);
  gem(body,'#b98851',-4.8,18,-1.8,2.4,2.7,1.7);
  solid(body,skin,0,29,0,[[0,2,2],[3,2.2,2.2]]);
  solid(head,skin,0,0,0,[[-4.4,2.4,3.2,0,.4],[-2.7,4.8,4.4],[1.8,5.3,4.6],[4.1,4.3,3.6]],20);
  for(const side of [-1,1]){
    gem(head,skin,side*5,-.4,0,1.1,1.6,1.1);
    gem(head,'#fff6df',side*2.1,-.2,4.12,1.35,1.2,.5);
    gem(head,'#2081b5',side*2.12,-.2,4.58,.72,.92,.35);
    gem(head,'#20263a',side*2.12,-.1,4.86,.35,.62,.15);
    gem(head,'#fffce3',side*2.12-.17,.22,5,.16,.2,.09);
    face(head,'#5b3034',[[side*1,.94,4.6],[side*3.15,1.42,3.91],[side*3.15,1.15,3.98],[side*1,.64,4.63]]);
  }
  face(head,'#7e4747',[[-.8,-2.55,4.26],[.85,-2.4,4.26],[.6,-2.7,4.26],[-.6,-2.8,4.26]]);
  gem(head,'#65353d',0,.5,-2.6,5.15,3.6,2.85);
  gem(head,'#ef9c70',0,-1.3,4.35,.8,.75,1);
  solid(head,'#66343b',0,0,-.55,[[.9,5.5,5],[4.5,5.7,4.8],[6.6,3.5,3.3]],18);
  // An irregular crown of swept locks; the lower fringe frames the eyes.
  for(const [x,y,z,dx,dy,dz] of [[-4,3,2,-2,3,-1],[3,3,-2,3,3,-2],[0,5,-1,2,4,-2],[-2,5,1,-1,3,0],[0,3,3.5,-1,-3,1],[3,3,2.8,1,-3,1],[-4,2,-2,-2,-2,-1]]){
    solid(head,'#743c40',x,y,z,[[0,2.9,2.3],[dy,.12,.12,dx,dz]],5);
  }
  for(const side of [-1,1]){
    const hip=bone(body,side*2.8,17.6,0),knee=bone(hip,0,-7.2,0),ankle=bone(knee,0,-7,0);legs.push([hip,knee,ankle]);
    solid(hip,navy,0,0,0,[[-7.8,2.1,2.3],[-2,2.6,2.8],[0,2.4,2.4]]);
    solid(knee,'#304560',0,0,0,[[-7.2,1.8,1.9],[-1.8,2,2.2],[.5,2.2,2.4]]);
    solid(ankle,'#1a569b',0,0,0,[[-2.7,2.3,3.3,0,1],[-1.4,2.5,3.6,0,1.2],[1,2,2.1]]);
    solid(ankle,'#ece2cf',0,-3,1,[[0,2.4,3.5],[.8,2.5,3.5]]);
    face(ankle,'#edcd71',[[-1.5,-.9,3.2],[1.5,-.9,3.2],[1.5,-1.3,3.85],[-1.5,-1.3,3.85]]);
    face(hip,'#374d66',[[side*1.4,-2,2.3],[side*2.4,-2.2,1.6],[side*2.15,-5.4,1.5],[side*1.4,-5.1,2.2]]);
    const shoulder=bone(body,side*5.5,28,.1),elbow=bone(shoulder,side*.7,-4.8,0),hand=bone(elbow,0,-4.3,0);arms.push([shoulder,elbow,hand]);
    solid(shoulder,red,0,0,0,[[-5.3,2,2.2],[-1,2.6,2.6],[.8,1.9,2]]);
    solid(elbow,red,0,0,0,[[-3.4,1.7,1.8],[-.7,2.2,2.2],[.6,1.9,2]]);
    gem(hand,'#26384d',0,0,0,1.65,1.75,1.6);gem(hand,gold,0,1.1,0,1.7,.55,1.7);
  }
  const grip=bone(arms[0][2],-1.4,0,.6);
  solid(grip,'#9ab4c9',0,0,0,[[-3,.62,.62],[6,.62,.62]]);
  solid(grip,blue,0,0,0,[[1,.98,.98],[4,.98,.98]]);
  solid(grip,gold,0,6,0,[[0,1.65,1.05],[3,.12,.12]],4);
  return {bones,polys,legs,arms,head,grip};
})();

// Reuse the raster when the model is stationary. The source mesh, not an
// atlas, supplies every intermediate yaw and joint pose.
const heroShadow=document.createElement('canvas'),shadowCtx=heroShadow.getContext('2d');
const resolvedHero=document.createElement('canvas'),resolveCtx=resolvedHero.getContext('2d');
// Index shared vertices once. A tiny depth buffer handles overlapping hands,
// hair and cloth without sorting paths or allocating thousands of canvas calls.
const meshPoints=[], pointIds=new Map();
const facets=heroModel.polys.map(f=>({color:f.color,smooth:f.smooth,ids:f.vertices.map(p=>{
  const key=[f.b,...p].join('/');if(!pointIds.has(key)){pointIds.set(key,meshPoints.length);meshPoints.push([f.b,...p]);}return pointIds.get(key);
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
const projected=new Float32Array(meshPoints.length*3);
let depthBuffer,rgba,resolved,mask,scale=0,bw,bh;
function setHeroResolution(){
  // Three samples per axis per displayed pixel at 1080p, not an enlarged
  // fixed raster. Only the hero's projected rectangle needs supersampling.
  const s=3*Math.min(4,Math.max(1,Math.ceil(canvas.height/H)));
  if(s===scale)return;scale=s;bw=38*s;bh=50*s;
  resolvedHero.width=heroShadow.width=bw/3;resolvedHero.height=heroShadow.height=bh/3;
  resolved=resolveCtx.createImageData(bw/3,bh/3);mask=shadowCtx.createImageData(bw/3,bh/3);
  rgba=new Uint8ClampedArray(bw*bh*4);depthBuffer=new Float32Array(bw*bh);
}
function rasterTri(i,j,k,r,g,b,si,sj,sk,light){
  i*=3;j*=3;k*=3;const v=projected;
  const x=v[i],y=v[i+1],ax=v[j]-x,ay=v[j+1]-y,bx=v[k]-x,by=v[k+1]-y;
  const det=ax*by-ay*bx;if(Math.abs(det)<.01)return;
  const xmin=Math.max(0,Math.floor(Math.min(x,v[j],v[k]))),xmax=Math.min(bw-1,Math.ceil(Math.max(x,v[j],v[k])));
  const ymin=Math.max(0,Math.floor(Math.min(y,v[j+1],v[k+1]))),ymax=Math.min(bh-1,Math.ceil(Math.max(y,v[j+1],v[k+1])));
  const iu=by/det,iv=-ay/det,dz1=v[j+2]-v[i+2],dz2=v[k+2]-v[i+2];
  for(let sy=ymin;sy<=ymax;sy++){
    let u=((xmin+.5-x)*by-(sy+.5-y)*bx)/det,w=(ax*(sy+.5-y)-ay*(xmin+.5-x))/det;
    for(let sx=xmin;sx<=xmax;sx++,u+=iu,w+=iv){if(u<0||w<0||u+w>1)continue;
      const n=sy*bw+sx,z=v[i+2]+u*dz1+w*dz2;if(z<depthBuffer[n])continue;
      depthBuffer[n]=z;const o=n*4;const sh=si+u*(sj-si)+w*(sk-si);rgba[o]=r*sh+light[0]*.035;rgba[o+1]=g*sh+light[1]*.035;rgba[o+2]=b*sh+light[2]*.035;rgba[o+3]=255;
    }
  }
}
let heroPoseKey='';
function renderHero(facing,turn,phase,moving){
  const p=moving?Math.round(phase*8)/8:0, t=Math.round(turn*32)/32;
  setHeroResolution();
  const key=[scale,stage,facing,t,p,moving].join(':');if(key===heroPoseKey)return resolvedHero;heroPoseKey=key;
  const m=heroModel, ang=m.bones.map(()=>0),wave=Math.sin(p*Math.PI/4), yaw=.58+(Math.PI-.58)*t+(moving?.07*wave:0);
  for(let i=0;i<2;i++){
    const s=moving?(i?-wave:wave):0,[hip,knee,ankle]=m.legs[i],[shoulder,elbow]=m.arms[i];
    ang[hip]=-.73*s;ang[knee]=.87*Math.max(0,s);ang[ankle]=-.45*(ang[knee]+ang[hip]);
    ang[shoulder]=.52*s*(1-t)-(i===0?2.16:.25)*t;ang[elbow]=-.42-(i===0?.64:.2)*t;
  }
  ang[m.grip]=-ang[m.arms[0][0]]-ang[m.arms[0][1]];
  const joints=[];
  for(const b of m.bones){const j=joints[b.parent],i=joints.length;
    const a=(j?j.a:0)+ang[i];joints.push({a,c:Math.cos(a),s:Math.sin(a),x:(j?j.x:0)+b.x,
      y:j?j.y+b.y*j.c-b.z*j.s:(moving?.85*Math.abs(wave):0),z:j?j.z+b.y*j.s+b.z*j.c:0});}
  const cy=Math.cos(yaw),sy=Math.sin(yaw),light=channels(harborSkies[stage]);
  let minX=bw,maxX=0;
  for(let i=0;i<meshPoints.length;i++){
    const [bi,u,v,w]=meshPoints[i],j=joints[bi],x=j.x+u,y=j.y+v*j.c-w*j.s,z=j.z+v*j.s+w*j.c;
    const zz=-x*sy+z*cy;projected[3*i]=bw/2+scale*facing*(x*cy+z*sy);projected[3*i+1]=48*scale-scale*(y-zz*.07);projected[3*i+2]=zz+y*.07;
    minX=Math.min(minX,projected[3*i]);maxX=Math.max(maxX,projected[3*i]);
    const n=i*3,nx=normals[n],ny=normals[n+1]*j.c-normals[n+2]*j.s,nz=normals[n+1]*j.s+normals[n+2]*j.c;
    diffuse[i]=.63+.46*Math.max(0,.48*facing*(nx*cy+nz*sy)+.68*ny+.55*(-nx*sy+nz*cy));
  }
  depthBuffer.fill(-Infinity);rgba.fill(0);
  for(const {ids,color,smooth} of facets){const a=ids[0]*3,b=ids[1]*3,c=ids[2]*3,v=projected;
    const ux=(v[b]-v[a])/scale,uy=(v[a+1]-v[b+1])/scale,uz=v[b+2]-v[a+2];
    const vx=(v[c]-v[a])/scale,vy=(v[a+1]-v[c+1])/scale,vz=v[c+2]-v[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(smooth && nz*facing<=0)continue;
    const shade=.68+.35*Math.max(0,Math.sign(nz)*(-.4*nx+.75*ny+.52*nz)/(Math.hypot(nx,ny,nz)||1));
    for(let i=2;i<ids.length;i++)rasterTri(ids[0],ids[i-1],ids[i],color[0],color[1],color[2],smooth?diffuse[ids[0]]:shade,smooth?diffuse[ids[i-1]]:shade,smooth?diffuse[ids[i]]:shade,light);
  }
  const d=Math.max(1,Math.round(scale*.27));
  for(let n=bw*d;n<depthBuffer.length-bw*d;n++)if(depthBuffer[n]===-Infinity &&
    (depthBuffer[n-d]>-Infinity||depthBuffer[n+d]>-Infinity||depthBuffer[n-bw*d]>-Infinity||depthBuffer[n+bw*d]>-Infinity)){
    const o=4*n;rgba[o]=36;rgba[o+1]=32;rgba[o+2]=55;rgba[o+3]=255;
  }
  // Resolve 3x3 coverage in premultiplied color. Native-resolution uploads
  // avoid GPU readbacks/mipmap generation on two changing canvases per pose.
  const out=resolved.data, silhouette=mask.data;
  out.fill(0);silhouette.fill(0);
  const left=Math.max(0,3*Math.floor((minX-d)/3)),right=Math.min(bw,3*Math.ceil((maxX+d)/3));
  for(let y=0;y<bh;y+=3)for(let x=left,n=4*(y/3*(bw/3)+left/3);x<right;x+=3,n+=4){
    let count=0,r=0,g=0,b=0;
    for(let dy=0;dy<3;dy++){let k=((y+dy)*bw+x)*4;for(let dx=0;dx<3;dx++,k+=4)if(rgba[k+3]){
      count++;r+=rgba[k];g+=rgba[k+1];b+=rgba[k+2];}}
    if(count){out[n]=r/count;out[n+1]=g/count;out[n+2]=b/count;}
    out[n+3]=silhouette[n+3]=count*255/9;
    silhouette[n]=39;silhouette[n+1]=34;silhouette[n+2]=60;
  }
  resolveCtx.putImageData(resolved,0,0);shadowCtx.putImageData(mask,0,0);return resolvedHero;
}
function drawPlayer(x,facing,moving,turn=0,phase=0){
  const frame=renderHero(facing,turn,phase,moving);
  ctx.save();ctx.translate(x,ground);ctx.transform(1,0,.52,-.13,0,0);ctx.globalAlpha=.33;
  ctx.drawImage(heroShadow,-19,-48,38,50);ctx.restore();
  drawGroundShade(x,ground,10,2.7,.59);
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
  ctx.drawImage(frame,x-19,ground-48,38,50);ctx.restore();
}
