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
 const a=new T.Group(),b=new T.Group();a.position.x=-.75;b.position.x=.72;dual.add(a,b);
 const plates=new T.Group();a.add(plates); const plateFallback=new T.Group();plates.add(plateFallback);
 for(let k=0;k<4;k++){const r=.39+k*.045;const ring=wire(new T.TorusGeometry(r,.032,4,12),0xe6a46e,.72);ring.position.z=(k-1.5)*.17;ring.rotation.z=k*.18;plateFallback.add(ring);}
 for(let k=0;k<9;k++){const h=k/8;const slab=wire(new T.OctahedronGeometry(.47*(.42+.58*Math.sin(h*Math.PI))),0xb6c9d0,.60);slab.scale.set(1,.42,1);slab.position.y=(h-.5)*1.35;slab.rotation.y=k*.27;b.add(slab);}
 const ringFrames=new T.Group();b.add(ringFrames);
 for(let i=0;i<6;i++){const planes=new T.Mesh(new T.BoxGeometry(.38,.038,.72),new T.MeshStandardMaterial({color:0x7e9195,metalness:.76,roughness:.31,transparent:true,depthWrite:false}));planes.position.y=(i-2.5)*.17;planes.rotation.y=i*.28;ringFrames.add(planes);}
 const bridge=line(orbit(.72,.23,0,.46,3.14,3.15),0xedb079,.60);dual.add(bridge);
 const reverse=line(orbit(.72,.23,0,-.65,0,3.15),0xb9c9cd,.38);dual.add(reverse);
 const glow=new T.Mesh(new T.OctahedronGeometry(.043),new T.MeshBasicMaterial({color:0xfff5df,transparent:true}));dual.add(glow);
 const helpers:T.Object3D[]=[];const cores:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[];
 locations.forEach((p,i)=>{
  const g=new T.Group();g.position.copy(p);helpers.push(g);nodes.add(g);
  const shape=i%2?new T.DodecahedronGeometry(.21,0):new T.OctahedronGeometry(.23,0);g.add(wire(shape,0xd49b6c,.69));
  const core=new T.Mesh(new T.IcosahedronGeometry(.11,0),new T.MeshBasicMaterial({color:0xa3b0b4,transparent:true,opacity:.62,wireframe:true}));g.add(core);cores.push(core);
  nodes.add(line(new T.CatmullRomCurve3([v(0,0,0),p.clone().multiplyScalar(.4).add(v(0,.14,.36)),p]).getPoints(34),0xd2a47a,.35));
  nodes.add(line(new T.CatmullRomCurve3([p,p.clone().lerp(locations[(i+1)%5],.48).add(v(0,-.13,-.45)),locations[(i+1)%5]]).getPoints(25),0x9c6f53,.37));
 });
 nodes.add(wire(new T.IcosahedronGeometry(.25,1),0xf1b988,.77));
 nodeLocations.forEach((p,i)=>{const s=wire(new T.IcosahedronGeometry(.102,0),0xe9b484,.80);s.position.copy(p);learning.add(s); if(i>0)learning.add(line(new T.CatmullRomCurve3([nodeLocations[i-1],p.clone().lerp(nodeLocations[i-1],.5).add(v(0,.11,-.19)),p]).getPoints(25),0x8b7768,.20));});
 const strands=new T.Group();learning.add(strands);
 let growing:T.Line[]=[];
 function setPath(path:number[]){for(const o of growing){strands.remove(o);o.geometry.dispose();(o.material as T.Material).dispose();}growing=[];
 for(let k=1;k<path.length;k++){const A=nodeLocations[path[k-1]],B=nodeLocations[path[k]];for(let w=0;w<3;w++){const c=new T.CatmullRomCurve3([A,A.clone().lerp(B,.32).add(v(0,.15-w*.12,.23)),A.clone().lerp(B,.66).add(v(.05,w*.15,-.30)),B]);const g=line(c.getPoints(42),w===0?0xffe8c4:0xf0985e,w===0?.94:.55);g.geometry.setDrawRange(0,0);growing.push(g);strands.add(g);}}
 }
 for(let i=0;i<8;i++){const t=i*.34;evolution.add(line(orbit(.95+i*.069,.51+i*.08,-.23,t,i*.84,5.36),i%3===0?0xffc080:0xa9b4b4,.52-i*.036));}
 for(let i=0;i<4;i++){const w=wire(new T.BoxGeometry(.22+i*.09,.22+i*.09,.22+i*.09),0xeda56d,.52-i*.09);w.position.set(.9+i*.10,-.12+i*.08,.30-i*.21);w.rotation.set(.4,.62,.4+i*.35);action.add(w);}
 async function loadPlate(signal:AbortSignal){
  const load=async(name:string)=>{
   const response=await fetch(`/models/${name}.glb`,{signal});if(!response.ok)throw new Error(`Missing ${name}`);
   const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');scene.updateMatrixWorld(true);
   const mesh=scene.getObjectByProperty('isMesh',true) as T.Mesh|undefined;if(!mesh){disposeTree(scene);throw new Error(`Empty ${name}`);}
   const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);disposeTree(scene);g.computeBoundingBox();const size=g.boundingBox!.getSize(v(0,0,0));if(size.y<size.z*.4)g.rotateX(Math.PI/2);return g;
  };
  const models=await Promise.allSettled(['iris','loom'].map(load));
  if(signal.aborted||models.some(x=>x.status==='rejected')){models.forEach(x=>{if(x.status==='fulfilled')x.value.dispose();});if(!signal.aborted)throw Error('Chamber parts unavailable');return;}
  models.forEach((result,n)=>{if(result.status!=='fulfilled')return;
   const meshGeom=result.value,edges=new T.EdgesGeometry(meshGeom,22);const parent=n===0?plates:b;
   if(n===0){plates.remove(plateFallback);disposeTree(plateFallback);}
   for(let k=0;k<(n===0?5:4);k++){
    const l=new T.LineSegments(edges,new T.LineBasicMaterial({color:n===0?0xf9ae73:0xa5bfc8,transparent:true,opacity:.59}));
    const m=new T.Mesh(meshGeom,new T.MeshStandardMaterial({color:n===0?0x9a6041:0x73848b,metalness:.86,roughness:.28,transparent:true,opacity:.93,depthWrite:false}));
    const g=new T.Group();g.add(l,m);g.scale.setScalar(n===0?.59-k*.054:.42-k*.058);g.rotation.z=k*.21;if(n===1)g.rotation.x=1.4;g.position.set(0,n===0?0:(k-1.5)*.28,n===0?(k-2)*.16:0);parent.add(g);
   }
  });
 }
 const all=[dual,nodes,learning,evolution,action]; const opacity=new WeakMap<T.Material,number>();
 function weight(o:T.Group,value:number){o.visible=value>.008;if(!o.visible)return;o.traverse(c=>{const mat=(c as T.Mesh).material as (T.Material|undefined);if(!mat||Array.isArray(mat))return;if(!opacity.has(mat))opacity.set(mat,mat.opacity);mat.opacity=value*opacity.get(mat)!;});}
 function animate(t:number,dt:number,agent:number,pulse:number){a.rotation.set(.34+Math.sin(t*.32)*.14,t*.18,.23);b.rotation.set(-.18,t*-.24,-.18);glow.position.set(Math.sin(t*1.2)*.67,Math.sin(t*2.4)*.22,.14);nodes.rotation.y=Math.sin(t*.29)*.24;helpers.forEach((g,i)=>{g.rotation.set(t*.23+i,t*.28,0);g.scale.lerp(v(1,1,1).multiplyScalar(i===agent?1.31:1),Math.min(1,dt*7));cores[i].material.color.setHex(i===agent?0xffeac7:0xa3b0b4);});learning.rotation.y=Math.sin(t*.37)*.19;for(const g of growing)g.geometry.setDrawRange(0,Math.min(43,g.geometry.drawRange.count+dt*61));evolution.rotation.set(t*.06-.12,t*.12,.13);action.rotation.y=Math.sin(t*.39)*.15;action.scale.setScalar(1+pulse*.16);}
 return {all,helpers,loadPlate,weight,animate,setPath};
}
export function disposeTree(root:T.Object3D){const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>();root.traverse(o=>{const ob=o as T.Mesh;if(ob.geometry)g.add(ob.geometry);if(ob.material)for(const x of (Array.isArray(ob.material)?ob.material:[ob.material]))m.add(x);});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());}
