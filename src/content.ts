export const source='https://github.com/vijayraghavan66/markthozha';
export const branch=source+'/tree/thozha-3.0';
export const matrix=branch+'/docs/THOZHA_3_FEATURE_MATRIX.md';
export const chapters = [
 {name:'Before existence',title:'THOZHA',tag:'THE AWAKENING',desc:'An intelligence you can shape.',note:'Before intelligence, there was possibility.'},
 {name:'The awakening',title:'A presence\ntakes form.',tag:'ORIGIN SIGNAL',desc:'A field of particles gathers into a familiar shape. Not a person. A presence.',note:'A study in digital consciousness.'},
 {name:'Consciousness',title:'Understanding\nis only the\nbeginning.',tag:'VOICE / 02',desc:'Gemini Live is designed to make speaking with Thozha feel natural. Live voice still needs verification in the current build.',note:'Voice interface'},
 {name:'Two minds',title:'Two minds.\nOne intelligence.',tag:'DUAL CORE / 03',desc:'Gemini for conversation. GPT through authenticated Codex for complex execution. Two different roles inside one personal assistant.',note:'A · Gemini Live / B · Codex CLI'},
 {name:'Autonomy',title:'One request.\nMany capabilities.',tag:'AGENT NETWORK / 04',desc:'Specialists can research, build and check work. A durable task engine tracks progress and recovers work after interruption.',note:'Interactive depiction · not live agent activity'},
 {name:'Action',title:'Intelligence\nthat acts.',tag:'DESKTOP ACTION / 05',desc:'Thozha implements macOS Accessibility actions and a HeyClicky-inspired ghost cursor. This fictional console leaves your desktop untouched.',note:'Browser-only simulation'},
 {name:'Teaching',title:'Teach it.\nShape it.\nMake it yours.',tag:'LEARNING STUDY / 06',desc:'Teach Mode has a first local implementation that proposes reviewable workflow steps. Observation is limited and device acceptance is still pending.',note:'Interactive concept · nothing is saved'},
 {name:'Evolution',title:'Intelligence\nshould never\nstand still.',tag:'MEMORY / 07',desc:'Reviewed memory and reusable workflows are implemented. The optional Android transport exists in source but still needs physical pairing acceptance. Smart-home integration is future work.',note:'Persistence and adaptation'},
 {name:'Identity',title:'THOZHA',tag:'THE AWAKENING / 08',desc:'More than an assistant.',note:'An intelligence that grows with you.'}
] as const;
export const agents = [
 ['Research','Collects source evidence and synthesizes findings.'],['Development','Builds project artifacts in a scoped workspace.'],['Verification','Checks the result separately and reports failures.'],['Planning','Coordinates dependencies and execution order.'],['Computer use','Uses bounded screen and native desktop actions.']
] as const;
