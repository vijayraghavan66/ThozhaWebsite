import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import {particleCharacter,performer,type Joint} from './character';
import {chamber} from './chamber';
import {direct,envelope} from './camera';
import {sculptures,disposeTree} from './sculptures';
export interface World{setScroll(p:number):void;setAgent(i:number):void;setPath(path:number[]):void;setVoice(level:number):void;pulse():void;start():void;dispose():void}
export async function createWorld(canvas:HTMLCanvasElement,onLoss:()=>void):Promise<World>{
 const abort=new AbortController(),signal=abort.signal;
 const timeout=window.setTimeout(()=>abort.abort(),10000);
 const get=async(path:string)=>{const res=await fetch(path,{signal});if(!res.ok)throw Error(`Missing ${path}`);return res;};
 const [bytes,joints,surface]=await Promise.all([(awaiting('/models/skin.bin',r=>r.arrayBuffer())),awaiting<Joint[]>('/models/rig.json',r=>r.json()),awaiting('/models/shell.bin',r=>r.arrayBuffer())]).finally(()=>clearTimeout(timeout));
 function awaiting<V>(path:string,read:(r:Response)=>Promise<V>){return get(path).then(read);}
 await document.fonts.load('700 254px Barlow');
 if(bytes.byteLength!==3024000||joints.length!==163)throw Error('Invalid character pack');
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.08,120),space=chamber(),rig=performer(joints),body=particleCharacter(new Int16Array(bytes),new Int16Array(surface),rig);
 scene.background=new T.Color(0x101214);scene.fog=space.fog;scene.add(space.stage,body.shell,body.points);
 const sets=sculptures();scene.add(...sets.all);sets.all.forEach((g,i)=>{g.position.set(i===4?1:i===0?.28:0,i===4?2.68:2.72,i===4?.9:0);g.scale.setScalar([1.40,1.76,1.63,2.63,.74][i]);});
 canvas.dataset.resonator='loading';
 let env:T.Texture|undefined;
 void sets.loadPlate(signal).then(()=>{if(!stopped)canvas.dataset.resonator='loaded';}).catch(()=>{if(!stopped)canvas.dataset.resonator='procedural';});
 void new HDRLoader().loadAsync('/models/studio-small-09.hdr').then(texture=>{if(stopped){texture.dispose();return;}env=texture;env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.47;scene.environmentRotation.y=.61;}).catch(()=>{});
 const quality=new URLSearchParams(location.search).get('quality'),profiler=new URLSearchParams(location.search).has('profile'),mobile=()=>innerWidth<=760;
 let level=quality==='low'?0:quality==='high'?2:mobile()?0:2;
 const counts=[42000,72000,108000],dprs=[1.08,1.25,1.56],frameTimes:number[]=[];
 const ndc=new T.Vector2(4,4),look=new T.Vector2(),ray=new T.Raycaster(),hit=new T.Vector3(20,20,20),aim=new T.Vector3(20,20,20),plane=new T.Plane(new T.Vector3(0,0,1),-.22),local=new T.Vector3(),floor=new T.Vector3(),drag=new T.Vector3(),delta=new T.Vector3();
 let activation=0,activeTarget=0,voice=0,voiceTarget=0;
 let force=0,hold=0,power=0,pressed=false,dragging=false,hitActive=false,sx=0,sy=0,sel=0,target=0,p=0,charge=0,time=0,raf=0,last=0,stopped=false,started=false,streak=0,sample=0,revision=0;
 const start=performance.now();
 function fit(){if(mobile()&&!quality)level=0;const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,dprs[level]));renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);body.points.geometry.setDrawRange(0,counts[level]);body.u.uPixel.value=renderer.getPixelRatio();body.u.uLetterScale.value=Math.min(1,camera.aspect*.93);canvas.dataset.particles=String(counts[level]);}
 function update(now:number){
  raf=0;if(stopped||document.hidden)return;
  const elapsed=last?now-last:0;last=now;const dt=Math.min(.05,elapsed/1000||.016);time+=dt;
  if(elapsed){frameTimes.push(elapsed);if(frameTimes.length>1200)frameTimes.shift();}
  if(!sample)sample=now;if(!quality&&now-sample>2200&&frameTimes.length>45){const tail=frameTimes.slice(-45);if(tail.filter(x=>x>24).length>25){if(++streak>=2&&level>0){level--;fit();streak=0;}}else streak=0;sample=now;}
  p=T.MathUtils.damp(p,target,6.8,dt);if(Math.abs(p-target)<.00025)p=target;
  look.lerp(hitActive?ndc:zero,1-Math.exp(-dt*4));const shot=direct(camera,p,mobile(),look);
  camera.updateMatrixWorld();
  if(hitActive){ray.setFromCamera(ndc,camera);if(ray.ray.intersectPlane(plane,aim)){hit.lerp(aim,1-Math.exp(-dt*14));floor.set(aim.x,0,aim.z);}else hitActive=false;}
  if(!hitActive)hit.lerp(outside,1-Math.exp(-dt*6));
  power=T.MathUtils.damp(power,0,4.4,dt);force=T.MathUtils.damp(force,power,11,dt);hold=T.MathUtils.damp(hold,pressed?1:0,9,dt);charge=T.MathUtils.damp(charge,0,2.3,dt);
  voice=T.MathUtils.damp(voice,voiceTarget,11,dt);rig.pose(p,time,look,hold,voice);
  const u=body.u;u.uTime.value=time;u.uForm.value=shot.form-(p<1?.11*Math.exp(-time*.78)*(1-p):0);u.uPresence.value=shot.presence;u.uMorph.value=shot.morph;u.uSignal.value=.22+envelope(p,2)*.70+envelope(p,6)*.37;u.uHit.value.copy(hit);u.uHold.value=hold;u.uForce.value=force;u.uPulse.value=charge;
  const opacity=T.MathUtils.smoothstep(u.uForm.value,.82,.985)*shot.presence*(1-shot.morph);body.shell.visible=opacity>.055;body.shellOpacity.value=opacity*.96;body.shell.material.depthWrite=opacity>.63;
  activation=T.MathUtils.damp(activation,activeTarget,4.1,dt);
  space.dress(p,time,shot.heat,shot.morph,floor,force*.9+charge,activation*envelope(p,5));
  const weights=[envelope(p,3),envelope(p,4),envelope(p,6),envelope(p,7),envelope(p,5,.73)];
  sets.all.forEach((group,i)=>sets.weight(group,weights[i]));
  const action=sets.all[4];action.position.lerp(local.copy(rig.hand).add(offset).add(drag),1-Math.exp(-dt*10));if(!pressed)drag.multiplyScalar(Math.exp(-dt*4.6));
  sets.animate(time,dt,sel,charge);renderer.render(scene,camera);
  if(profiler){canvas.dataset.shot=String(Math.round(p));canvas.dataset.pose=p.toFixed(3);}
  if(profiler)(window as Window&{thozhaProfile?:object}).thozhaProfile={quality:level,frames:frameTimes,particles:counts[level],dpr:renderer.getPixelRatio(),draws:renderer.info.render.calls,points:renderer.info.render.points,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,msSinceWorldCreated:now-start,visibilityRevision:revision,pose:p,hold,force,hand:rig.hand.toArray(),camera:camera.position.toArray()};
  raf=requestAnimationFrame(update);
 }
 const zero=new T.Vector2(),outside=new T.Vector3(20,20,20),offset=new T.Vector3(.07,.16,.10);
 function pointer(e:PointerEvent){const x=e.clientX/innerWidth*2-1,y=1-e.clientY/innerHeight*2;power=Math.max(power,hitActive?Math.min(1,.11+Math.hypot(x-ndc.x,y-ndc.y)*6):.17);ndc.set(x,y);hitActive=true;}
 function move(e:PointerEvent){if(e.pointerType==='touch'&&!pressed)return;pointer(e);if(dragging&&pressed){delta.copy(aim).sub(grab);drag.copy(delta).clampLength(0,.8);}}
 const grab=new T.Vector3(),proxy=new T.Sphere(new T.Vector3(),.47);
 function down(e:PointerEvent){if(e.button!==0||e.target instanceof Element&&e.target.closest('a,button,input,.index'))return;pressed=true;sx=e.clientX;sy=e.clientY;pointer(e);if(Math.abs(p-5)<.58){ray.setFromCamera(ndc,camera);proxy.center.copy(sets.all[4].position);proxy.radius=.53;dragging=ray.ray.intersectsSphere(proxy);if(dragging){ray.ray.intersectPlane(plane,grab);aim.copy(grab);}}}
 function up(e:PointerEvent){const was=pressed;pressed=false;dragging=false;if(e.pointerType==='touch')hitActive=false;if(!was||e.type!=='pointerup'||Math.hypot(e.clientX-sx,e.clientY-sy)>9||Math.abs(p-4)>.48)return;
  ray.setFromCamera(ndc,camera);let nearest=-1,best=Infinity;sets.helpers.forEach((o,i)=>{o.getWorldPosition(proxy.center);proxy.radius=.54;const point=ray.ray.intersectSphere(proxy,local);if(point){const d=point.distanceTo(ray.ray.origin);if(d<best){best=d;nearest=i;}}});if(nearest>=0)dispatchEvent(new CustomEvent('world-agent',{detail:nearest}));}
 function leave(){pressed=false;dragging=false;hitActive=false;}
 function visibility(){revision++;if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;leave();}else if(started&&!raf&&!stopped)raf=requestAnimationFrame(update);}
 const events=new AbortController(),opt={passive:true,signal:events.signal};
 addEventListener('resize',fit,opt);addEventListener('pointermove',move,opt);addEventListener('pointerdown',down,opt);addEventListener('pointerup',up,opt);addEventListener('pointercancel',up,opt);addEventListener('blur',leave,opt);document.documentElement.addEventListener('pointerleave',leave,opt);document.addEventListener('visibilitychange',visibility,opt);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();dispose();onLoss();},{signal:events.signal});
 function dispose(){if(stopped)return;stopped=true;events.abort();abort.abort();cancelAnimationFrame(raf);rig.dispose();disposeTree(scene);env?.dispose();renderer.dispose();}
 fit();return {setScroll(v){target=T.MathUtils.clamp(v,0,8);if(!started)p=target;},setAgent(i){sel=i;},setPath:sets.setPath,setVoice(v){voiceTarget=v;},pulse(){charge=1;activeTarget=1-activeTarget;},start(){if(!started){started=true;if(!document.hidden)raf=requestAnimationFrame(update);}},dispose};
}
