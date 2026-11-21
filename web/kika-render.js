'use strict';
// The joint palette transforms bind-space vertices. Model, lighting and both
// passes use the same pose: the chin and lifted paws cast moving shadows.
function poseKika(m,o,out){
 const {joints,root,chest,neck,head,jaw,tail,legs,ears}=m,T=Math.PI*2,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),blend=(a,b,t)=>a+(b-a)*t;
 const a=joints.map(()=>[0,0,0]),p=o.phase,run=o.run,move=o.move,sit=o.sit,jump=o.jump,reach=o.longCatch===false?0:jump,bite=o.bite;
 const bob=move*blend(.32*Math.cos(p*2),.93*Math.cos(p-.8),run),rootY=bob-4.3*sit-1.4*bite*(1-jump);
 a[root][2]=.35*sit+move*run*.105*Math.sin(p)+.09*jump;
 a[chest][2]=-.17*sit-.06*run*move*Math.sin(p+.4)+.018*Math.sin(o.time*3)*(1-move);a[neck][2]=-.11*sit+.035*Math.sin(p)*move+.38*o.aim;
 a[head][2]=-.08*sit+.62*o.aim-.048*Math.cos(p)*move;
 a[head][1]=-.35+.22*bite-.12*sit+.05*Math.sin(p*.5)*move;
 ears.forEach((b,i)=>{a[b][2]=-.14*jump+.11*move*Math.sin(p-.7+i*.25);a[b][1]=.045*move*Math.cos(p+i*.6);});
 a[jaw][2]=-.085-.85*o.gape;
 tail.forEach((b,i)=>{a[b][1]=(.105+.075*sit)*Math.sin(o.time*(sit?10:6)-i*.42);a[b][2]=-.052*sit+.025*run*Math.cos(p-i*.55);});
 for(const {fore,side,hip,knee,hock,paw} of legs){
   // Four separate footfalls at a walk. A rotary gallop leads with a hind
   // pair, transfers weight onto the front pair and has a suspension phase.
   function step(phase,duty,stride,height){let u=(p/T+phase+2)%1;
     if(u<duty)return [stride*(1-2*u/duty),0];u=(u-duty)/(1-duty);
     return [-stride*Math.cos(Math.PI*u),height*Math.sin(Math.PI*u)**2];}
   const w=step((side>0?.5:0)+(fore>0?.24:0),.69,2.5,1.45),g=step((fore>0?.48:0)+(side>0?.10:0),.31,5.15,3.8);
   let x=move*blend(w[0],g[0],run),down=13.35+rootY-move*blend(w[1],g[1],run),met=fore>0?.09:-.35;
   // Keep the near and far forepaws a little staggered at full extension.
   x=blend(x,fore*(12.72+side*.34),reach);down=blend(down-2.7*(jump-reach),2.55+side*.62,reach);
   met=blend(met,fore*1.40,reach);
   x=blend(x,fore>0?3.8:3.5,sit);down=blend(down,fore>0?11:7,sit);met=blend(met,fore>0?.17:-1.08,sit);
   const X=x-1.6*Math.sin(met),Y=down-1.6*Math.cos(met),d=cl(Math.hypot(X,Y),1,11.79),sideBend=fore>0?-1:1;
   const upper=Math.atan2(X,Y)+sideBend*Math.acos(cl((6.3**2+d*d-5.5**2)/(12.6*d),-1,1));
   const lower=-sideBend*Math.acos(cl((d*d-6.3**2-5.5**2)/(2*6.3*5.5),-1,1));
   a[hip][2]=upper-a[root][2]-(fore>0?a[chest][2]:0);a[knee][2]=lower;a[hock][2]=met-upper-lower;// Point the trailing toes back, not under the ankle: at the apex
   // the entire leg, including its paw, mirrors the leading leg's reach.
   a[paw][2]=-met-(fore>0?.27:Math.PI-.27)*reach;
 }
 // Column-major affine matrices: parent * T(pivot) * Ry * Rz * T(-pivot).
 for(let i=0;i<joints.length;i++){
   const j=joints[i],cs=Math.cos(a[i][2]),sn=Math.sin(a[i][2]),cy=Math.cos(a[i][1]),sy=Math.sin(a[i][1]);
   const r=[cy*cs,sn,-sy*cs,-cy*sn,cs,sy*sn,sy,0,cy];
   const t=[j.x-r[0]*j.x-r[3]*j.y-r[6]*j.z,j.y-r[1]*j.x-r[4]*j.y-r[7]*j.z+(i===root?rootY:0),j.z-r[2]*j.x-r[5]*j.y-r[8]*j.z];
   const k=i*16,b=j.parent*16;
   for(let c=0;c<4;c++)for(let row=0;row<3;row++){
     const h=c===3?t:r,offset=c===3?0:3*c;
     out[k+c*4+row]=b<0?h[offset+row]:out[b+row]*h[offset]+out[b+4+row]*h[offset+1]+out[b+8+row]*h[offset+2]+(c===3?out[b+12+row]:0);
   }out[k+15]=1;
 }
 // Lengthen the forelimb silhouette along the line of reach, anchored at
 // each posed shoulder or hip. No zoom of the head, torso or whole character.
 if(reach)for(const leg of legs){
   const h=leg.hip*16,anchor=out[h]*leg.x+out[h+4]*leg.y+out[h+8]*leg.z+out[h+12],stretch=1+.39*reach;
   for(const id of [leg.hip,leg.knee,leg.hock,leg.paw]){const k=id*16;
     for(const c of [0,4,8])out[k+c]*=stretch;out[k+12]=anchor+(out[k+12]-anchor)*stretch;}
 }
}
function makeKikaRenderer(){
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=336;
 const gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:true,premultipliedAlpha:true});if(!gl)return null;
 const mesh=sculptKika(),palette=new Float32Array(16*mesh.joints.length);
 function program(vs,fs){const prog=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\n'+src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(prog,sh);gl.deleteShader(sh);
 }gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));return prog;}
 const vert=`precision highp float;
 layout(location=0)in vec3 point;layout(location=1)in vec3 normal;layout(location=2)in vec3 pigment;layout(location=3)in float joint;layout(location=4)in float gloss;
 uniform mat4 bones[${mesh.joints.length}];uniform vec3 right,up,eye,key;uniform bool shadow,onQuay;uniform float slope;
 out vec3 N,P,C,B,S;out float G;
 void main(){mat4 m=bones[int(joint+.5)];P=(m*vec4(point,1)).xyz;N=normalize(mat3(m)*normal);C=pigment;B=point;G=gloss;
 vec3 p=P-vec3(0.,16.,0.);vec3 r=normalize(cross(vec3(0,1,0),key)),u=cross(key,r);
 S=vec3(dot(p,r)/25.,dot(p,u)/25.,-dot(p,key)/35.);
 gl_Position=vec4(onQuay?vec3((dot(P,right)+P.y*slope)/30.,(.12*P.y+.12*dot(P,eye)-2.)/6.,0.):shadow?S:vec3(dot(P,right)/28.,(dot(P,up)-16.)/21.,-dot(P,eye)/48.),1.);}`;
 const prog=program(vert,`precision highp float;in vec3 N,P,C,B,S;in float G;uniform vec3 key,eye,sky;uniform bool shadow,onQuay;uniform sampler2D furMap,depthMap;out vec4 frag;
 void main(){if(onQuay){frag=vec4(.065,.046,.09,.33);return;}if(shadow){frag=vec4(1);return;}vec3 n=normalize(N);float nl=dot(n,key),vis=0.;vec3 uv=S*.5+.5;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float d=texture(depthMap,uv.xy+vec2(i,j)/256.).r;vis+=step(uv.z-.004-.004*(1.-max(0.,nl)),d)/9.;}
 float strand=sin(14.*B.y+3.*B.x+4.*sin(B.z*.9+B.x*.51));float fur=.996+.009*strand*(1.-G);
 float zone=B.x< -9.?3.:B.y>22.?2.:B.y>15.&&B.x>4.?0.:1.;
 vec2 uvF=1.-abs(mod(vec2(.09*B.x+.055*abs(B.z),-.11*B.y+.031*B.x),2.)-1.);
 float fibres=texture(furMap,vec2((zone+.016+.968*uvF.x)/4.,uvF.y)).r-.5;
 vec3 albedo=C*fur*(1.+fibres*.82*(1.-G));float hemi=.46+.12*n.y;vec3 light=albedo*(vec3(hemi)+(.18+.60*vis)*max(0.,nl)*sky);
 float rim=pow(1.-max(0.,dot(n,eye)),3.);light+=vec3(.13,.17,.23)*rim*(.4+.6*max(0.,n.y));
 light+=sky*(.08+.46*G)*pow(max(0.,dot(n,normalize(eye+key))),mix(12.,72.,G))*vis;
 frag=vec4(light,1.);}`);
 gl.useProgram(prog);const loc=k=>gl.getUniformLocation(prog,k),u=Object.fromEntries(['bones','right','up','eye','key','sky','shadow','onQuay','slope','depthMap','furMap'].map(k=>[k,loc(k)]));
 const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
 for(const [i,n,off] of [[0,3,0],[1,3,3],[2,3,6],[3,1,9],[4,1,10]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,off*4);}
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
 const depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,depth);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,256,256);
 for(const [p,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,64,0,gl.RED,gl.UNSIGNED_BYTE,kikaFur);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.uniform1i(u.furMap,1);gl.activeTexture(gl.TEXTURE0);
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);const draw=()=>gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
 return o=>{if(gl.isContextLost())return null;poseKika(mesh,o,palette);gl.uniformMatrix4fv(u.bones,false,palette);
   const yaw=.24+(Math.PI/2-.24)*o.turn,s=Math.sin(yaw),c=Math.cos(yaw),v=.13,h=Math.sqrt(1-v*v);
   const j=mesh.jaw*16,lip=[0,1,2].map(i=>palette[j+i]*12.8+palette[j+4+i]*23.1+palette[j+12+i]);
   o.lip=[lip[0]*c-lip[2]*s,lip[0]*v*s-lip[1]*h+v*c*lip[2]];
   gl.uniform3f(u.right,c,0,-s);gl.uniform3f(u.up,-v*s,h,-v*c);gl.uniform3f(u.eye,h*s,v,h*c);
   const lx=o.light*o.dir,ly=.76,lz=.52,k=Math.hypot(lx,ly,lz);gl.uniform3f(u.key,(lx*c+lz*s)/k,ly/k,(-lx*s+lz*c)/k);gl.uniform3fv(u.sky,o.sky);
   gl.uniform1i(u.onQuay,0);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindTexture(gl.TEXTURE_2D,null);gl.viewport(0,0,256,256);gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1i(u.shadow,1);draw();
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,56,320,280);gl.bindTexture(gl.TEXTURE_2D,depth);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);gl.uniform1i(u.shadow,0);draw();
   // A separate strip stores a flattened silhouette of this very pose. It
   // can be drawn on the quay even when the body is high in the air.
   gl.viewport(0,0,320,56);gl.uniform1i(u.onQuay,1);gl.uniform1f(u.slope,o.slope||0);draw();return canvas;};
}
let kikaRenderer;
function prepareKika(){if(kikaRenderer===undefined){try{kikaRenderer=makeKikaRenderer();}catch(e){console.warn('Kika renderer:',e);kikaRenderer=null;}}}
// Same sculpture, baked for WebViews without WebGL2 and the Low preset.
// 24 samples per action, with separate gallop and four-beat walk cycles.
const kikaAtlas=document.getElementById('kika-motions');
const kikaClips=['idle','walk','run','turn','sitDown','wag','bark','lowCatch','highCatch','chew','shortHop'];
function kikaCell(o){let clip,t;
 if(o.chewing){clip=o.e<.46?(o.high?(o.longCatch?'highCatch':'shortHop'):'lowCatch'):'chew';t=o.e<.46?o.e/.46:(o.e-.46)/1.54;}
 else if(o.sit>0){clip=o.sit<1?'sitDown':'wag';t=o.sit<1?o.sit:(o.time*1.45)%1;}
 else if(o.turn>.05){clip='turn';t=o.turn;}else if(o.barking){clip='bark';t=(o.time*3)%1;}
 else {clip=o.move<.15?'idle':o.run>.5?'run':'walk';t=clip==='idle'?(o.time*.7)%1:(o.phase/(2*Math.PI))%1;}
 return kikaClips.indexOf(clip)*24+Math.min(23,Math.max(0,Math.floor(t*24)));}
function drawKikaAtlas(o){if(!kikaAtlas.naturalWidth)return;const i=kikaCell(o);
 ctx.drawImage(kikaAtlas,i%16*192,Math.floor(i/16)*168,192,168,-28,-37,56,42);}
