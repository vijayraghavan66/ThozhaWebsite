import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const text=stripTypeScriptTypes(readFileSync(new URL('../src/story.ts',import.meta.url),'utf8'));
const {story}=await import(`data:text/javascript,${encodeURIComponent(text)}`);
const root='artifacts/v3/speech';
const python=`${root}/venv/bin/python`;
const model=`${root}/en_US-libritts_r-medium.onnx`;
function run(command,args,input){const p=spawnSync(command,args,{input,encoding:'utf8'});if(p.status!==0)throw Error(`${command}: ${p.error||p.stderr}`);}
mkdirSync('public/voice',{recursive:true});
for(const [s,shot] of story.entries())for(const [i,[,speaker,text]] of shot.lines.entries()){
 const name=`${s}-${i}`,wav=`${root}/${name}.wav`;
 run(python,['-m','piper','--model',model,'--speaker',speaker==='Thozha'?'19':'85','--length-scale','1.02','--output-file',wav],text.replace('Vijay','Vijay').replace('Codex','Code-ex'));
 run('ffmpeg',['-loglevel','error','-y','-i',wav,'-af','highpass=f=85,lowpass=f=8500,alimiter=limit=0.85','-codec:a','libmp3lame','-b:a','80k',`public/voice/${name}.mp3`]);
}
