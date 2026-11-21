'use strict';
// Only included by --sculpt-test. One small depth buffer for both mobile LODs.
const SculptLOD = {};
const Sculpt = (() => {
 const tile=document.createElement('canvas');tile.width=224;tile.height=224;
 let gl,attempted=false,program;const uniforms={},meshes={};
 const vs=`attribute vec3 point,normal;attribute vec2 uv;
 uniform vec4 motion,pose,extra;uniform mediump float dog;uniform float yaw;varying mediump vec2 st;varying mediump vec3 N,P;
 mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
 void main(){vec3 p=point,n=normal;st=uv;P=p;float phase=motion.x,move=motion.y,run=motion.z,jump=motion.w;
 if(dog>.5){float front=smoothstep(-.13,.06,p.z),side=step(0.,p.x),leg=1.-smoothstep(-.20,-.025,p.y);
 float walk=sin(phase+3.14159*(side+front)+.48*front),gallop=sin(phase+2.74*front+.77*side);
 float swing=leg*(mix(walk*.43,gallop*.76,run)*move-jump*(2.*front-1.)*.97*extra.x);
 p.yz=rot(swing)*(p.yz-vec2(-.07,0.))+vec2(-.07,0.);n.yz=rot(swing)*n.yz;
 float tail=smoothstep(.23,.42,-point.z)*smoothstep(-.05,.13,point.y);p.x+=tail*sin(pose.w)*.09;
 float rear=(1.-front)*pose.x;p.y-=rear*.16*smoothstep(-.43,-.08,p.y);p.z+=rear*leg*.22;
 float head=smoothstep(.12,.35,point.z)*smoothstep(-.08,.19,point.y);float tilt=-pose.z*head;
 p.yz=rot(tilt)*(p.yz-vec2(.06,.22))+vec2(.06,.22);n.yz=rot(tilt)*n.yz;
 p.y-=pose.y*.039*smoothstep(.36,.48,point.z)*(1.-smoothstep(.23,.275,point.y));
 p.y+=.435+move*(.009+.016*run)*abs(sin(phase));
 }else{float leg=1.-smoothstep(-.19,-.006,p.y),s=sin(phase)*sign(p.x+.016)*move;
 float gait=leg*s*(.53+.2*extra.y);p.yz=rot(gait)*(p.yz-vec2(-.048,0.))+vec2(-.048,0.);n.yz=rot(gait)*n.yz;
 p.y+=leg*.050*max(0.,s)+.5+.012*abs(s)*move;
 // Lift the carried launcher and its supporting arms together during a shot.
 float arm=(1.-smoothstep(.28,.32,point.y))*smoothstep(.025,.12,point.y)*max(smoothstep(.052,.092,point.z),smoothstep(.105,.175,abs(point.x)));
 float lift=pose.x*arm*.98;p.xy=rot(lift)*(p.xy-vec2(-.10,.69))+vec2(-.10,.69);n.xy=rot(lift)*n.xy;
 p.z-=pose.y*.034*smoothstep(.45,.9,p.y);
 }
 p.xz=rot(yaw)*p.xz;n.xz=rot(yaw)*n.xz;N=normalize(n);float scale=dog>.5?1.64:1.72;
 gl_Position=vec4(p.x*scale,(p.y-.065*p.z)*scale-.89,-p.z*.65,1.);}`;
 const fs=`precision mediump float;varying mediump vec2 st;varying mediump vec3 N,P;uniform sampler2D paint,rough;uniform vec3 light,sky;uniform vec4 finish;uniform float dog;
 void main(){vec3 n=normalize(N),base=texture2D(paint,st).rgb;float r=texture2D(rough,st).r;
 if(dog<.5 && finish.x>.5 && P.y<-.34){base=mix(vec3(.8,.1,.16),vec3(.96,.85,.64),step(.44,base.r));}
 if(dog<.5 && finish.z>.5 && P.y>.267 && P.y<.34 && P.z>.066 && length((P.xy-vec2(-.067,.305))*vec2(1.,1.65))<.03)base=vec3(.40,.22,.11);
 vec3 L=normalize(light);float diffuse=max(0.,dot(n,L)),rim=pow(1.-abs(n.z),3.);
 vec3 c=base*(.68+.41*diffuse+.07*n.y)*sky;
 c+=vec3(1.,.96,.86)*pow(max(dot(n,normalize(L+vec3(0.,.05,1.))),0.),mix(68.,11.,r))*(.04+.45*(1.-r));
 if(finish.y>.5)c+=rim*(finish.y>2.5?vec3(.9,.63,.07):finish.y>1.5?vec3(.15,.86,.25):vec3(.15,.54,.97));gl_FragColor=vec4(c,1.);}`;
 function init(){attempted=true;gl=tile.getContext('webgl',{alpha:true,depth:true,antialias:true,preserveDrawingBuffer:true});if(!gl)return;
  const pr=gl.createProgram();for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(type);gl.shaderSource(sh,text);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(pr,sh);gl.deleteShader(sh);}
  gl.bindAttribLocation(pr,0,'point');gl.bindAttribLocation(pr,1,'normal');gl.bindAttribLocation(pr,2,'uv');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);for(const k of ['motion','pose','extra','dog','yaw','light','sky','finish','paint','rough'])uniforms[k]=gl.getUniformLocation(pr,k);gl.uniform1i(uniforms.paint,0);gl.uniform1i(uniforms.rough,1);gl.enable(gl.DEPTH_TEST);for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);program=pr;
 }
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 function mesh(k){const imgs=['color','rough'].map(t=>document.getElementById(k+'-'+t));if(!imgs.every(i=>i&&i.naturalWidth))return null;
  const a=SculptLOD[k].map(bytes);function buffer(target,data){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
  const tex=imgs.map(img=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t;});return {v:buffer(gl.ARRAY_BUFFER,a[0]),i:buffer(gl.ELEMENT_ARRAY_BUFFER,a[1]),count:a[1].length/2,tex};}
 function render(k,o){try{if(!attempted)init();if(!program||gl.isContextLost())return null;const m=meshes[k]||(meshes[k]=mesh(k));if(!m)return null;
 gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.vertexAttribPointer(0,3,gl.SHORT,true,16,0);gl.vertexAttribPointer(1,3,gl.SHORT,true,16,6);gl.vertexAttribPointer(2,2,gl.SHORT,true,16,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);
 m.tex.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);});gl.uniform1f(uniforms.dog,+(k==='kika'));gl.uniform1f(uniforms.yaw,o.yaw);gl.uniform4f(uniforms.motion,o.phase,o.move,o.run||0,o.jump||0);gl.uniform4f(uniforms.pose,o.pose||0,o.secondary||0,o.aim||0,o.tail||0);gl.uniform4f(uniforms.extra,+!!o.longCatch,+!!o.climb,0,0);gl.uniform4f(uniforms.finish,+!!o.boots,o.aura||0,+!!o.jam,0);gl.uniform3f(uniforms.light,o.light??-.48,.77,.62);gl.uniform3fv(uniforms.sky,o.sky||[1,1,1]);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);return tile;
 }catch(e){program=null;console.warn('Sculpt renderer; using baked poses',e);return null;}}
 return {render,unavailable:()=>attempted&&(!program||gl.isContextLost())};
})();
