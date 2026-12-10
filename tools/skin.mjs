import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(`./source/${name}`,import.meta.url),'utf8');
const rig=JSON.parse(read('default.mhskel'));
const weights=JSON.parse(read('default_weights.mhw')).weights;
const vertices=[], normals=[], links=[], triangles=[];
let body=false;
const scale=.238, floor=8.55;
for(const line of read('makehuman-base.obj').split('\n')){
 const [k,...t]=line.trim().split(/\s+/);
 if(k==='v'){vertices.push([+t[0]*scale,(+t[1]+floor)*scale,+t[2]*scale]);normals.push([0,0,0]);links.push([]);}
 if(k==='g')body=t[0]==='body';
 if(k==='f'&&body){const i=t.map(x=>parseInt(x,10)-1);for(let j=1;j<i.length-1;j++)triangles.push([i[0],i[j],i[j+1]]);}
}
const names=Object.keys(rig.bones),bones=names.map(name=>{
 const b=rig.bones[name];const joint=k=>rig.joints[k].reduce((v,i,_,ids)=>v.map((x,j)=>x+vertices[i][j]/ids.length),[0,0,0]);
 return {name,parent:b.parent===null?-1:names.indexOf(b.parent),p:joint(b.head),tail:joint(b.tail)};
});
for(const [name,rows] of Object.entries(weights)){const bone=names.indexOf(name);if(bone>=0)for(const [i,w] of rows)links[i].push([bone,w]);}
let area=0;const records=triangles.map(ids=>{
 const [a,b,c]=ids.map(i=>vertices[i]);const u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);
 const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 for(const id of ids)n.forEach((x,i)=>normals[id][i]+=x);
 const [x,y,z]=a.map((x,i)=>(x+b[i]+c[i])/3);
 // Budget goes where the camera works: face and articulated fingertips.
 const density=y>3.70?(z>.12?6.2:3.3):Math.abs(x)>.96&&y<2.85&&y>2.18?2.25:1;
 area+=Math.hypot(...n)*density;
 return {ids,area};
});
let seed=4622;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const n=108000, data=new Int16Array(n*14);let unattached=0;
for(let i=0;i<n;i++){
 const r=random()*area;let lo=0,hi=records.length-1;while(lo<hi){const m=(lo+hi)>>1;if(records[m].area<r)lo=m+1;else hi=m;}
 const {ids}=records[lo],s=Math.sqrt(random()),t=random(),b=[1-s,s*(1-t),s*t];
 const mix=x=>[0,1,2].map(j=>ids.reduce((sum,id,k)=>sum+x[id][j]*b[k],0));
 const P=mix(vertices),N=mix(normals),len=Math.hypot(...N)||1;
 const ws=new Map();ids.forEach((id,k)=>links[id].forEach(([bone,w])=>ws.set(bone,(ws.get(bone)||0)+w*b[k])));
 const top=[...ws].sort((a,b)=>b[1]-a[1]).slice(0,4);if(!top.length){unattached++;top.push([names.indexOf('root'),1]);}
 const total=top.reduce((s,[,w])=>s+w,0),j=i*14;
 for(let a=0;a<3;a++){data[j+a]=Math.round(P[a]*7200);data[j+3+a]=Math.round(N[a]/len*30000);}
 for(let a=0;a<4;a++){data[j+6+a]=top[a]?.[0]??top[0][0];data[j+10+a]=Math.round((top[a]?.[1]??0)/total*30000);}
}
if(unattached>0)throw Error(`${unattached} detached particles`);
writeFileSync('public/models/skin.bin',Buffer.from(data.buffer));
writeFileSync('public/models/rig.json',JSON.stringify(bones));
console.log({n,triangles:triangles.length,bones:bones.length,bytes:data.byteLength});
const bodyIDs=[...new Set(triangles.flat())].sort((a,b)=>a-b), lookup=new Map(bodyIDs.map((id,i)=>[id,i]));
const shell=new Int16Array(2+bodyIDs.length*14+triangles.length*3);
shell[0]=bodyIDs.length;shell[1]=triangles.length;
for(const [i,id] of bodyIDs.entries()){
 const P=vertices[id],N=normals[id],len=Math.hypot(...N)||1;
 const w=links[id].sort((a,b)=>b[1]-a[1]).slice(0,4);const total=w.reduce((s,[,v])=>s+v,0),j=2+i*14;
 for(let a=0;a<3;a++){shell[j+a]=Math.round(P[a]*7200);shell[j+3+a]=Math.round(N[a]/len*30000);}
 for(let a=0;a<4;a++){shell[j+6+a]=w[a]?.[0]??names.indexOf('root');shell[j+10+a]=a===0&&!w.length?30000:Math.round((w[a]?.[1]??0)/(total||1)*30000);}
}
triangles.flat().forEach((id,i)=>{shell[2+bodyIDs.length*14+i]=lookup.get(id);});
writeFileSync('public/models/shell.bin',Buffer.from(shell.buffer));
