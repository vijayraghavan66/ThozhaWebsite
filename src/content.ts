export const source='https://github.com/vijayraghavan66/markthozha';
export const branch=source+'/tree/thozha-3.0';
export const matrix=branch+'/docs/THOZHA_3_FEATURE_MATRIX.md';
export const chapters = [
 {name:'The signal',title:'THOZHA',tag:'THE AWAKENING',desc:'An intelligence you can shape.',note:'A presence in the dark. You decide when it comes into focus.'},
 {name:'Formation',title:'Into\nfocus.',tag:'ORIGIN SIGNAL',desc:'A field of particles gathers into a familiar shape. Not a person. A presence.',note:'A study in digital consciousness.'},
 {name:'Consciousness',title:'It hears\nyou.',tag:'VOICE / 02',desc:'Gemini Live is designed to make speaking with Thozha feel natural. Live voice still needs verification in the current build.',note:'Voice interface'},
 {name:'Two minds',title:'Two minds.',tag:'DUAL CORE / 03',desc:'Gemini for conversation. GPT through authenticated Codex for complex execution. Two different roles inside one personal assistant.',note:'A · Gemini Live / B · Codex CLI'},
 {name:'Autonomy',title:'One thought.\nMany hands.',tag:'AGENT NETWORK / 04',desc:'Specialists can research, build and check work. A durable task engine tracks progress and recovers work after interruption.',note:'Interactive depiction · not live agent activity'},
 {name:'Action',title:'Reach\ninto it.',tag:'DESKTOP ACTION / 05',desc:'Thozha implements macOS Accessibility actions and a HeyClicky-inspired ghost cursor. This fictional console leaves your desktop untouched.',note:'Browser-only simulation'},
 {name:'Teaching',title:'Leave\na trace.',tag:'LEARNING STUDY / 06',desc:'Teach Mode has a first local implementation that proposes reviewable workflow steps. Observation is limited and device acceptance is still pending.',note:'Interactive concept · nothing is saved'},
 {name:'Evolution',title:'Nothing\nstands still.',tag:'MEMORY / 07',desc:'Reviewed memory and reusable workflows are implemented. The optional Android transport exists in source but still needs physical pairing acceptance. Smart-home integration is future work.',note:'Persistence and adaptation'},
 {name:'Identity',title:'THOZHA',tag:'THE AWAKENING / 08',desc:'What it becomes is up to you.',note:'A personal assistant, built to be shaped.'}
] as const;
export const agents = [
 ['Research','Collects source evidence and synthesizes findings.'],['Development','Builds project artifacts in a scoped workspace.'],['Verification','Checks the result separately and reports failures.'],['Planning','Coordinates dependencies and execution order.'],['Computer use','Uses bounded screen and native desktop actions.']
] as const;
