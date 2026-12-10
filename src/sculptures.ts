import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
function wire(g:T.BufferGeometry,color:number, opacity:number){const e=new T.EdgesGeometry(g,18);g.dispose();return new T.LineSegments(e,new T.LineBasicMaterial({color,opacity,transparent:true}));}
function line(vs:T.Vector3[],color:number,opacity:number){return new T.Line(new T.BufferGeometry().setFromPoints(vs),new T.LineBasicMaterial({color,opacity,transparent:true}));}
function orbit(rx:number,ry:number,z:number,tilt:number,phase=0,arc=6.28){return Array.from({length:100},(_,i)=>{const a=i/99*arc+phase;return v(Math.cos(a)*rx,Math.sin(a)*ry*Math.cos(tilt),z+Math.sin(a)*ry*Math.sin(tilt));});}
export const locations=[v(-.86,.54,.18),v(.66,.76,-.14),v(.94,-.25,.2),v(-.32,-.71,.02),v(-.97,-.39,-.17)];
const nodeLocations=[v(-.87,.44,0),v(-.31,-.45,.32),v(.31,.52,-.16),v(.83,-.25,.16)];
export function sculptures(){
 const dual=new T.Group(),nodes=new T.Group(),learning=new T.Group(),evolution=new T.Group(),action=new T.Group();
 const a=new T.Group(),b=new T.Group();a.position.x=-.66;b.position.x=.66;dual.add(a,b);
 const plates=new T.Group();a.add(plates); const plateFallback=new T.Group();plates.add(plateFallback);
 for(let k=0;k<4;k++){const r=.39+k*.045;const ring=wire(new T.TorusGeometry(r,.032,4,12),0xd2b5fc,.72);ring.position.z=(k-1.5)*.17;ring.rotation.z=k*.18;plateFallback.add(ring);}
 for(let k=0;k<9;k++){const h=k/8;const slab=wire(new T.OctahedronGeometry(.47*(.42+.58*Math.sin(h*Math.PI))),0xc4cff5,.60);slab.scale.set(1,.42,1);slab.position.y=(h-.5)*1.35;slab.rotation.y=k*.27;b.add(slab);}
 const bridge=line(orbit(.72,.23,0,.46,3.14,3.15),0xcdb6ff,.60);dual.add(bridge);
 const reverse=line(orbit(.72,.23,0,-.65,0,3.15),0xb8bfe1,.38);dual.add(reverse);
 const glow=new T.Mesh(new T.OctahedronGeometry(.043),new T.MeshBasicMaterial({color:0xe2d2ff,transparent:true}));dual.add(glow);
 const helpers:T.Object3D[]=[];const cores:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[];
 locations.forEach((p,i)=>{
  const g=new T.Group();g.position.copy(p);helpers.push(g);nodes.add(g);
  const shape=i%2?new T.DodecahedronGeometry(.21,0):new T.OctahedronGeometry(.23,0);g.add(wire(shape,0xbbabeb,.69));
  const core=new T.Mesh(new T.IcosahedronGeometry(.11,0),new T.MeshBasicMaterial({color:0x9685c6,transparent:true,opacity:.62,wireframe:true}));g.add(core);cores.push(core);
  nodes.add(line(new T.CatmullRomCurve3([v(0,0,0),p.clone().multiplyScalar(.4).add(v(0,.14,.36)),p]).getPoints(34),0xb1a3d2,.35));
  nodes.add(line(new T.CatmullRomCurve3([p,p.clone().lerp(locations[(i+1)%5],.48).add(v(0,-.13,-.45)),locations[(i+1)%5]]).getPoints(25),0x8c80b1,.37));
 });
 nodes.add(wire(new T.IcosahedronGeometry(.25,1),0xe0c9ff,.77));
 nodeLocations.forEach((p,i)=>{const s=wire(new T.IcosahedronGeometry(.102,0),0xd9c2ff,.80);s.position.copy(p);learning.add(s); if(i>0)learning.add(line(new T.CatmullRomCurve3([nodeLocations[i-1],p.clone().lerp(nodeLocations[i-1],.5).add(v(0,.11,-.19)),p]).getPoints(25),0xb9acde,.20));});
 const strands=new T.Group();learning.add(strands);
 let growing:T.Line[]=[];
 function setPath(path:number[]){for(const o of growing){strands.remove(o);o.geometry.dispose();(o.material as T.Material).dispose();}growing=[];
 for(let k=1;k<path.length;k++){const A=nodeLocations[path[k-1]],B=nodeLocations[path[k]];for(let w=0;w<3;w++){const c=new T.CatmullRomCurve3([A,A.clone().lerp(B,.32).add(v(0,.15-w*.12,.23)),A.clone().lerp(B,.66).add(v(.05,w*.15,-.30)),B]);const g=line(c.getPoints(42),w===0?0xf4e5ff:0xb58dff,w===0?.94:.55);g.geometry.setDrawRange(0,0);growing.push(g);strands.add(g);}}
 }
 for(let i=0;i<8;i++){const t=i*.34;evolution.add(line(orbit(.95+i*.069,.51+i*.08,-.23,t,i*.84,5.36),i%3===0?0xebceff:0xaaa3c6,.52-i*.036));}
 for(let i=0;i<4;i++){const w=wire(new T.BoxGeometry(.22+i*.09,.22+i*.09,.22+i*.09),0xd5bfef,.52-i*.09);w.position.set(.9+i*.10,-.12+i*.08,.30-i*.21);w.rotation.set(.4,.62,.4+i*.35);action.add(w);}
 async function loadPlate(signal:AbortSignal){
  const response=await fetch('/models/resonator.glb',{signal});if(!response.ok)throw new Error('Resonator missing');
  const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');if(signal.aborted){disposeTree(scene);return;}
  const mesh=scene.getObjectByProperty('isMesh',true) as T.Mesh|undefined;if(!mesh)throw new Error('Empty resonator');
  mesh.geometry.applyMatrix4(mesh.matrixWorld);
  mesh.geometry.computeBoundingBox();const size=mesh.geometry.boundingBox!.getSize(v(0,0,0));if(size.y<size.z*.4)mesh.geometry.rotateX(Math.PI/2);
  const edges=new T.EdgesGeometry(mesh.geometry,24);const meshGeom=mesh.geometry.clone();disposeTree(scene);
  plates.remove(plateFallback);disposeTree(plateFallback);
  for(let k=0;k<3;k++){
   const l=new T.LineSegments(edges,new T.LineBasicMaterial({color:0xdbbff6,transparent:true,opacity:.63}));const m=new T.Mesh(meshGeom,new T.MeshStandardMaterial({color:0x8d80b0,metalness:.52,roughness:.45,transparent:true,opacity:.6,depthWrite:false}));
   const group=new T.Group();group.add(l,m);group.scale.setScalar(.62-k*.075);group.rotation.z=k*.24;group.position.z=(k-1)*.22; plates.add(group);
  }
 }
 const all=[dual,nodes,learning,evolution,action]; const opacity=new WeakMap<T.Material,number>();
 function weight(o:T.Group,value:number){o.visible=value>.008;if(!o.visible)return;o.traverse(c=>{const mat=(c as T.Mesh).material as (T.Material|undefined);if(!mat||Array.isArray(mat))return;if(!opacity.has(mat))opacity.set(mat,mat.opacity);mat.opacity=value*opacity.get(mat)!;});}
 function animate(t:number,dt:number,agent:number,pulse:number){a.rotation.set(.34+Math.sin(t*.32)*.14,t*.18,.23);b.rotation.set(-.18,t*-.24,-.18);glow.position.set(Math.sin(t*1.2)*.67,Math.sin(t*2.4)*.22,.14);nodes.rotation.y=Math.sin(t*.29)*.24;helpers.forEach((g,i)=>{g.rotation.set(t*.23+i,t*.28,0);g.scale.lerp(v(1,1,1).multiplyScalar(i===agent?1.31:1),Math.min(1,dt*7));cores[i].material.color.setHex(i===agent?0xfbe5ff:0x9685c6);});learning.rotation.y=Math.sin(t*.37)*.19;for(const g of growing)g.geometry.setDrawRange(0,Math.min(43,g.geometry.drawRange.count+dt*61));evolution.rotation.set(t*.06-.12,t*.12,.13);action.rotation.y=Math.sin(t*.39)*.15;action.scale.setScalar(1+pulse*.16);}
 return {all,helpers,loadPlate,weight,animate,setPath};
}
export function disposeTree(root:T.Object3D){const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>();root.traverse(o=>{const ob=o as T.Mesh;if(ob.geometry)g.add(ob.geometry);if(ob.material)for(const x of (Array.isArray(ob.material)?ob.material:[ob.material]))m.add(x);});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());}
