import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const src=readFileSync(new URL('./source/makehuman-base.obj',import.meta.url),'utf8');
const pos=[],faces=[], normals=[]; let body=false;
for(const line of src.split('\n')){
 const [k,...t]=line.trim().split(/\s+/);
 if(k==='v'){pos.push([+t[0]/2.8,(+t[1]-5.25)/2.8,(+t[2]-.5)/2.8]);normals.push([0,0,0]);}
 if(k==='g')body=t[0]==='body';
 if(k==='f'&&body){const ids=t.map(x=>+x.split('/')[0]-1);for(let n=1;n<ids.length-1;n++)faces.push([ids[0],ids[n],ids[n+1]]);}
}
let s=33921;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
let area=0; const tris=[];
for(const [a,b,c] of faces){
 const A=pos[a],B=pos[b],C=pos[c]; if(Math.max(A[1],B[1],C[1])< -1.48)continue;
 const u=B.map((x,i)=>x-A[i]),v=C.map((x,i)=>x-A[i]); const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 const w=Math.hypot(...n);if(w<1e-10)continue;
 for(const id of [a,b,c])n.forEach((x,i)=>normals[id][i]+=x);
 const y=(A[1]+B[1]+C[1])/3;
 area+=w*(y>.42 ? 2.75 : 1.0);tris.push({a,b,c,area});
}
const count=118000, data=new Int16Array(count*6);let dots='';
for(let i=0;i<count;i++){
 const r=rand()*area;let l=0,h=tris.length-1;while(l<h){const m=(l+h)>>1;if(tris[m].area<r)l=m+1;else h=m;}
 const {a,b,c}=tris[l];const u=Math.sqrt(rand()),v=rand();const mix=M=>M[a].map((x,j)=>x*(1-u)+M[b][j]*u*(1-v)+M[c][j]*u*v);
 const P=mix(pos),N=mix(normals);const ln=Math.hypot(...N)||1;const n=N.map(x=>x/ln);
 const shift=(rand()-.56)*.025;(i%13===0? P.map((x,j)=>x+n[j]*shift*5):P.map((x,j)=>x+n[j]*shift)).forEach((x,j)=>data[i*6+j]=Math.round(x*14000));n.forEach((x,j)=>data[i*6+3+j]=Math.round(x*30000));
 if(i<29000){const a=-.24,x=P[0]*Math.cos(a)+P[2]*Math.sin(a),z=-P[0]*Math.sin(a)+P[2]*Math.cos(a);const d=4/(4-z),y=0.83-P[1]*.58;const X=420+x*246*d,Y=440+(y-.5)*352*d;const shade=Math.max(.025, .12+.62*Math.max(0,n[0]*-.52+n[1]*.36+n[2]*.70))*(.48+rand()*.52)*Math.min(1,Math.max(0,(P[1]+1.48)*1.1));if(shade>.025)dots+=`<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(0.28+rand()*.55).toFixed(1)}" opacity="${shade.toFixed(2)}"/>`;}
}
mkdirSync('public/models',{recursive:true});writeFileSync('public/models/presence.bin',Buffer.from(data.buffer));writeFileSync('public/models/presence.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 660"><g fill="#d4d0ec">${dots}</g></svg>`);
console.log({bodyTriangles:faces.length,cropTriangles:tris.length,count,byteLength:data.byteLength});
