/* Normal-mapped, single-sprite renderer for the energy-character study.
   The packed normal/occlusion and motion fields are estimated from 2D art;
   this is a lightweight 2.5D approximation, not recovered 3D geometry. */
'use strict';
const EnergyLighting = (() => {
 const width = 384, height = 640;
 const output = document.createElement('canvas'); output.width = width; output.height = height;
 const surfaces = Array.from({length:3}, () => {
   const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
   return {canvas, ctx:canvas.getContext('2d')};
 });
 let gl = null, program = null, locations = null, textures = [], lastKey = '', error = '';
 let attempted = false, draws = 0;
 output.addEventListener('webglcontextlost',event=>{
   event.preventDefault();program=null;lastKey='';error='WebGL context lost';
 });
 output.addEventListener('webglcontextrestored',()=>{
   gl=null;program=null;locations=null;textures=[];lastKey='';error='';attempted=false;
 });
 function shader(type, source) {
   const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s) || 'shader compilation failed');
   return s;
 }
 function init() {
   if(attempted)return !!program;attempted=true;
   try {
     gl=output.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,
       premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
     if(!gl)throw Error('WebGL unavailable');
     const vertex=shader(gl.VERTEX_SHADER, `
       attribute vec2 a_position;
       varying vec2 v_uv;
       void main(){v_uv=a_position*.5+.5;gl_Position=vec4(a_position,0.0,1.0);}`);
     const fragment=shader(gl.FRAGMENT_SHADER, `
       precision mediump float;
       varying vec2 v_uv;
       uniform sampler2D u_color, u_material, u_flow;
       uniform vec3 u_sun, u_sky;
       uniform vec2 u_energyPoint;
       uniform float u_energy, u_fraction;
       void main(){
         vec2 motion=(texture2D(u_flow,v_uv).rg*255.0-128.0)*.25;
         vec2 uv=v_uv+vec2(motion.x/384.0,-motion.y/640.0)*u_fraction;
         vec4 albedo=texture2D(u_color,uv);
         if(albedo.a<.004){gl_FragColor=vec4(0.0);return;}
         vec3 matInfo=texture2D(u_material,uv).rgb;
         vec2 xy=(matInfo.rg*255.0-127.5)/127.5;
         vec3 normal=normalize(vec3(xy,sqrt(max(.04,1.0-dot(xy,xy)))));
         vec3 sun=normalize(u_sun);
         float diffuse=max(dot(normal,sun),0.0);
         float ao=mix(1.0,matInfo.b,.65);
         vec3 rgb=albedo.rgb*(.73*ao + .27*diffuse*u_sky);
         // Golden buckles and trims are shinier than cloth; dark warm hair
         // has a gentler highlight. This is a color-based material estimate.
         float gold=smoothstep(.10,.30,min(albedo.r,albedo.g)-albedo.b)
                    *smoothstep(.40,.68,albedo.g);
         float hair=smoothstep(.04,.20,albedo.r-albedo.g)
                    *(1.0-smoothstep(.38,.62,albedo.g))*.45;
         float range=max(max(albedo.r,albedo.g),albedo.b)-min(min(albedo.r,albedo.g),albedo.b);
         float silver=(1.0-smoothstep(.035,.14,range))*smoothstep(.35,.65,albedo.r)*.55;
         float metal=max(gold,silver);
         float spec=pow(max(dot(normal,normalize(sun+vec3(0.0,0.0,1.0))),0.0),22.0);
         rgb+=u_sky*spec*(.035+.20*metal+.08*hair);
         // Blue point light follows the active beam. It illuminates both the
         // face and clothes; it is deliberately subtle over the painted art.
         vec2 p=vec2(v_uv.x,1.0-v_uv.y);
         vec2 delta=(u_energyPoint-p)*vec2(1.25,1.0);
         float falloff=exp(-length(delta)*4.3);
         vec3 ray=normalize(vec3(delta.x,-delta.y,.38));
         float glow=u_energy*falloff*(.30+.36*max(dot(normal,ray),0.0));
         rgb+=vec3(.11,.48,.95)*glow*(.5+.5*albedo.rgb);
         rgb+=vec3(.26,.68,1.0)*u_energy*falloff*spec*(.06+.13*metal);
         gl_FragColor=vec4(clamp(rgb,0.0,1.0),albedo.a);
       }`);
     program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
     if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program) || 'shader link failed');
     gl.useProgram(program);
     const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
     const position=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(position);
     gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
     locations={sun:gl.getUniformLocation(program,'u_sun'),sky:gl.getUniformLocation(program,'u_sky'),
       energyPoint:gl.getUniformLocation(program,'u_energyPoint'),energy:gl.getUniformLocation(program,'u_energy'),
       fraction:gl.getUniformLocation(program,'u_fraction')};
     for(let i=0;i<3;i++){
       const texture=gl.createTexture();textures.push(texture);gl.activeTexture(gl.TEXTURE0+i);
       gl.bindTexture(gl.TEXTURE_2D,texture);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
       gl.uniform1i(gl.getUniformLocation(program,['u_color','u_material','u_flow'][i]),i);
     }
     gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
     return true;
   } catch(e) { error=String(e?.message || e);program=null;return false; }
 }
 function upload(state, frame, images) {
   const [x,y,w,h]=state.crop;
   for(let i=0;i<3;i++){
     const {ctx,canvas}=surfaces[i];ctx.clearRect(0,0,width,height);
     if(i){ctx.fillStyle='rgb(128,128,255)';ctx.fillRect(0,0,width,height);}
     const [cw,ch]=i?state.mapCell:[w,h],sx=(frame%4)*cw,sy=Math.floor(frame/4)*ch;
     ctx.drawImage(images[i],sx,sy,cw,ch,x,y,w,h);
     gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
   }
 }
 function render(name, frame, fraction, images, sun, sky, energyPoint, energy) {
   if(!init() || !images.every(im=>im && im.complete && im.naturalWidth))return null;
   try {
     const key=name+':'+frame;
     if(key!==lastKey){upload(energyMeta.states[name],frame,images);lastKey=key;}
     gl.viewport(0,0,width,height);gl.useProgram(program);
     gl.uniform3fv(locations.sun,sun);gl.uniform3fv(locations.sky,sky);
     gl.uniform2fv(locations.energyPoint,energyPoint);gl.uniform1f(locations.energy,energy);
     gl.uniform1f(locations.fraction,Math.max(0,Math.min(1,fraction)));
     gl.drawArrays(gl.TRIANGLE_STRIP,0,4);draws++;
     return output;
   } catch(e) {
     // file:// WebGL uploads can be forbidden by a browser's origin policy;
     // the game retains an unlit Canvas2D fallback instead of crashing.
     error=String(e?.message || e);program=null;return null;
   }
 }
 return {render,info:()=>({available:!!program,attempted,error,draws})};
})();
