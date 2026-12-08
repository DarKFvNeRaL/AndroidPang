/* Normal-mapped, single-sprite renderer for the energy-character study.
   The packed normal/occlusion and motion fields are estimated from 2D art;
   this is a lightweight 2.5D approximation, not recovered 3D geometry. */
'use strict';
const EnergyLighting = (() => {
 // Both atlas variants ship at half the logical density (the user-approved
 // 720p art pass), so the lighting canvas is one 192x320 cell: the hero
 // paints ~140 px tall on a 720p buffer and ~210 px at the Full HD cap, so
 // a larger canvas only multiplied upload, shading and composite cost for
 // pixels the final draw threw away. Every per-frame texSubImage2D now
 // moves ~0.25 MB instead of ~1 MB.
 const width=192,height=320;
 const output=document.createElement('canvas');output.width=width;output.height=height;
 const surfaces=Array.from({length:3},()=>{
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   return {canvas,ctx:canvas.getContext('2d')};
 });
 let gl=null,program=null,locations=null,textures=[],lastKey='',lastFlowKey='',lastRender='';
 const lastParams=new Float64Array(16).fill(NaN);
 let attempted=false,draws=0,error='',renderer='',software=null,softwareError='',softwareDisabled=false;
 output.addEventListener('webglcontextlost',event=>{
   event.preventDefault();program=null;lastKey=lastFlowKey=lastRender='';lastParams.fill(NaN);
   if(typeof EnergyBasis!=='undefined')EnergyBasis.lost();
   error=software?'WebGL context lost; software lighting remains active':'WebGL context lost';
 });
 output.addEventListener('webglcontextrestored',()=>{
   program=null;locations=null;textures=[];lastKey=lastFlowKey=lastRender='';lastParams.fill(NaN);error='';
   if(!software){gl=null;attempted=false;}
 });
 function shader(type,source){
   const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader compilation failed');
   return s;
 }
 function initProgram(){
   if(!gl||gl.isContextLost()){error='WebGL context unavailable';return false;}
   try{
     const vertex=shader(gl.VERTEX_SHADER, `
       attribute vec2 a_position;
       varying vec2 v_uv;
       void main(){v_uv=a_position*.5+.5;gl_Position=vec4(a_position,0.0,1.0);}`);
     const fragment=shader(gl.FRAGMENT_SHADER, `
       precision mediump float;
       varying vec2 v_uv;
       uniform sampler2D u_color, u_material, u_flow;
       uniform vec3 u_sun, u_half, u_sky;
       uniform vec2 u_energyPoint;
       uniform vec3 u_energyGlow, u_energyGlint;
       uniform float u_energy, u_fraction;
       void main(){
         vec2 uv=v_uv;
         if(u_fraction>0.0){
           vec2 motion=(texture2D(u_flow,v_uv).rg*255.0-128.0)*.25;
           uv+=vec2(motion.x/384.0,-motion.y/640.0)*u_fraction;
         }
         vec4 albedo=texture2D(u_color,uv);
         if(albedo.a<.004){gl_FragColor=vec4(0.0);return;}
         vec3 matInfo=texture2D(u_material,uv).rgb;
         vec2 xy=(matInfo.rg*255.0-127.5)/127.5;
         vec3 normal=normalize(vec3(xy,sqrt(max(.04,1.0-dot(xy,xy)))));
         float diffuse=max(dot(normal,u_sun),0.0);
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
         float spec=pow(max(dot(normal,u_half),0.0),22.0);
         rgb+=u_sky*spec*(.035+.22*metal+.08*hair);
         // A soft rim keyed off the sun side lifts the silhouette from the
         // background, approximating back-scatter around the painted edge.
         float rim=pow(1.0-normal.z,2.4)*max(dot(normal.xy,u_sun.xy),0.0);
         rgb+=u_sky*rim*.14;
         // No per-pixel point-light math is needed when no beam is active.
         if(u_energy!=0.0){
           vec2 p=vec2(v_uv.x,1.0-v_uv.y);
           vec2 delta=(u_energyPoint-p)*vec2(1.25,1.0);
           float falloff=exp(-length(delta)*4.3);
           vec3 ray=normalize(vec3(delta.x,-delta.y,.38));
           float glow=u_energy*falloff*(.30+.36*max(dot(normal,ray),0.0));
           rgb+=u_energyGlow*glow*(.5+.5*albedo.rgb);
           rgb+=u_energyGlint*u_energy*falloff*spec*(.06+.13*metal);
         }
         gl_FragColor=vec4(clamp(rgb,0.0,1.0),albedo.a);
       }`);
     program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
     gl.deleteShader(vertex);gl.deleteShader(fragment);
     if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'shader link failed');
     gl.useProgram(program);
     const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
     const position=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(position);
     gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
     locations={sun:gl.getUniformLocation(program,'u_sun'),half:gl.getUniformLocation(program,'u_half'),
       sky:gl.getUniformLocation(program,'u_sky'),energyPoint:gl.getUniformLocation(program,'u_energyPoint'),
       energyGlow:gl.getUniformLocation(program,'u_energyGlow'),energyGlint:gl.getUniformLocation(program,'u_energyGlint'),
       energy:gl.getUniformLocation(program,'u_energy'),fraction:gl.getUniformLocation(program,'u_fraction')};
     textures=[];
     for(let i=0;i<3;i++){
       const texture=gl.createTexture();textures.push(texture);gl.activeTexture(gl.TEXTURE0+i);
       gl.bindTexture(gl.TEXTURE_2D,texture);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
       // Allocate each texture once; frame changes update its existing storage.
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
       gl.uniform1i(gl.getUniformLocation(program,['u_color','u_material','u_flow'][i]),i);
     }
     gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
     lastKey=lastFlowKey=lastRender='';lastParams.fill(NaN);error='';
     if(typeof EnergyBasis!=='undefined')EnergyBasis.attach(gl);
     return true;
   }catch(e){error=String(e?.message||e);program=null;return false;}
 }
 function init(){
   if(attempted)return !!program||!!software;attempted=true;
   try{
     gl=output.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,
       premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
     if(!gl)throw Error('WebGL unavailable');
     const debug=gl.getExtension('WEBGL_debug_renderer_info');
     renderer=String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');
     // GPU-backed devices keep the WebGL shader. Software WebGL can stall for
     // hundreds of milliseconds when its changing canvas is copied into the
     // game canvas; an equivalent full-resolution worker avoids that transfer.
     if(!softwareDisabled&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(renderer)&&
        typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
       try{
         software=makeEnergySoftwareRenderer(reason=>{
           software=null;softwareDisabled=true;softwareError=reason;
           // If a browser forbids Blob workers or bitmap transfer, retain the
           // original WebGL path; a failed WebGL path still has the 2D fallback.
           initProgram();
         });
         return true;
       }catch(e){softwareDisabled=true;softwareError=String(e?.message||e);}
     }
     return initProgram();
   }catch(e){error=String(e?.message||e);program=null;return false;}
 }
 function upload(state,frame,images,i){
   const scale=state.scale||1,columns=state.columns||4,density=width/384;
   const [x,y,w,h]=state.crop,{ctx,canvas}=surfaces[i];ctx.clearRect(0,0,width,height);
   if(i){ctx.fillStyle='rgb(128,128,255)';ctx.fillRect(0,0,width,height);}
   // Normalize whichever variant arrives to the canvas density, so the
   // shader can also light the half-density art right after a backend
   // failover while the full set is still decoding. The nearest-neighbour
   // stretch keeps every source pixel exact for the software-parity tests.
   ctx.imageSmoothingEnabled=scale===density;
   const [cw,ch]=i?state.mapCell:[w*scale,h*scale],sx=(frame%columns)*cw,sy=Math.floor(frame/columns)*ch;
   // Crop origins can be odd in logical units; round the destination to the
   // same integer texel the software worker uses, instead of smearing the
   // atlas across a half-pixel seam.
   ctx.drawImage(images[i],sx,sy,cw,ch,Math.round(x*density),Math.round(y*density),
     Math.round(w*density),Math.round(h*density));
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
 }
 const defaultTint=[[.95,.22,.10],[1.0,.52,.30]];
 function render(name,frame,fraction,images,sun,sky,energyPoint,energy,tint){
   if(!init()||!images.every(im=>im&&im.complete&&im.naturalWidth))return null;
   fraction=Math.max(0,Math.min(1,fraction));
   const state=energyMeta.states[name];if(!state)return null;
   if(software){
     // The worker shades the logical-density `-low` variant only; a larger
     // scale would mean the caller has not switched variants this frame.
     if((state.scale||1)>1)return null;
     return software.render(name,frame,fraction,images,sun,sky,energyPoint,energy,tint||defaultTint);
   }
   const [glow,glint]=tint||defaultTint;
   try{
     const key=name+':'+frame;
     // Allocation-free change detection: the draw loop calls this every
     // frame, and building a joined signature string churned the GC.
     const p=lastParams;
     let same=key===lastRender&&p[0]===fraction&&p[13]===energy;
     for(let i=0;same&&i<3;i++)same=p[1+i]===sun[i]&&p[4+i]===sky[i]&&p[7+i]===glow[i]&&p[10+i]===glint[i];
     if(same&&p[14]===energyPoint[0]&&p[15]===energyPoint[1])return output;
     p[0]=fraction;p[13]=energy;p[14]=energyPoint[0];p[15]=energyPoint[1];
     for(let i=0;i<3;i++){p[1+i]=sun[i];p[4+i]=sky[i];p[7+i]=glow[i];p[10+i]=glint[i];}
     if(key!==lastKey){
       // tweak4: resident Basis textures replace the staging-canvas upload.
       const basis=typeof EnergyBasis!=='undefined'?EnergyBasis.textures(name,frame):null;
       if(basis){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,basis[0]);
         gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,basis[1]);}
       else{upload(state,frame,images,0);upload(state,frame,images,1);
         if(typeof EnergyBasis!=='undefined')EnergyBasis.prepare(name);}
       lastKey=key;}
     if(fraction>0&&key!==lastFlowKey){upload(state,frame,images,2);lastFlowKey=key;}
     const inv=1/Math.hypot(...sun),sx=sun[0]*inv,sy=sun[1]*inv,sz=sun[2]*inv,
           half=1/Math.hypot(sx,sy,sz+1);
     gl.viewport(0,0,width,height);gl.useProgram(program);
     gl.uniform3f(locations.sun,sx,sy,sz);gl.uniform3f(locations.half,sx*half,sy*half,(sz+1)*half);
     gl.uniform3fv(locations.sky,sky);gl.uniform2fv(locations.energyPoint,energyPoint);
     gl.uniform3fv(locations.energyGlow,glow);gl.uniform3fv(locations.energyGlint,glint);
     gl.uniform1f(locations.energy,energy);gl.uniform1f(locations.fraction,fraction);
     gl.drawArrays(gl.TRIANGLE_STRIP,0,4);draws++;lastRender=key;return output;
   }catch(e){
     // file:// WebGL uploads can be forbidden by a browser's origin policy;
     // the game retains an unlit Canvas2D fallback instead of crashing.
     error=String(e?.message||e);program=null;return null;
   }
 }
 function prefetch(name,images){
   if(!init()||!software||!images.every(im=>im&&im.complete&&im.naturalWidth))return Promise.resolve(false);
   if((energyMeta.states[name]?.scale||1)>1)return Promise.resolve(false);
   return software.prefetch(name,images);
 }
 // Deciding the backend early lets callers pick the matching art variant
 // before any decode or warmup begins.
 function probe(){return init();}
 function softwareActive(){return !!software;}
 // The GPU shader (not the software worker) is active: Basis textures apply.
 function gpuActive(){return !!program&&!software;}
 return {render,prefetch,probe,softwareActive,gpuActive,
   info:()=>({available:!!program||!!software,attempted,error,draws,renderer,
   backend:software?'software-worker':program?'webgl':'unavailable',softwareError,software:software?.info()||null})};
})();
