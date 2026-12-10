import * as T from 'three';
const mat=(color:number,roughness=.65,metalness=.35)=>new T.MeshStandardMaterial({color,roughness,metalness});
export function chamber(){
 const stage=new T.Group(), floorUniforms={heat:{value:.7},clock:{value:0},hit:{value:new T.Vector3()},impact:{value:0},dark:{value:0}};
 const ground=new T.Mesh(new T.PlaneGeometry(190,160),new T.ShaderMaterial({uniforms:floorUniforms,vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:`varying vec3 p;uniform vec3 hit;uniform float heat,clock,impact,dark;
 float hash(vec2 f){return fract(sin(dot(f,vec2(17.87,89.19)))*43758.5453);}
 void main(){vec2 q=p.xz;float r=length(q*vec2(1.,.92));float halo=exp(-r*r*.042);vec2 tiles=abs(fract(q/1.58)-.5);float seams=smoothstep(.477,.5,max(tiles.x,tiles.y));
 float grit=hash(floor(q*96.));float smear=exp(-abs(q.x*.9+.36)*2.)*exp(-abs(q.y)*.23)*.43;
 float bands=(.5+.5*sin(q.x*223.+q.y*12.))*smear;float impulse=exp(-distance(q,hit.xz)*2.4)*impact;
 vec3 base=vec3(.046,.050,.053)*(1.-smoothstep(3.,27.,r));vec3 warm=vec3(.46,.23,.093);
 vec3 c=base+(halo*.098+smear*.28+bands*.073+impulse*.34)*warm*heat;
 c*=1.-seams*.36;c+=grit*.018*(halo+.2);c*=1.-dark*.78;gl_FragColor=vec4(c,1.);}` }));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.06;stage.add(ground);
 const graphite=mat(0x282d30),ribs=mat(0x32383b),rim=mat(0x554e47,.43,.56),deck=mat(0x262526,.60,.56),inset=mat(0x181719);
 const orange=new T.MeshBasicMaterial({color:0xf49a53,toneMapped:false});const muted=new T.MeshBasicMaterial({color:0x7f6954,toneMapped:false});
 function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material,parent=stage){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
 function cyl(r:number,h:number,y:number,m:T.Material){const o=new T.Mesh(new T.CylinderGeometry(r,r,h,96,1),m);o.position.y=y;stage.add(o);return o;}
 cyl(2.54,.16,-.055,graphite);cyl(2.35,.04,.036,rim);cyl(2.28,.046,.066,deck);cyl(2.08,.027,.09,inset);
 for(const [r,th,color] of [[2.33,.009,0xe79451],[2.10,.010,0xc58047],[1.58,.005,0x8e6541],[.91,.004,0x705a48]] as const){const ring=new T.Mesh(new T.TorusGeometry(r,th,6,150),new T.MeshBasicMaterial({color,toneMapped:false}));ring.rotation.x=Math.PI/2;ring.position.y=.111;stage.add(ring);}
 const axle=new T.Group();stage.add(axle);
 const ticks=new T.InstancedMesh(new T.BoxGeometry(.012,.007,.057),muted,110);const dummy=new T.Object3D();
 for(let i=0;i<110;i++){let a=i/110*Math.PI*2;dummy.position.set(Math.sin(a)*1.92,.114,Math.cos(a)*1.92);dummy.rotation.y=a;dummy.scale.z=i%5===0?1.65:.48;dummy.updateMatrix();ticks.setMatrixAt(i,dummy.matrix);}axle.add(ticks);
 // Soundstage architecture: eight trabeated bays converge on a single vertical cut of light.
 for(let n=0;n<9;n++){
  const z=2-n*3.4, w=5.5+n*.065;
  for(const s of [-1,1]){
   box(.72,9.7,1.11,w*s,4.8,z,graphite);box(.12,9.48,1.17,s*(w-.38),4.8,z,ribs);
   box(2.55,.33,1.2,s*(w+.38),.26,z,ribs);box(2.1,.35,1.22,s*(w-.22),8.77,z,ribs).rotation.z=s*.52;
   if(n%2===0)box(.044,.86,.045,s*(w-.37),.57,z+.59,n===0?orange:muted);
  }
  box(w*2+.86,.8,1.03,0,9.36,z,graphite);
 }
 for(const s of [-1,1]){box(.28,10.5,48,s*7.2,5.1,-14,graphite);box(.06,.02,41,s*4.95,-.035,-15,muted);}
 box(12,12,.28,0,5.8,-31,inset);
 const gate=new T.Group();gate.position.set(0,0,-8.7);stage.add(gate);
 for(const s of [-1,1]){box(2.32,8.35,.61,s*1.30,3.97,0,graphite,gate);box(.18,8.12,.68,s*.22,4.1,.01,rim,gate);}
 const shutters=gate.children.filter((_,i)=>i%2===0);
 const slit=box(.105,8.06,.04,0,4.10,.05,orange,gate);
 const beamUniforms={heat:{value:.75},clock:{value:0}};
 const beam=new T.Mesh(new T.PlaneGeometry(10,9.2),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:beamUniforms,vertexShader:`varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 uv0;uniform float heat,clock;void main(){float x=abs(uv0.x-.5);float a=exp(-x*24.)*.26+exp(-x*x*52.)*.10;float fade=smoothstep(0.,.22,uv0.y)*(1.-smoothstep(.77,1.,uv0.y));a*=fade*(.92+.08*sin(uv0.y*33.+clock*.65));gl_FragColor=vec4(1.,.49,.25,a*heat);}`}));
 beam.position.set(0,4.22,-8.24);stage.add(beam);
 const key=new T.SpotLight(0xffbc82,115,28,.54,.84,1.3);key.position.set(-3.8,6,2.7);key.target.position.set(0,2.1,0);stage.add(key,key.target);
 const cold=new T.PointLight(0xaebacc,46,23,1.45);cold.position.set(3.4,4,1.3);stage.add(cold);
 const back=new T.PointLight(0xff843a,138,22,1.45);back.position.set(0,3.85,-6);stage.add(back,new T.HemisphereLight(0xb9c4cc,0x4e5050,.77));
 const fog=new T.FogExp2(0x101113,.035);
 let t=191;const ran=()=>((t=(Math.imul(t,1664525)+1013904223)>>>0)/4294967296);
 const pos=new Float32Array(2200*3);for(let i=0;i<pos.length;i+=3){pos[i]=(ran()-.5)*19;pos[i+1]=ran()*9;pos[i+2]=2-ran()*28;}
 const ash=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3)),new T.PointsMaterial({color:0xd09a72,size:.017,opacity:.46,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));stage.add(ash);
 function dress(p:number,time:number,heat:number,finale:number,hit:T.Vector3,force:number,opening:number){shutters[0].position.x=-1.30-opening*.54;shutters[1].position.x=1.30+opening*.54;floorUniforms.heat.value=heat;floorUniforms.clock.value=time;floorUniforms.hit.value.copy(hit);floorUniforms.impact.value=force;floorUniforms.dark.value=finale;beamUniforms.heat.value=heat*(1.-finale*.88);beamUniforms.clock.value=time;slit.scale.x=.55+heat*.42+opening*4;key.intensity=63+heat*49;back.intensity=31+heat*51;cold.intensity=34+(1-heat)*27;ash.position.y=Math.sin(time*.16)*.26;axle.rotation.y=p*.1;}
 return {stage,fog,dress};
}
