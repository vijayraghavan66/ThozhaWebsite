/**
 * Gesture-directed cinematic navigation.
 *
 * One deliberate wheel / trackpad / touch / key gesture advances (or rewinds) exactly one authored beat.
 * The gesture's magnitude never sets playback speed: each transition plays with its own authored duration.
 *
 * States: idle → collecting → (intent) → transition → settling → idle
 *  - collecting: small deltas accumulate inside a short window, so slow deliberate scrolls still register.
 *  - transition: same-direction momentum is absorbed; a *fresh* opposite gesture retargets immediately.
 *  - settling: the momentum tail of the triggering swipe is absorbed until the wheel goes quiet
 *    or a new acceleration (fresh swipe) is detected.
 */
export type NavState='idle'|'collecting'|'transition'|'settling';
export type GestureConfig={threshold:number;window:number;quiet:number;fresh:number;minMs:number;maxMs:number;msPerTimeline:number};
export const defaults:GestureConfig={
 threshold:36,   // normalised px of accumulated delta that count as intent
 window:320,     // ms – deltas older than this are forgotten while collecting
 quiet:140,      // ms of wheel silence that ends a momentum tail
 fresh:1.8,      // |delta| growth vs. the decaying tail that marks a new swipe
 minMs:720, maxMs:1500, msPerTimeline:.24,
};
type Host={
 tolerance?:number;                     // resync units; host timelines default to milliseconds
 stops:readonly number[];               // timeline positions (ms) the camera rests on
 position():number;                     // current timeline position (ms)
 seek(ms:number):void;                  // render the timeline at ms
 onStep?(index:number,dir:1|-1):void;   // immediate acknowledgement hook (sound, UI)
 interrupt?():void;                     // stop autoplay etc.
 /** Optional authored duration (ms) for a move between two timeline positions. Recognition stays instant. */
 duration?(from:number,to:number):number;
 /** Optional authored easing curve (0..1 → 0..1). */
 ease?(k:number):number;
};
const ease=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

export class GestureNav{
 state:NavState='idle';enabled=true;index=0;steps=0;
 private acc=0;private accAt=0;private lastAt=0;private lastMag=0;private tailDir=0;private inTail=false;private decayed=false;private triggeredAt=-Infinity;
 private from=0;private to=0;private t0=0;private dur=0;private raf=0;
 constructor(private host:Host,private cfg:GestureConfig=defaults){}
 /** Nearest stop at or before the current position (used after free scroll / chapter jumps). */
 resync(){const p=this.host.position();let i=0;for(let j=0;j<this.host.stops.length;j++)if(this.host.stops[j]<=p+(this.host.tolerance??30))i=j;this.index=i;}
 get transitioning(){return this.state==='transition';}
 /** Normalised wheel delta (px). Returns true when the event was consumed. */
 wheel(dy:number,mode:number,now=performance.now()):boolean{
  if(!this.enabled)return false;
  const d=mode===1?dy*16:mode===2?dy*innerHeight:dy;const mag=Math.abs(d),dir=Math.sign(d) as 1|-1|0;if(!dir)return true;
  // A momentum tail is same-direction, arrives quickly and never grows. A fresh gesture is a pause,
  // a reversal, or a clear re-acceleration (mouse notches repeat at equal size with longer gaps).
  const gap=now-this.lastAt;
  const fresh=gap>this.cfg.quiet*2||dir!==this.tailDir||mag>this.lastMag*this.cfg.fresh+4||(gap>=90&&mag>=this.lastMag*.98&&(!this.inTail||this.decayed));
  if(this.inTail&&mag<this.lastMag*.9)this.decayed=true;
  this.lastAt=now;this.lastMag=mag;
  if(this.inTail&&(!fresh||(dir===this.tailDir&&!this.decayed&&now-this.triggeredAt<180)))return true;            // absorb the tail of the triggering swipe
  this.inTail=false;
  if(this.state==='transition'||this.state==='settling'){this.state='collecting';this.acc=0;}
  if(this.state==='idle'||now-this.accAt>this.cfg.window||Math.sign(this.acc)!==dir){this.acc=0;}
  this.state='collecting';this.acc+=d;this.accAt=now;
  if(Math.abs(this.acc)>=this.cfg.threshold){this.acc=0;this.tailDir=dir;this.inTail=true;this.decayed=false;this.triggeredAt=now;this.step(dir);}
  return true;
 }
 /** Discrete step (keyboard, touch swipe, buttons). */
 step(dir:1|-1){
  this.host.interrupt?.();
  const n=this.host.stops.length;
  // Retarget: reversing mid-transition goes back to the stop we left; same direction extends by one.
  // index is always the current *target*, so a reversal mid-flight returns to the beat we left.
  const base=this.index;
  const next=Math.max(0,Math.min(n-1,base+dir));
  if(next===this.index&&!this.raf){this.state='settling';return;}
  this.index=next;this.steps++;this.host.onStep?.(next,dir);this.go(this.host.stops[next]);
 }
 goto(i:number){this.inTail=false;this.host.interrupt?.();this.index=Math.max(0,Math.min(this.host.stops.length-1,i));this.go(this.host.stops[this.index]);}
 private go(ms:number){
  cancelAnimationFrame(this.raf);this.from=this.host.position();this.to=ms;this.t0=performance.now();
  this.dur=this.host.duration?this.host.duration(this.from,ms):Math.min(this.cfg.maxMs,Math.max(this.cfg.minMs,Math.abs(ms-this.from)*this.cfg.msPerTimeline));
  this.state='transition';const ez=this.host.ease??ease;
  const tick=(now:number)=>{const k=Math.min(1,(now-this.t0)/this.dur);this.host.seek(this.from+(this.to-this.from)*ez(k));
   if(k<1)this.raf=requestAnimationFrame(tick);else{this.raf=0;this.state='settling';setTimeout(()=>{if(this.state==='settling')this.state='idle';},this.cfg.quiet);}};
  this.raf=requestAnimationFrame(tick);
 }
 cancel(){cancelAnimationFrame(this.raf);this.raf=0;this.state='idle';}
}
