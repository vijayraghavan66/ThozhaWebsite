import {readFileSync} from 'node:fs';
const f=readFileSync('public/models/resonator.glb'); const len=f.readUInt32LE(12), j=JSON.parse(f.subarray(20,20+len)), b=f.subarray(28+len);
const primitive=j.meshes[0].primitives[0];const a=j.accessors[primitive.attributes.NORMAL];const bv=j.bufferViews[a.bufferView];let min=Infinity,max=0;
for(let i=0;i<a.count;i++){const base=(bv.byteOffset??0)+(a.byteOffset??0)+i*(bv.byteStride??12);const l=Math.hypot(...[0,4,8].map(x=>b.readFloatLE(base+x)));min=Math.min(min,l);max=Math.max(max,l);}
console.log(JSON.stringify({bytes:f.length,triangles:j.accessors[primitive.indices].count/3,positions:j.accessors[primitive.attributes.POSITION],normals:{min,max},materials:j.materials,textures:j.textures?.length??0},null,2));
