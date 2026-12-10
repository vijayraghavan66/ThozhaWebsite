import * as T from 'three';
import {figure,dust} from './particles';
import {sculptures,disposeTree} from './sculptures';
export interface World{setScroll(p:number):void;setAgent(i:number):void;setPath(path:number[]):void;pulse():void;start():void;dispose():void}
export const shots=[
 // x/y of camera, distance, figure yaw, formation, figure opacity, neural signal, arm reach
 [-.01,.16,4.10,-.35,.96,1,.08,0],[-.08,.13,3.68,-.42,1,1,.27,0],[-.22,.71,2.68,-.66,1,1,.77,0],[-.07,.06,4.02,-.16,.51,.12,.25,0],
 [.18,.10,4.18,.28,.63,.09,.28,0],[.26,.17,3.62,.35,1,.86,.26,1],[-.08,.22,4.02,-.22,.85,.48,.72,0],[.12,.19,4.45,.64,.77,.63,.84,0],[-.04,.12,4.17,-.32,.99,.67,.11,0]
];
const bell=(d:number)=>1-T.MathUtils.smoothstep(Math.abs(d),.20,.91);
export async function createWorld(canvas:HTMLCanvasElement,onLoss:()=>void):Promise<World>{
 const abort=new AbortController(),signal=abort.signal;
 let timer=window.setTimeout(()=>abort.abort(),9000);
 const bytes=await (async()=>{try{const res=await fetch('/models/presence.bin',{signal});if(!res.ok)throw new Error('Portrait missing');return await res.arrayBuffer();}finally{clearTimeout(timer);}})();
 if(bytes.byteLength!==1416000)throw new Error('Invalid portrait asset');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'}); renderer.setClearColor(0,0);
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,35), character=figure(new Int16Array(bytes)), floating=dust(), sets=sculptures(), root=new T.Group();
 const {uniforms:u}=character;
 root.add(character.mesh,...sets.all);scene.add(root,floating,new T.HemisphereLight(0xe4dcff,0x292436,1.85));const spot=new T.DirectionalLight(0xf1dbff,2.65);spot.position.set(-3,4,4);scene.add(spot);
 canvas.dataset.resonator='loading';timer=window.setTimeout(()=>abort.abort(),6500);
 void sets.loadPlate(signal).then(()=>{if(!stopped&&!signal.aborted)canvas.dataset.resonator='loaded';}).catch(()=>{if(!stopped)canvas.dataset.resonator='procedural';}).finally(()=>clearTimeout(timer));
 const pointer=new T.Vector2(5,5),velocity=new T.Vector2(), pointerTarget=new T.Vector2(5,5), local=new T.Vector3(), mouseRay=new T.Vector2();
 const mobile=()=>innerWidth<=760;const quality=new URLSearchParams(location.search).get('quality');let level=quality==='low'?0:quality==='high'?2:mobile()?0:2;
 let time=0,sel=0,target=0,p=0,charge=0,hold=0,power=0,pressed=false,scrolling=false,stopped=false,started=false,raf=0,last=0,streak=0,sampleStart=0;
 const counts=[25500,64000,118000], DPR=[1,1.23,1.52];const frameTimes:number[]=[];
 const profiler=new URLSearchParams(location.search).has('profile');
 const start=performance.now();let revision=0;
 function fit(){if(mobile()&&!quality)level=0;const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,DPR[level]));renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();character.mesh.geometry.setDrawRange(0,counts[level]);u.pixel.value=renderer.getPixelRatio();u.aspect.value=camera.aspect;}
 function update(now:number){
  raf=0;if(stopped||document.hidden)return;if(!sampleStart)sampleStart=now;
  const elapsed=last?now-last:0;last=now;const dt=Math.min(.045,elapsed/1000||.016);time+=dt;
  if(elapsed>0){frameTimes.push(elapsed);if(frameTimes.length>1200)frameTimes.shift();}
  if(!quality&&now-sampleStart>2100&&frameTimes.length>35){const tail=frameTimes.slice(-45);if(tail.filter(x=>x>25).length>tail.length*.57){if(++streak>=2&&level>0){level--;fit();streak=0;}}else streak=0;sampleStart=now;}
  p=T.MathUtils.damp(p,target,7.6,dt);const x=Math.min(8,p),index=Math.floor(x),y=T.MathUtils.smoothstep(x-index,0,1),a=shots[index],b=shots[Math.min(8,index+1)];
  const shot=(i:number)=>T.MathUtils.lerp(a[i],b[i],y);
  const m=mobile(),ratio=T.MathUtils.clamp(camera.aspect,.60,2.05);
  camera.position.set(shot(0),shot(1),shot(2)+(m?.55:0));camera.lookAt(0,shot(1)*.78,0);
  root.position.set(m?0:(camera.position.z*.34*ratio*.37),m?.57:-.09,0);
  root.scale.setScalar(m?.88:1.12);
  character.mesh.rotation.set(-.028+Math.sin(time*.38)*.018,shot(3)+Math.sin(time*.51)*.040, .018+Math.sin(time*.34)*.011);
  character.mesh.position.y=(p>1.5?bell(p-2)*-.46:0);character.mesh.position.x=p>1.5?bell(p-2)*.10:0;
  charge=T.MathUtils.damp(charge,0,2.7,dt);hold=T.MathUtils.damp(hold,pressed?1:0,9.5,dt);power=T.MathUtils.damp(power,0,3.4,dt);pointer.lerp(pointerTarget,1-Math.exp(-dt*12));
  u.time.value=time;u.form.value=shot(4)-bell(p-1)*(.25*Math.exp(-time*.62));u.vis.value=shot(5);u.signal.value=shot(6);u.pose.value=shot(7);u.cursor.value.copy(pointer);u.force.value=power;u.hold.value=hold;u.pulse.value=charge;
  // A restrained opening: retain an identifiable latent figure and let loose sample orbits settle.
  if(p<.28)u.form.value-=.085*Math.exp(-time*.72);
  floating.rotation.y=Math.sin(time*.10)*.037+pointer.x*.004;floating.rotation.x=Math.sin(time*.14)*.027;
  sets.all.forEach((group,i)=>sets.weight(group,bell(p-[3,4,6,7,5][i])));sets.animate(time,dt,sel,charge);
  renderer.render(scene,camera);
  canvas.dataset.particles=String(counts[level]);if(profiler){(window as Window&{thozhaProfile?:object}).thozhaProfile={quality:level,frames:frameTimes,particles:counts[level],dpr:renderer.getPixelRatio(),draws:renderer.info.render.calls,points:renderer.info.render.points,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,msSinceWorldCreated:now-start,visibilityRevision:revision};}
  raf=requestAnimationFrame(update);
 }
 function aim(e:PointerEvent){pointerTarget.set((e.clientX/innerWidth)*2-1,1-e.clientY/innerHeight*2);}
 function permit(e:PointerEvent){return !(e.target instanceof Element&&e.target.closest('a,button,input,.index'));}
 function move(e:PointerEvent){if(e.pointerType==='touch'&&!pressed)return;const px=pointerTarget.x,py=pointerTarget.y;aim(e);velocity.set(pointerTarget.x-px,pointerTarget.y-py);power=Math.max(power,Math.min(1,.12+velocity.length()*3.4));}
 let sx=0,sy=0;
 function down(e:PointerEvent){if(e.button!==0||!permit(e))return;pressed=true;scrolling=false;sx=e.clientX;sy=e.clientY;aim(e);}
 function up(e:PointerEvent){const was=pressed;pressed=false;if(!was||scrolling||e.type!=='pointerup'||Math.hypot(e.clientX-sx,e.clientY-sy)>9||Math.abs(p-4)>.48)return;
  mouseRay.set(e.clientX,e.clientY);let nearest=-1,best=45;
  sets.helpers.forEach((obj,i)=>{obj.getWorldPosition(local).project(camera);const d=mouseRay.distanceTo(velocity.set((local.x*.5+.5)*innerWidth,(-local.y*.5+.5)*innerHeight));if(d<best){best=d;nearest=i;}});
  if(nearest>=0)dispatchEvent(new CustomEvent('world-agent',{detail:nearest}));
 }
 function leave(){pressed=false;pointerTarget.set(5,5);}
 function visibility(){revision++;if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;}else if(started&&!raf&&!stopped){last=0;raf=requestAnimationFrame(update);}}
 function lost(e:Event){e.preventDefault();dispose();onLoss();}
 const events=new AbortController();const options={passive:true,signal:events.signal};
 addEventListener('resize',fit,options);addEventListener('pointermove',move,options);addEventListener('pointerdown',down,options);addEventListener('pointerup',up,options);addEventListener('pointercancel',up,options);addEventListener('blur',leave,options);document.documentElement.addEventListener('pointerleave',leave,options);document.addEventListener('visibilitychange',visibility,options);canvas.addEventListener('webglcontextlost',lost,{signal:events.signal});
 function dispose(){if(stopped)return;stopped=true;events.abort();abort.abort();clearTimeout(timer);cancelAnimationFrame(raf);disposeTree(scene);renderer.dispose();}
 fit();
 return {setScroll(v){target=v;if(!started)p=v;if(pressed&&Math.abs(v-p)>.08)scrolling=true;},setAgent(i){sel=i;},setPath(path){sets.setPath(path);},pulse(){charge=1;},start(){if(!started){started=true;if(!document.hidden)raf=requestAnimationFrame(update);}},dispose};
}
