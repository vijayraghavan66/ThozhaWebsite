import * as T from 'three';
/**
 * V4 shot list. One keyframe per scene (0–11); the camera and its optical target travel on
 * separate Catmull-Rom splines so cuts become continuous dolly moves.
 * Columns: position xyz, target xyz, fov, form (assembly), presence (character), morph (wordmark), systems (dual-intelligence weight), hall (how much architecture the shot uses).
 */
const shots:number[][]=[
 [0.0,1.6,12.5,  0.0,2.4,0.0, 27, .55,1,0,0,1],   // 00 Signal — low, far, the corridor and a forming presence
 [-1.55,3.35,4.6, .35,3.25,0.0, 30, 1,1,0,0,0],   // 01 Conversation — medium close-up in a void, shoulders to crown
 [2.1,3.6,1.6, -.6,3.62,-1.0, 30, 1,1,0,1,0],     // 02 Understanding — profile, the two minds open behind the head
 [4.6,6.6,7.6,   0.0,2.75,-1.2, 33, 1,.85,0,.35,0],   // 03 Delegation — high wide, agents leave the chest
 [-1.85,2.15,-4.0, -2.75,2.0,-10, 40, 1,.10,0,0,0.35],   // 04 The build — down the corridor, away from the figure
 [-1.05,3.95,-1.55, .9,3.1,3.2, 34, 1,1,0,0,0],   // 05 Desktop — over the shoulder
 [1.2,4.1,-2.9, -.2,3.3,1.8, 32, 1,1,0,.2,0],   // 06 While it works — from behind, the figure silhouetted against its own work
 [-3.3,1.70,4.4, 1.22,2.80,0.0, 36, 1,.15,0,0,0],   // 07 Verification — low tracking
 [0.15,2.95,6.4, 1.45,2.85,0.0, 34, 1,.55,0,0,0.25],   // 08 Handoff — figure left, reveal right
 [.6,7.9,3.3,    0.0,3.35,0.0, 36, 1,1,0,0,1],   // 09 Teach — from above, the learned path
 [0.0,3.72,2.7,  0.0,3.66,0.0, 30, 1,1,0,0,0],   // 10 Ready — calm frontal portrait
 [0.0,2.25,11.4, 0.0,2.15,0.0, 37, 1,0,1,0,0.8],   // 11 Wordmark
];
const curve=(j:number,mobile:boolean)=>new T.CatmullRomCurve3(shots.map(r=>{
 const p=new T.Vector3(r[j],r[j+1],r[j+2]);
 if(mobile&&j===0){const t=new T.Vector3(r[3],r[4],r[5]);p.sub(t).multiplyScalar(1.42).add(t);} // pull back on phones so anatomy keeps its scale
 return p;}),false,'catmullrom',.35);
const tracks={desk:[curve(0,false),curve(3,false)],phone:[curve(0,true),curve(3,true)]};
const focus=new T.Vector3();
export const SHOTS=shots.length-1;
export const envelope=(v:number,c:number,w=.9)=>1-T.MathUtils.smoothstep(Math.abs(v-c),.2,w);
export function direct(camera:T.PerspectiveCamera,v:number,mobile:boolean,parallax:T.Vector2){
 const i=Math.min(SHOTS-1,Math.floor(v)),f=v-i,x=T.MathUtils.smoothstep(f,0,1);
 const [track,gaze]=mobile?tracks.phone:tracks.desk;const q=(i+x)/SHOTS;
 track.getPoint(q,camera.position);gaze.getPoint(q,focus);
 const value=(j:number)=>T.MathUtils.lerp(shots[i][j],shots[i+1][j],x);
 const calm=1-envelope(v,11);camera.position.x+=parallax.x*.12*calm;camera.position.y+=parallax.y*.07*calm;
 camera.fov=value(6)+(mobile?7:0);camera.lookAt(focus);
 camera.rotateZ(Math.sin(q*Math.PI*3)*.012); // gentle banking, never a spin
 camera.updateProjectionMatrix();
 return {form:value(7),presence:value(8),morph:value(9),systems:value(10),hall:value(11)};
}
