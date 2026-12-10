import {story} from './story';

/** One audio channel. Continuous playback can resume at an offset; backward navigation is silent. */
export class Voice {
 private context?:AudioContext;
 private analyser?:AnalyserNode;
 private gain?:GainNode;
 private samples=new Uint8Array(256);
 private waveform=new Float32Array(256);
 envelope(){
  if(!this.enabled||!this.analyser||this.player.paused||this.player.ended)return 0;
  this.analyser.getFloatTimeDomainData(this.waveform);
  let energy=0;for(const sample of this.waveform)energy+=sample*sample;
  return Math.min(1,Math.max(0,(Math.sqrt(energy/this.waveform.length)-.012)*6));
 }
 private player=new Audio();
 private current='';
 private stopped=new Set<string>();
 private preloads=new Map<string,HTMLAudioElement>();
 enabled=false;
 constructor(){this.player.preload='none';}
 async enable(){
  if(!this.context){
   this.context=new AudioContext();this.analyser=this.context.createAnalyser();this.analyser.fftSize=256;
   this.gain=this.context.createGain();this.context.createMediaElementSource(this.player).connect(this.analyser).connect(this.gain).connect(this.context.destination);
  }
  await this.context.resume();this.enabled=true;this.warm(0);
 }
 warm(index:number){if(!this.enabled)return;story[index]?.lines.forEach((_,n)=>{const key=`${index}-${n}`;if(this.preloads.has(key))return;const a=new Audio(`/voice/${key}.mp3`);a.preload='auto';this.preloads.set(key,a);});}
 volume(value:number){if(this.gain)this.gain.gain.value=value;}
 mute(){this.enabled=false;this.pause();}
 pause(){this.player.pause();}
 reset(){this.pause();this.current='';this.stopped.clear();}
 play(index:number,line:number,offset=0,continuous=false){
  if(!this.enabled||document.hidden||line<0)return;
  const key=`${index}-${line}`;if(!continuous&&this.stopped.has(key))return;
  if(key===this.current&&!this.player.paused)return;
  if(this.current!==key){this.player.pause();this.current=key;this.player.src=`/voice/${key}.mp3`;}
  if(this.player.ended)return;
  if(continuous){try{this.player.currentTime=Math.max(0,offset);}catch{/* waits for metadata */}}
  this.stopped.add(key);void this.player.play().catch(()=>{});
 }
 meter(){if(!this.enabled||!this.analyser||this.player.paused)return [0,0,0,0,0,0,0,0];this.analyser.getByteFrequencyData(this.samples);return Array.from({length:8},(_,i)=>{const n=2+i*3;return (this.samples[n]+this.samples[n+1]+this.samples[n+2])/765;});}
}
