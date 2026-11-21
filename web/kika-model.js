'use strict';
// Kika in bind space: +X nose, +Y up, +Z near flank. Rings on adjacent
// joints share topology: a flexed elbow or hock is a bend in one leg mesh.
function sculptKika(){
 const joints=[],vertices=[],indices=[],tau=2*Math.PI;
 function joint(parent,x,y,z){joints.push({parent,x,y,z});return joints.length-1;}
 const root=joint(-1,0,14,0),chest=joint(root,3.6,15.6,0),neck=joint(chest,5,17.3,0),head=joint(neck,7.4,22.5,0),jaw=joint(head,8.8,22.8,0),tail=[],legs=[],ears=[];
 const coat=[.73,.43,.19],honey=[.92,.63,.29],bib=[.96,.75,.44],ear=[.58,.31,.14],black=[.13,.09,.075],ivory=[1,.94,.75],gum=[.75,.31,.32];
 const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
 // Closed elliptical loft with smooth central-difference normals. Colors,
 // roughness and joint indices travel with the skin, not with the camera.
 function loft(axis,rings,bone,color,n=18,gloss=.12){
   const base=vertices.length/11,pts=[];
   for(const [x,y,z,a,b] of rings)for(let k=0;k<n;k++){
     const c=Math.cos(tau*k/n),s=Math.sin(tau*k/n);if(axis==='tail'){
       const i=pts.length/n|0,lo=rings[Math.max(0,i-1)],hi=rings[Math.min(rings.length-1,i+1)],dx=hi[0]-lo[0],dy=hi[1]-lo[1],len=Math.hypot(dx,dy);
       pts.push([x+a*c*dy/len,y-a*c*dx/len,z+b*s]);
     }else pts.push(axis==='x'?[x,y+a*c,z+b*s]:[x+a*c,y,z+b*s]);}
   for(let r=0;r<rings.length;r++)for(let k=0;k<n;k++){
     const id=r*n+k,p=pts[id],l=pts[r*n+(k+n-1)%n],h=pts[r*n+(k+1)%n],d=pts[Math.max(0,r-1)*n+k],u=pts[Math.min(rings.length-1,r+1)*n+k];
     const ax=h[0]-l[0],ay=h[1]-l[1],az=h[2]-l[2],bx=u[0]-d[0],by=u[1]-d[1],bz=u[2]-d[2];
     let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
     const ring=rings[r],sign=nx*(p[0]-ring[0])+ny*(p[1]-ring[1])+nz*(p[2]-ring[2])<0?-1:1,len=sign*(Math.hypot(nx,ny,nz)||1);
     const col=typeof color==='function'?color(p,k,r):color;
     vertices.push(...p,nx/len,ny/len,nz/len,...col,ring[5]??bone,gloss);
     if(r){const a=base+id,b=base+r*n+(k+1)%n;indices.push(a-n,b-n,b,a-n,b,a);}
   }
 }
 function egg(b,c,x,y,z,rx,ry,rz,gloss=.12){const rows=[];for(let i=0;i<=10;i++){const t=i*Math.PI/10,rad=Math.max(.008,Math.sin(t));rows.push([x-rx*Math.cos(t),y,z,ry*rad,rz*rad]);}loft('x',rows,b,c,16,gloss);}
 const mantle=([x,y,z])=>mix(honey,coat,Math.max(0,Math.min(1,(y-13)*.13+(.5-Math.abs(z)*.11))));
 loft('x',[[-9,14,0,.12,.09],[-8.4,14.3,0,2.3,1.8],[-6.6,14.6,0,3.98,3.28],[-4,15,0,3.83,3.25],[-1.5,15.4,0,3.05,2.7],[1.5,15.3,0,3.8,3.25],[3.8,15.6,0,4.35,3.48,chest],[5.8,16.1,0,4.0,2.95,chest],[7.05,16.5,0,2.45,1.9,chest],[7.5,16.9,0,.1,.1,chest]],root,mantle,26);
 loft('y',[[4.4,15,0,2.9,2.65],[4.9,17.4,0,3.28,2.9],[5.5,19.1,0,2.98,2.77],[6.6,21.4,0,2.42,2.46],[7.6,23,0,2.1,2.1]],neck,([x,y,z])=>mix(coat,bib,Math.min(1,Math.max(0,(x-(y-17)*.48-3)*.25))),22);
 // Overlapping pointed ruff locks sweeping down the throat and chest.
 for(const [dx,z,len] of [[0,0,4.8],[-.2,1.3,4],[-.2,-1.3,4],[-.9,2.2,3],[-.9,-2.2,3]])loft('y',[[6.4+dx,18-len,z,.06,.06],[7.4+dx,17.8,z,1.0,.82],[7.8+dx,19.4,z,.85,.86],[7.4+dx,20.4,z,.35,.45]],neck,mix(honey,bib,.55),12);
 // Wedge skull and narrowing muzzle, rather than a sphere with a nose.
 loft('x',[[5.05,24.2,0,.12,.15],[5.6,24.4,0,2.55,2.35],[7.1,24.85,0,3.22,2.98],[8.9,24.9,0,3.07,2.9],[10.1,24.6,0,2.45,2.55],[11,24.1,0,1.62,1.95],[12.8,23.95,0,1.22,1.50],[13.75,24,0,.82,1.28]],head,([x,y])=>mix(honey,bib,Math.min(1,Math.max(0,(x-10)*.21+(24-y)*.18))),26);
 egg(head,black,13.6,24.4,0,.82,.86,1.34,.85);
 loft('x',[[8.1,22.9,0,.65,1.8],[9.1,22.55,0,1.1,2.05],[10.4,22.4,0,.79,1.59],[12.4,22.65,0,.56,1.24],[13.2,22.8,0,.30,.86]],jaw,bib);
 egg(jaw,black,11.2,22.95,0,2.18,.42,1.5);egg(jaw,gum,11.6,23.12,0,1.6,.28,.95,.35);
 for(const s of [-1,1]){
   egg(head,[.22,.14,.09],9.5,25.45,s*2.27,1.02,.92,.63);egg(head,[.45,.26,.10],9.73,25.49,s*2.62,.81,.76,.44,.70);
   egg(head,black,9.91,25.53,s*2.87,.47,.56,.26,.95);egg(head,ivory,10.07,25.83,s*3,.17,.19,.11,.8);
   egg(head,honey,9.05,26.54,s*2.24,1.15,.39,.57);
   // The almond cheek and outward-swept cheek feathers frame the eyes.
   loft('y',[[6.4,21.9,s*2.37,.10,.08],[7.1,22.96,s*2.57,1.25,.67],[7.85,24.25,s*2.43,1.6,.76],[8.02,24.94,s*2.31,1.27,.48]],head,mix(honey,bib,.46),16);egg(head,black,13.98,24.5,s*.8,.23,.26,.35);
   const earJoint=joint(head,7.1,27,s*2.05);ears.push(earJoint);
   // Folded triangle: lifted inner root, broad outer fold, soft fallen tip.
   loft('y',[[6.55,21.95,s*4.22,.24,.16],[6.88,23.95,s*4.46,1.0,.58],[7.07,26.52,s*4.08,1.65,.85],[6.98,28.10,s*2.82,1.49,.82],[7.12,28.45,s*2.1,.68,.39]],earJoint,([x,y])=>mix(ear,coat,Math.max(0,(y-26)*.31)),18);
   for(let i=0;i<3;i++)loft('y',[[11.2+i*.53,22.68-(i===2?.37:0),s*1.04,.04,.04],[11.2+i*.53,23.36,s*1.11,.18,.15]],head,ivory,9);
 }
 const tailPath=[[-7.5,15,0,1.15],[-10.1,14.85,0,1.65],[-12.6,15.6,0,2.02],[-14.35,17.4,0,1.76],[-15.0,19.62,0,1.22],[-14.45,21.44,0,.85],[-13.1,22.46,0,.12]];
 tailPath.forEach(([x,y,z],i)=>tail.push(joint(i?tail[i-1]:root,x,y,z)));
 loft('tail',tailPath.map(([x,y,z,r],i)=>[x,y,z,r,r*.86,tail[i]]),root,(p,k,i)=>i>=4?mix(coat,black,(i-3)/3):mix(honey,coat,.35),18);
 for(const fore of [-1,1])for(const side of [-1,1]){
   const x=fore>0?4.5:-5.6,y=14.2,z=side*2.28,base=fore>0?chest:root;
   const hip=joint(base,x,y,z),knee=joint(hip,x,y-6.3,z),hock=joint(knee,x,y-11.8,z),paw=joint(hock,x,y-13.4,z);
   legs.push({fore,side,x,y,z,hip,knee,hock,paw});
   const rows=[[1.6,.72,.68,hip],[.3,fore>0?1.72:2.12,1.38,hip],[-2,fore>0?1.48:2.05,1.34,hip],[-4.6,1.22,1.03,hip],[-6.3,1.06,.91,knee],[-8.4,.91,.83,knee],[-10.5,.65,.67,knee],[-11.8,.72,.70,hock],[-12.85,.59,.60,hock],[-13.5,.57,.59,paw]];
   loft('y',rows.map(([dy,a,b,bone])=>[x,y+dy,z,a,b,bone]),hip,([x,y])=>mix(honey,coat,Math.max(0,Math.min(.8,(y-4)*.065))),16);
   egg(paw,honey,x+.55,1.0,z,1.48,.78,.89);for(let i=-1;i<=1;i++)egg(paw,bib,x+1.29,.64,z+i*.43,.69,.43,.33);
 }
 return {joints,vertices:new Float32Array(vertices),indices:new Uint16Array(indices),root,chest,neck,head,jaw,tail,legs,ears};
}
