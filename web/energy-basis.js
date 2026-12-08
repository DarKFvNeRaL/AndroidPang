/* tweak4 (user): Basis Universal textures for Marcos's WebGL lighting.
   tools/build_hero_basis.mjs bakes, for every frame of the full (GPU) set,
   exactly the 192x320 colour and material textures that EnergyLighting's
   upload() used to build on a 2D canvas, and stores each state as one KTX2
   (UASTC LDR 4x4, Zstandard) texture array. Here the official Basis
   transcoder turns every frame into the GPU's own block format (ASTC 4x4,
   else ETC2, BC7 or BC3) ONCE, during the briefing warm-up, and keeps it
   resident as a compressed texture. A frame change in play is then a texture
   bind: no drawImage into a staging canvas and no 2 x 245 KB upload.
   Without a supported format, a GPU lighting context or the data, nothing
   changes: the lighting keeps its original per-frame upload path. */
'use strict';
const EnergyBasis=(()=>{
 const W=192,H=320,BUILD_UNIT=3;
 let gl=null,format=null,transcoder=null,loading=null,loadOk=null,failure='',built=0;
 const states=new Map(),jobs=new Map(),broken=new Set(),NO=Promise.resolve(false),YES=Promise.resolve(true);
 function pickFormat(g){
   const astc=g.getExtension('WEBGL_compressed_texture_astc');
   if(astc&&(!astc.getSupportedProfiles||astc.getSupportedProfiles().includes('ldr')))
     return {basis:10,gl:astc.COMPRESSED_RGBA_ASTC_4x4_KHR,name:'ASTC 4x4'};
   const etc=g.getExtension('WEBGL_compressed_texture_etc');
   if(etc)return {basis:1,gl:etc.COMPRESSED_RGBA8_ETC2_EAC,name:'ETC2 RGBA'};
   const bptc=g.getExtension('EXT_texture_compression_bptc');
   if(bptc)return {basis:6,gl:bptc.COMPRESSED_RGBA_BPTC_UNORM_EXT,name:'BC7'};
   const s3tc=g.getExtension('WEBGL_compressed_texture_s3tc');
   if(s3tc)return {basis:3,gl:s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT,name:'BC3'};
   return null;
 }
 // Called by EnergyLighting whenever its GPU program is (re)created.
 function attach(context){
   if(context!==gl){states.clear();jobs.clear();broken.clear();built=0;}
   gl=context;format=null;
   try{format=pickFormat(gl);}catch{format=null;}
   if(!format)failure='no compressed texture format';
 }
 // Context loss destroys every texture; the next attach() rebuilds lazily.
 function lost(){states.clear();jobs.clear();broken.clear();built=0;gl=null;}
 const scripts=new Map();
 function script(id){
   if(scripts.has(id))return scripts.get(id);
   const el=document.getElementById(id),src=el&&el.dataset.src;
   if(!src)return Promise.reject(new Error('missing '+id));
   const job=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('failed '+id));document.head.append(s);});
   scripts.set(id,job);return job;
 }
 function bytes(b64){const s=atob(b64),out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;}
 // Load the transcoder once (wasm embedded as base64: the APK runs from
 // file://, where a separate .wasm cannot be fetched). Resolves false when anything is missing.
 function load(){
   if(loading)return loading;
   loading=script('basis-transcoder-src')
     .then(()=>{const wasm=bytes(window.BASIS_TRANSCODER_WASM);
       // This Emscripten build only fetches its .wasm by URL; hand it the
       // embedded bytes through the standard instantiateWasm hook instead.
       return BASIS({instantiateWasm:(imports,done)=>{WebAssembly.instantiate(wasm,imports).then(r=>done(r.instance));return {};}});})
     .then(m=>{m.initializeBasis();transcoder=m;window.BASIS_TRANSCODER_WASM=null;return loadOk=true;})
     .catch(e=>{failure=String(e?.message||e);return loadOk=false;});
   return loading;
 }
 const yieldFrame=()=>new Promise(r=>setTimeout(r,0));
 // Transcode one state's frames into resident compressed textures, a few
 // layers per task so the briefing map keeps animating.
 // Each state's data is its own script (assets/hero-basis-<state>.js), loaded
 // just before its transcode and released once the textures are resident.
 async function build(name){
   await script('hero-basis-'+name+'-src');
   const data=window.HERO_BASIS&&window.HERO_BASIS[name],context=gl,fmt=format;
   if(!data||!context||!fmt||!transcoder)return false;
   const maps=[];
   for(const key of ['color','material']){
     const file=new transcoder.KTX2File(bytes(data[key]));
     try{
       if(!file.isValid()||file.getWidth()!==W||file.getHeight()!==H||!file.startTranscoding())throw new Error('bad KTX2 '+name+' '+key);
       const layers=Math.max(1,file.getLayers()),list=[];
       for(let l=0;l<layers;l++){
         if(context!==gl)return false; // context lost or replaced meanwhile
         const out=new Uint8Array(file.getImageTranscodedSizeInBytes(0,l,0,fmt.basis));
         if(!file.transcodeImage(out,0,l,0,fmt.basis,0,-1,-1))throw new Error('transcode '+name+' '+key+' '+l);
         const tex=context.createTexture();context.activeTexture(context.TEXTURE0+BUILD_UNIT);context.bindTexture(context.TEXTURE_2D,tex);
         context.texParameteri(context.TEXTURE_2D,context.TEXTURE_WRAP_S,context.CLAMP_TO_EDGE);
         context.texParameteri(context.TEXTURE_2D,context.TEXTURE_WRAP_T,context.CLAMP_TO_EDGE);
         // Drawn 1:1, so no mipmaps (they would only cost memory).
         context.texParameteri(context.TEXTURE_2D,context.TEXTURE_MIN_FILTER,context.LINEAR);
         context.texParameteri(context.TEXTURE_2D,context.TEXTURE_MAG_FILTER,context.LINEAR);
         context.compressedTexImage2D(context.TEXTURE_2D,0,fmt.gl,W,H,0,out);
         list.push(tex);
         if(l%6===5)await yieldFrame();
       }
       maps.push(list);
     }finally{file.close();file.delete();}
   }
   if(context!==gl||maps[0].length!==maps[1].length)return false;
   if(context.getError()!==context.NO_ERROR){failure='GL error while uploading '+name;return false;}
   states.set(name,maps);built+=maps[0].length*2;window.HERO_BASIS[name]=null;return true;
 }
 // Warm-up entry point: resolves once `name` is resident (or unavailable).
 // Cheap to call every frame: no work or allocation once settled.
 function prepare(name){
   if(!gl||!format||loadOk===false||broken.has(name))return NO;
   if(states.has(name))return YES;
   if(!jobs.has(name))jobs.set(name,load().then(ok=>ok&&build(name)).catch(e=>{failure=String(e?.message||e);return false;})
     .then(ok=>{jobs.delete(name);if(!ok&&gl)broken.add(name);return ok;}));
   return jobs.get(name);
 }
 // [color, material] textures for a frame, or null (use the upload path).
 function textures(name,frame){
   const maps=states.get(name);if(!maps)return null;
   const c=maps[0][frame],m=maps[1][frame];return c&&m?[c,m]:null;
 }
 return {attach,lost,prepare,textures,load,
   info:()=>({format:format&&format.name,loaded:!!transcoder,states:[...states.keys()],textures:built,failure})};
})();
