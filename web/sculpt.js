'use strict';
// Hero and Kika sculpts share one small depth buffer and one 512px tile.
// 12 columns x 4 rows of baked atlas frames per actor (tools/bake_sculpt_poses.mjs).
const sculptFrames={hero:544,kika:176};
const Sculpt = (() => {
 const tile=document.createElement('canvas');tile.width=512;tile.height=512;
 let gl,attempted=false,program;const uniforms={},meshes={};
 const vs=`attribute vec3 point,normal;attribute vec2 uv;
 uniform vec4 motion,pose,extra,action;uniform float dog;uniform float yaw;varying vec2 st;varying vec3 N,P;
 mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
 void main(){vec3 p=point,n=normal;st=uv;P=p;float phase=motion.x,move=motion.y,run=motion.z,jump=motion.w;
 if(dog>.5){
 // Quadruped gait. The old code gave every limb its own sine of the SAME
 // phase, so the two forelegs swung together and the two hindlegs swung
 // together -- a rabbit hop, not a dog. Measured footfall order for a trot is
 // diagonal pairs half a cycle apart (left fore with right hind, then the
 // other diagonal); the gallop a dog actually uses at speed is the rotary
 // gallop, where the limbs land in the order left-hind, right-hind,
 // right-fore, left-fore, i.e. hind pair ~quarter, fore pair ~quarter, and
 // the two pairs about half a cycle apart. Both are built from the same four
 // per-limb phase offsets below and blended by the run flag.
 float front=smoothstep(-.13,.06,p.z),side=step(0.,p.x),leg=1.-smoothstep(-.20,-.025,p.y);
 float sf=side*2.-1.;                                  // -1 left, +1 right
 // Trot: diagonal pairs. LH and RF at 0, RH and LF at half a cycle.
 float trotPhase=phase+3.14159*(front+sf*.5);
 // Rotary gallop: LH 0, RH .25, RF .5, LF .75 of the cycle (as a transposed
 // version for the other lead). front/side pick the limb.
 // Hind pair a quarter cycle apart, fore pair a quarter apart, the two
 // pairs half a cycle apart: LH 0, RH .25, RF .5, LF .75.
 float gallopQuarter=mix(.125*(sf+1.),.5+.125*(1.-sf),front);
 float gallopPhase=phase+gallopQuarter*6.283185;
 float limb=sin(mix(trotPhase,gallopPhase,run));
 // A gallop also has a suspension phase: the body rises when no limb is
 // loaded, which is what gives the bounding look.
 float swing=leg*(mix(.42,.70,run)*move*limb-jump*(2.*front-1.)*.97*extra.x);
 p.yz=rot(swing)*(p.yz-vec2(-.07,0.))+vec2(-.07,0.);n.yz=rot(swing)*n.yz;
 // The spine arches at twice the stride rate in a gallop: gathered at
 // mid-suspension, extended as the forelimbs reach. Dogs flex the lumbar
 // region, so the chest and hips counter-rotate against each other.
 float spinal=front*2.-1.;                          // +1 rear, -1 front
 float arch=spinal*(.010+.026*run)*move*cos(phase*2.);
 p.y+=arch;
 // Rear limbs fold under the body when they are not carrying weight, so the
 // hock lifts higher than the fore paw. Add a per-limb knee tuck on the
 // forward half of the swing.
 float tuck=max(0.,limb)*leg*(1.-front)*(.030+.040*run)*move*pow(1.-front,1.5);
 p.y-=tuck;
 float tail=smoothstep(.23,.42,-point.z)*smoothstep(-.05,.13,point.y);p.x+=tail*sin(pose.w)*.09;
 // Sitting. The old code only nudged the rump down and swung the hind paws
 // backwards, so she hovered with her bottom in the air and her back legs
 // splayed like a frog. A sitting dog folds the stifle and hock so the paw
 // tucks under the hip, then rocks the pelvis back until the rump itself
 // rests on the ground, with the forelegs straight and vertical.
 float head=smoothstep(.12,.35,point.z)*smoothstep(-.08,.19,point.y);float tilt=-pose.z*head;
 p.yz=rot(tilt)*(p.yz-vec2(.06,.22))+vec2(.06,.22);n.yz=rot(tilt)*n.yz;
 p.y-=pose.y*.039*smoothstep(.36,.48,point.z)*(1.-smoothstep(.23,.275,point.y));
 vec2 hinge=vec2(-.120,-.020);
 // Sitting. A seated dog keeps chest and forelegs where they were and drops
 // the rump: the topline slopes from a high head down to a rump resting on
 // the floor, with the hind leg folded forward under the hip. Rotating the
 // whole body about the forepaws tipped the head down too and read as a
 // crouch, so only the rear of the torso rotates, about a hinge just behind
 // the last rib. The old code just nudged the rump down and swung the hind
 // paws backwards, which left her hovering with her back legs splayed.
 float sitA=pose.x;
 if(sitA>0.){
   float GROUND=-.434;
   // Sitting, per the reference: the back stays nearly vertical, so the *rump*
   // travels down and forward (a translation) rather than the spine tipping
   // back. Rocking the whole rear about a hinge -- what this did before -- put
   // her shoulder blades on the floor and left only her chest standing.
   float rear=smoothstep(.12,-.12,p.z);
   float drop=.110*sitA,come=.070*sitA;
   p.y-=rear*drop;p.z+=rear*come;
   // A small residual tilt so the topline is not a ruler.
   float pitch=.16*sitA;
   p.yz=rot(-rear*pitch)*(p.yz-hinge)+hinge;n.yz=rot(-rear*pitch)*n.yz;
   // Hind leg, folded in a Z the way a sitting dog's is: thigh swings forward
   // and up against the body, then the shank turns back down so the hock rests
   // on the floor beside her hip and the paw points forward under her chest.
   // A ramp over the limb, never a thin band: a band tears away from its own
   // neighbours and reads as a flat blade.
   float limb=smoothstep(-.12,-.34,p.y)*(1.-smoothstep(-.06,.06,p.z))*(1.-smoothstep(.24,.36,-p.z));
   float thighA=-1.45*limb*sitA;
   vec2 hip=vec2(-.175,-.215);
   p.yz=rot(thighA)*(p.yz-hip)+hip;n.yz=rot(thighA)*n.yz;
   float shankA=.62*limb*smoothstep(-.26,-.38,p.y)*sitA;
   vec2 kneeNow=hip+rot(-1.05*sitA)*(vec2(-.290,-.320)-hip);
   p.yz=rot(shankA)*(p.yz-kneeNow)+kneeNow;n.yz=rot(shankA)*n.yz;
   // Nothing behind the shoulders may sink through the quay. The fore paws
   // keep their own contact, so the clamp starts behind the ribcage.
   float seat=smoothstep(.02,-.14,p.z);
   p.y=max(p.y,GROUND+0.016)*seat+p.y*(1.-seat);
 }
 p.y+=.435+move*(.009+.016*run)*abs(sin(phase));
 }else{
 // Bind-space hip, knee and ankle pivots. Bend the shin about the knee,
 // then rotate the entire limb about the hip. Counter-rotate the boot so
 // a planted sole stays flat, rather than shearing it along the stride.
 float side=step(-.021,point.x),offset=mix(-.077,-.009,side);
 vec2 hip=vec2(-.045,-.013),knee=vec2(-.244,offset+.034),ankle=vec2(-.405,offset);
 float leg=1.-smoothstep(-.09,-.025,point.y),shin=1.-smoothstep(-.28,-.217,point.y),foot=1.-smoothstep(-.413,-.381,point.y);
 float cycle=fract(phase/6.283185+side*.5),sw=clamp((cycle-.57)/.43,0.,1.),arc=sin(sw*3.14159);
 float stride=cycle<.57?1.-2.*cycle/.57:-cos(sw*3.14159);
 // Weight passes onto the planted side; the pelvis lifts at midstance
 // and drops as the other heel accepts weight. Feed that into the leg solve.
 // Real gait straightens the knee at heel strike and again at toe-off, and
 // flexes through stance to absorb the load (0 deg -> ~25 deg -> 0 deg). The
 // pelvis height is therefore referenced to the extended leg: lowering the
 // hip for the whole cycle would leave a permanent crouch, which is what made
 // the walk read as damaged rather than as a stride.
 float walk=move*(1.-extra.y)*(1.-action.z),load=cos(phase*2.-.42);
 float rootY=(0.0+.010*load)*walk;
 // Stance and swing are not the same shape in the reference: contact reaches
 // furthest, the down beat is short, passing brings the free foot under the
 // hip, toe-off drives it back. A longer stance reach plus a small hip drop on
 // the loaded beat is what makes the eight frames read as
 // contact/down/passing/up instead of a smooth sine shuffle.
 float stance=step(.57,cycle);                      // 1 while the boot is planted
 float reach=stride*.17*move,toeLift=arc*arc*.075*move;
 float down=.360+rootY-toeLift-.006*stance*(1.-stride*stride);
 float l=clamp(length(vec2(down,reach)),.07,.360),bend=acos(clamp((l*l-.20*.20-.16*.16)/(.064),-1.,1.));
 float thigh=-atan(reach,down)-atan(.16*sin(bend),.20+.16*cos(bend));
 thigh*=move;bend*=move;
 // Climb: the knee has to fold enough to lift the boot clear of the next rung
 // and then straighten onto it. Rung pitch is 23px and the hip-to-ankle limb is
 // .36 in bind units, so a 23px step is ~78% of the limb -- the knee needs a
 // deep fold, not the shallow shuffle it had. Each leg runs its own half-cycle
 // so one lifts while the other bears weight.
 float climbSwing=sin(phase+side*3.14159);
 thigh=mix(thigh,-.58-.78*climbSwing,extra.y);
 bend=mix(bend,1.05+.62*climbSwing,extra.y);
 thigh=mix(thigh,(side-.55)*.95,action.z);bend=mix(bend,.55+.19*side,action.z);
 float mantle=action.x,top=action.y,press=sin(top*3.14159);
 float lead=sin(3.14159*clamp((top-side*.28)/.72,0.,1.));
 thigh=mix(thigh,-.44*(1.-top)-1.15*lead,mantle);bend=mix(bend,.64*(1.-top)+1.47*lead,mantle);
 // Bring the wide bind stance underneath the hips and toe both boots forward.
 float align=(side-.5)*.64*foot;vec2 pivot=vec2(mix(-.182,.145,side),offset);
 p.xz=rot(align)*(p.xz-pivot)+pivot;n.xz=rot(align)*n.xz;
 p.x-=(side-.5)*.18*leg*(1.-smoothstep(-.41,-.07,point.y));
 float climbLift=extra.y*(.040+.038*climbSwing);
 float roll=-(thigh+bend)+move*(arc*.17-.05*stride);
 p.yz=ankle+rot(foot*roll)*(p.yz-ankle);p.y+=climbLift*foot;p.yz=knee+rot(shin*bend)*(p.yz-knee);p.yz=hip+rot(leg*thigh)*(p.yz-hip);n.yz=rot(foot*roll+shin*bend+leg*thigh)*n.yz;
 float hipW=smoothstep(-.40,-.08,point.y),upper=smoothstep(-.035,.22,point.y),head=smoothstep(.25,.36,point.y);
 // Neck band: full authority above the throat, none at the shoulders. The head
 // keeps its own attitude without dragging the collar or the launcher arms.
 float headBase=smoothstep(.30,.375,point.y);
 // Whole-body locomotion. A character running with a weapon carried in both
 // hands cannot swing the arms, so the gait is carried by everything else:
 // the pelvis and ribcage counter-rotate against the stride, the trunk leans
 // into the run instead of standing upright, the chest pitches and rolls, and
 // the shoulders shrug on the drive. Applied here, before the yaw, so it reads
 // as the body driving the legs rather than the legs churning under a statue.
 float gait=move*(1.-extra.y)*(1.-action.z)*(1.-action.x);
 float swingPhase=cos(phase);                  // +1 = right leg forward
 float trunk=upper*(1.-.55*head);
 // Counter-rotation: shoulders lead the pelvis, as in a real contralateral gait.
 p.xz=rot(trunk*(-.040*swingPhase))*p.xz; n.xz=rot(trunk*(-.040*swingPhase))*n.xz;
 // Forward lean, deeper when running. A positive rotation here tips the top of
 // the body towards +z, which is the direction he faces; the old negative sign
 // leaned him backwards, and because the pivot was the body origin it also
 // dragged his boots back with it. Rotate about the ankles so the feet stay
 // planted and only the body above them leans.
  // The reference sheet asks for a SLIGHT forward lean for momentum, held at a
 // constant angle, not a lean that deepens with speed. Kept shallow so the
 // boots stay under the hips and the launcher stays level.
 float leanRun=gait*(.085+.030*run);
 vec2 sole=vec2(-.408,0.0);
 p.yz=rot(leanRun*upper)*(p.yz-sole)+sole; n.yz=rot(leanRun*upper)*n.yz;
 // Chest pitch at twice stride frequency, and a small roll onto the stance leg.
 float chestPitch=trunk*gait*(.011*run+.006)*cos(phase*2.-.9);
 p.yz=rot(chestPitch)*(p.yz-vec2(.0,.16))+vec2(.0,.16); n.yz=rot(chestPitch)*n.yz;
 float rollBody=trunk*gait*(.013+.010*run)*cos(phase-.44);
 p.xy=rot(rollBody)*(p.xy-vec2(-.025,-.045))+vec2(-.025,-.045); n.xy=rot(rollBody)*n.xy;
 // Shoulder shrug: the arm carrying the weapon lifts slightly on the drive.
 p.y+=trunk*gait*(.002+.003*run)*cos(phase*2.);
 // Vertical bob: twice per stride, the whole body rises over the planted leg.
 // Without it the figure glides and the leg cycle looks like skating. The
 // reference's own frames rise and fall by roughly a boot height between the
 // down and up beats.
 float bobY=gait*(.010+.005*run)*cos(phase*2.);
 p.y+=bobY;
 // Waist. The belt line was effectively rigid: the pelvis turned under a trunk
 // that turned on its own, with a fixed seam between them. Realising the waist
 // needs a continuous twist across it, the pelvis leading and the ribcage
 // catching up out of phase, so the hips and shoulders never lock together.
 float waistBand=smoothstep(-.30,-.02,point.y)*(1.-upper);
 float waistTwist=waistBand*gait*(.085+.055*run)*sin(phase-.62);
 p.xz=rot(waistTwist)*p.xz; n.xz=rot(waistTwist)*n.xz;
 // The belt also drops and lifts slightly as the stride compresses through it.
 float waistDip=waistBand*gait*(.006+.005*run)*cos(phase*2.-.35);
 p.y+=waistDip;
 // Head up, eyes forward. Three things tip the head while he runs: the forward
 // lean, the twice-per-stride chest pitch and the roll onto the stance leg.
 // Cancelling only the lean left the chest pitch -- re-added every frame -- to
 // drop his chin on the down beat, so he read as looking at the quay. Cancel
 // all three inside the neck band, about a pivot at the base of the neck rather
 // than the shoulder line: pivoting at the shoulders swung the neck and chin
 // through a wide arc, so the head's angle grew with the body's movement.
 // Measured, not reasoned: rendering the idle pose across a range of head
 // angles shows a POSITIVE angle lifting the chin and a negative one burying
 // it. Earlier attempts used a "backward tilt" comment as if it were
 // authority and went the wrong way twice. The lean, chest pitch and roll are
 // therefore cancelled with a negative angle, and the bias keeps the eyes
 // level in the standing, shooting and running poses.
 // A rigid head turns as ONE piece: every vertex above the neck takes the same
 // angle. Weighting it by the head mask scaled the rotation with height -- 0 at
 // the jaw, 1 at the crown -- which sheared the skull instead of turning it and
 // never moved the face. That is why no value of the bias lifted his chin.
 float neck=headBase*(-(leanRun+chestPitch+rollBody*.9)*gait+.30);
 float headKeep=neck;
 p.yz=rot(headKeep)*(p.yz-vec2(.0,.335))+vec2(.0,.335); n.yz=rot(headKeep)*n.yz;
 float shift=sin(phase-.44)*walk,rollHip=.083*shift,turnHip=.18*cos(phase-.16)*walk;
 float counter=mix(turnHip,-.165*cos(phase-.36)*walk,upper)*(1.-.58*head);
 p.xz=rot(counter*hipW)*p.xz;n.xz=rot(counter*hipW)*n.xz;
 float bank=rollHip*hipW*(1.-1.45*upper);vec2 belt=vec2(-.025,-.045);
 p.xy=belt+rot(bank)*(p.xy-belt);n.xy=rot(bank)*n.xy;p.x+=.027*shift*hipW*(1.-.42*head);
 // Narrow the lower body. The bind model's hips and thighs are noticeably
 // broader than its shoulders, so at gameplay scale the figure reads
 // bottom-heavy. Squash the lateral axis below the waist by 10%, easing in
 // so the waist itself is untouched and no seam appears at the belt, and
 // restore the leg length taken out by the squash so the stance does not
 // shorten with it.
 float waist=smoothstep(-.10,-.30,point.y);
 p.x*=1.-.10*waist;
 p.y+=(.465-point.y)*.008*waist;
 n.x*=.90;
 // Push over the planted palms, then unload the trailing leg through the hatch.
 float lean=mantle*press*.33*smoothstep(-.16,.18,point.y);
 p.yz=rot(lean)*p.yz;n.yz=rot(lean)*n.yz;p.y+=.5+rootY-.047*mantle*press;
 // Separate the crown's original tapered locks without scaling the face.
 vec3 delta=point-vec3(-.056,.377,-.025);float lock=smoothstep(.058,.14,length(delta))*smoothstep(.324,.395,point.y);
 p.xyz+=delta*vec3(.25,.48,.19)*lock;
 // Lift the carried launcher and its supporting arms together during a shot.
 float arm=(1.-smoothstep(.28,.32,point.y))*smoothstep(.025,.12,point.y)*max(smoothstep(.052,.092,point.z),smoothstep(.105,.175,abs(point.x)));
 float lift=pose.x*arm*.98;p.xy=rot(lift)*(p.xy-vec2(-.10,.69))+vec2(-.10,.69);n.xy=rot(lift)*n.xy;
 p.z-=pose.y*.034*smoothstep(.45,.9,p.y);
 }
 p.xz=rot(yaw)*p.xz;n.xz=rot(yaw)*n.xz;N=normalize(n);float scale=dog>.5?1.64:1.72;
 gl_Position=vec4(p.x*scale,(p.y-.065*p.z)*scale-.89,-p.z*.65,1.);}`;
 // highp in the fragment stage stops texture coordinates and normals from
 // quantising: at mediump the 512px character atlas bands across the cheeks
 // and the jacket gradient steps. highp is optional in GLSL ES 1.0 fragment
 // shaders, so fall back cleanly where it is missing.
 const fs=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 st;varying vec3 N,P;uniform sampler2D paint,rough;uniform vec3 light,sky;uniform vec4 finish;uniform float dog;uniform float freeArm;
 void main(){vec3 n=normalize(N),base=texture2D(paint,st).rgb;float r=texture2D(rough,st).r;
 // Release the outside forearm and projecting barrel for the action hand.
 if(dog<.5 && freeArm>1.5 && P.y>.059 && P.y<.252 && (P.x<-.122 || P.z>.073))discard;
 if(dog<.5 && freeArm>.5 && P.y>.061 && P.y<.314 && P.x>.093 && (P.y<.209 || P.z>.035 || P.x>.157))discard;
 if(dog>.5){
  vec3 h=P-vec3(.028,.336,.3705);float u=dot(h,vec3(.955,0.,-.298)),d=dot(h,vec3(.298,0.,.955));
  float brows=1.-smoothstep(.68,1.42,length(vec3((abs(u)-.060)/.033,(h.y-.028)/.016,(d+.014)/.049)));
  // Only the last stretch of the tail is black. Two things had to change: the
  // old mask ramped in from y=.085, and the tail actually spans y -0.43..0.32
  // in bind space, so that ramp started inside the *body* and never reached a
  // tip. And the source texture is black for most of the tail's length, so
  // narrowing a mask barely moves the colour -- the root has to be repainted
  // back to coat tan as well.
  float tailZone=smoothstep(.245,.320,-P.z);
  float tailY=smoothstep(.205,.290,P.y);           // 0 at the root, 1 at the tip
  float tip=tailY*tailZone;
  float tailRoot=(1.-smoothstep(.205,.290,P.y))*tailZone;
  base=mix(base,vec3(.72,.47,.26),tailRoot*.95);
  float belly=(1.-smoothstep(-.09,.056,P.y))*(1.-smoothstep(.19,.30,abs(P.z+.023)))*smoothstep(-.27,-.16,P.y);
  float bib=smoothstep(.19,.32,P.z)*smoothstep(-.17,-.014,P.y)*(1.-smoothstep(.12,.195,P.y));
  float grain=dot(base,vec3(.35,.5,.15));base=mix(base,vec3(.97,.95,.89)*(.88+.2*grain),max(bib,belly)*.94);
  base=mix(base,vec3(.066,.059,.064)+.09*grain,max(tip,brows));
 }
 if(dog<.5 && finish.x>.5 && P.y<-.34){base=mix(vec3(.8,.1,.16),vec3(.96,.85,.64),step(.44,base.r));}
 if(dog<.5 && finish.z>.5 && P.y>.267 && P.y<.34 && P.z>.066 && length((P.xy-vec2(-.067,.305))*vec2(1.,1.65))<.03)base=vec3(.40,.22,.11);
 vec3 L=normalize(light);float diffuse=max(0.,dot(n,L)),rim=pow(1.-abs(n.z),3.);
 // Shade in linear light, then re-encode. Multiplying a gamma-encoded albedo by
 // a gamma-encoded light term (the old .66+.44*diffuse) makes mid-tones too
 // light and kills the falloff, which is what left the jacket looking flat.
 vec3 lin=pow(base,vec3(2.2));
 vec3 c=lin*(.62+.46*diffuse+.10*n.y)*sky;
 vec3 refl=reflect(vec3(0.,0.,-1.),n);float gloss=pow(1.-r,2.);c+=gloss*(vec3(.10,.16,.23)*smoothstep(-.15,.35,refl.y)+vec3(.30,.24,.16)*exp(-9.*abs(refl.y+.12)));
 c+=vec3(1.,.96,.86)*pow(max(dot(n,normalize(L+vec3(0.,.05,1.))),0.),mix(68.,11.,r))*(.04+.45*(1.-r));
 if(finish.y>.5)c+=rim*(finish.y>2.5?vec3(.9,.63,.07):finish.y>1.5?vec3(.15,.86,.25):vec3(.15,.54,.97));
 // Speculars were added in gamma space; bring them into the same linear buffer.
 c=pow(max(c,vec3(0.)),vec3(1./2.2));
 gl_FragColor=vec4(c,1.);}`;
 function init(){attempted=true;gl=tile.getContext('webgl',{alpha:true,depth:true,antialias:true});if(!gl)return;
  const pr=gl.createProgram();for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(type);gl.shaderSource(sh,text);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(pr,sh);gl.deleteShader(sh);}
  gl.bindAttribLocation(pr,0,'point');gl.bindAttribLocation(pr,1,'normal');gl.bindAttribLocation(pr,2,'uv');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);for(const k of ['motion','pose','extra','action','freeArm','dog','yaw','light','sky','finish','paint','rough'])uniforms[k]=gl.getUniformLocation(pr,k);gl.uniform1i(uniforms.paint,0);gl.uniform1i(uniforms.rough,1);gl.enable(gl.DEPTH_TEST);for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);program=pr;
 }
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 function mesh(k){const imgs=['color','rough'].map(t=>document.getElementById(k+'-'+t));if(!imgs.every(i=>i&&i.naturalWidth))return null;
  const a=SculptLOD[k].map(bytes);function buffer(target,data){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
  // Upload the decoded image itself: copying it through a 2D canvas would
  // taint that canvas in a file:// WebView and WebGL would refuse the texture.
  const tex=imgs.map(img=>{const t=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   img.removeAttribute('src');return t;});return {v:buffer(gl.ARRAY_BUFFER,a[0]),i:buffer(gl.ELEMENT_ARRAY_BUFFER,a[1]),count:a[1].length/2,tex};}
 // The new sculpt is cast in a two-handed carry. For free-hand actions use a
 // jointed sleeve, wrist and individual fingers, depth-tested with the sculpt.
 let limb;
 function actionArm(o){
  if(!limb){const prog=gl.createProgram();for(const [type,text] of [[gl.VERTEX_SHADER,`attribute vec3 sphere;uniform mat3 shape,norm;uniform vec3 midpoint;uniform float yaw;varying mediump vec3 N;void main(){vec3 p=midpoint+shape*sphere,n=norm*sphere;float c=cos(yaw),s=sin(yaw);mat2 r=mat2(c,s,-s,c);p.xz=r*p.xz;n.xz=r*n.xz;N=normalize(n);gl_Position=vec4(p.x*1.72,(p.y+.5-.065*p.z)*1.72-.89,-p.z*.65,1.);}`],[gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 N;uniform vec3 tint,light,sky;void main(){vec3 n=normalize(N),l=normalize(light);gl_FragColor=vec4(tint*sky*(.64+.45*max(0.,dot(n,l))+.08*n.y)+.12*pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),25.),1.);}`]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,text);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(prog,sh);gl.deleteShader(sh);}
   gl.bindAttribLocation(prog,0,'sphere');gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));const pts=[],ind=[];for(let j=0;j<=8;j++)for(let i=0;i<=12;i++){const a=Math.PI*j/8,b=Math.PI*i/6;pts.push(Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b));if(i&&j){const h=13*j+i;ind.push(h-14,h-13,h,h-14,h,h-1);}}
   const v=gl.createBuffer(),b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ind),gl.STATIC_DRAW);limb={prog,v,b,count:ind.length};for(const k of ['shape','norm','midpoint','yaw','tint','light','sky'])limb[k]=gl.getUniformLocation(prog,k);
  }
  const g=limb;gl.useProgram(g.prog);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);gl.bindBuffer(gl.ARRAY_BUFFER,g.v);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.b);gl.uniform1f(g.yaw,o.yaw);gl.uniform3f(g.light,o.light??-.48,.77,.62);gl.uniform3fv(g.sky,o.sky||[1,1,1]);
  function link(a,b,w,d,color){const delta=b.map((v,i)=>v-a[i]),len=Math.hypot(...delta),v=delta.map(x=>x/len),l=Math.hypot(v[0],v[1])||1,u=[v[1]/l,-v[0]/l,0],z=[-u[1]*v[2],u[0]*v[2],u[1]*v[0]-u[0]*v[1]],h=len*.5+w*.36;
   const mat=(a,b,c)=>[...u.map(x=>x*a),...v.map(x=>x*b),...z.map(x=>x*c)];gl.uniformMatrix3fv(g.shape,false,mat(w,h,d));gl.uniformMatrix3fv(g.norm,false,mat(1/w,1/h,1/d));gl.uniform3fv(g.midpoint,a.map((v,i)=>(v+b[i])/2));gl.uniform3fv(g.tint,color);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0);}
  const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),red=[.72,.13,.19],cuff=[.43,.084,.13],skin=[.97,.70,.46],glove=[.14,.17,.23],t=o.amount??1,wave=Math.sin(o.phase),pet=o.arm==='pet',peace=o.arm==='peace';
  const both=o.arm==='climb'||o.arm==='fall'||o.arm==='hatch';for(const side of both?[1,-1]:[1]){
  const beat=side*wave,fall=o.arm==='fall',sh=[side*.109-.025,.21,-.008];
  // Petting: the hand comes across and rests flat on her crown. `petWristY`
  // arrives in world units above his feet; convert it into this bind space
  // (the hero mesh spans about .9 units for his full height) so the palm lands
  // on the head no matter how big she has grown when she arrives.
  const petY=(o.petWristY??.16)/63*.86;
  const el=lerp([.145,.106,-.032],pet?[.150,petY+.052,.058]:peace?[.195,.143,.023]:fall?[.193,.18+.043*beat,.034]:[.166,.185+.055*beat,.018],t);
  const wr=lerp([.135,.203,.094],pet?[.176+.014*wave,petY+.020+.006*wave,.150]:peace?[.178,.295,.106]:fall?[.248,.22+.073*beat,.075]:[.102,.282+.083*beat,.108],t);
  if(o.arm==='hatch'){
   const q=o.mount,press=Math.sin(Math.PI*q),release=Math.max(0,(q-.62)/.38);
   el.splice(0,3,.17+.034*press,.16-.142*press,.075*press);
   wr.splice(0,3,.121+.043*press,.14-.22*Math.min(1,q/.62)+.245*release,.14-.09*release);
  }
  if(both){el[0]=el[0]*side-.025;wr[0]=wr[0]*side-.025;}
  link(sh,el,.055,.053,red);const mid=lerp(el,wr,.58);link(el,mid,.048,.044,red);link(lerp(el,wr,.48),mid,.046,.046,cuff);link(mid,wr,.027,.029,skin);
  const end=[wr[0]+(pet?.030:.008),wr[1]+(pet?-.034:.032),wr[2]+.010];link(wr,end,.028,.022,glove);
  for(let i=0;i<4;i++){const x=end[0]+(i-1.5)*.012,a=[x,end[1],end[2]+.006];const spread=peace&&i<2?(i?1:-1)*.026:0;link(a,[x+(pet?.035:spread),end[1]+(pet?-.017:peace&&i<2?.067+i*.008:.014),a[2]+.012],.007,.007,skin);}link(wr,[end[0]-.031,end[1]+.004,end[2]+.013],.011,.012,skin);}
  gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);gl.useProgram(program);
 }
 function render(k,o){try{if(!attempted)init();if(!program||gl.isContextLost())return null;const m=meshes[k]||(meshes[k]=mesh(k));if(!m)return null;
 gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.vertexAttribPointer(0,3,gl.SHORT,true,16,0);gl.vertexAttribPointer(1,3,gl.SHORT,true,16,6);gl.vertexAttribPointer(2,2,gl.SHORT,true,16,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);
 m.tex.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);});gl.uniform1f(uniforms.dog,+(k==='kika'));gl.uniform1f(uniforms.yaw,o.yaw);gl.uniform4f(uniforms.motion,o.phase,o.move,o.run||0,o.jump||0);gl.uniform4f(uniforms.pose,o.pose||0,o.secondary||0,o.aim||0,o.tail||0);gl.uniform4f(uniforms.extra,+!!o.longCatch,+!!o.climb,0,0);gl.uniform4f(uniforms.action,+(o.mount!=null),o.mount||0,o.fall||0,0);gl.uniform1f(uniforms.freeArm,o.climb||o.fall?2:o.arm?1:0);gl.uniform4f(uniforms.finish,+!!o.boots,o.aura||0,+!!o.jam,0);gl.uniform3f(uniforms.light,o.light??-.48,.77,.62);gl.uniform3fv(uniforms.sky,o.sky||[1,1,1]);const side=o.samples||tile.width;gl.viewport(0,tile.height-side,side,side);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,tile.height-side,side,side);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);if(k==='hero'&&o.arm)actionArm(o);return tile;
 }catch(e){program=null;console.warn('Sculpt renderer; using baked poses',e);return null;}}
 // Compile both programs and upload both meshes while the countdown is on
 // screen: the first live pose otherwise pays ~0.5 s of shader compilation,
 // texture upload and mipmap generation in the middle of play.
 let prepared=false;
 function prepare(){
  if(prepared)return;prepared=true;
  try{init();if(!program)return;
   for(const k of ['hero','kika']){const m=meshes[k]||(meshes[k]=mesh(k));if(m)m.tex.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);});}
   actionArm({arm:null,phase:0,amount:0});
  }catch(e){console.warn('Sculpt prepare; using baked poses',e);program=null;}
 }
 return {render,prepare,unavailable:()=>attempted&&(!program||gl.isContextLost())};
})();
