import { readSetting } from "../shared/storage-migration.js";
const KEY = 'hannes-personality-v1';
export function normalizePersonality(v = {}) {
  return { enabled: v?.enabled !== false, frequency: ['quiet','normal','chatty','foreman'].includes(v?.frequency) ? v.frequency : 'quiet', cheekiness: Number.isFinite(v?.cheekiness) ? Math.max(0,Math.min(100,v.cheekiness)) : 65 };
}
const lines = {
  save: [['Project saved. Excellent work!', 'Safety first. Even paperclips know that.'], ['Safely tucked away.', 'Look at us, being responsible!']],
  export: [['Another world built. Good job!', 'The terrain has officially left the building.'], ['Export complete. Nice work!', 'Not bad for a crew with one paperclip.']],
  complete: [['Terrain ready. Nicely done!', 'Now that is what I call engineering!'], ['Calculation complete.', 'The terrain survived our experiments!']],
  recovered: [['All clear. Great troubleshooting!', 'See? I knew we could fix it!'], ['Connection restored. Nice work!', 'Crisis over. Hard hat stays on.']],
  waiting: [['Still calculating. Hang in there.', 'Should I get us some coffee?'], ['The terrain is still processing.', 'Those mountains are taking their sweet time.']],
  align: [['Nice and tidy!', 'Beautiful! Finally, some organization.'], ['Nodes neatly arranged.', 'My inner paperclip approves.']],
  undo: [['Trying another approach?', 'Plot twist! Back we go.'], ['Undo complete.', 'The terrain has changed its mind again.']],
  idle: [['Ready whenever you are.', 'Just supervising the mountains.'], ['Time for a little rest.', 'Do paperclips get coffee breaks?']]
};
export function createPersonality({storage, random = Math.random, now = Date.now} = {}) {
  let settings = normalizePersonality();
  try { settings = normalizePersonality(JSON.parse(readSetting(storage, KEY))); } catch {}
  let last = -Infinity; const seen = new Map();
  return { get settings(){return {...settings};}, update(v){settings=normalizePersonality({...settings,...v}); try{storage.setItem(KEY,JSON.stringify(settings));}catch{}}, comment(action) {
    const pool=lines[action], time=now();
    if (!settings.enabled || !pool) return null;
    if (settings.frequency === "quiet" && !["save", "export", "recovered", "waiting"].includes(action)) return null;
    const gap={quiet:90000,normal:35000,chatty:15000,foreman:7000}[settings.frequency];
    if(time-last<gap && action!=='recovered') return null;
    if(time-(seen.get(action)?.time ?? -Infinity)<gap) return null;
    const previous=seen.get(action)?.text;
    const options=pool.map(pair=>pair[random()*100<settings.cheekiness?1:0]).filter(text=>text!==previous);
    const text=options[Math.floor(random()*options.length)] || pool.flat().find(t=>t!==previous);
    last=time; seen.set(action,{time,text}); return text;
  }};
}
export const personality=createPersonality({storage:(()=>{try{return globalThis.localStorage;}catch{}})()});
export function bindPersonalitySettings(doc=document){
  const enabled=doc.getElementById('hannes-comments-enabled'), frequency=doc.getElementById('hannes-comments-frequency'), cheekiness=doc.getElementById('hannes-comments-cheekiness');
  if(!enabled||!frequency||!cheekiness)return;
  function refresh(){const s=personality.settings;enabled.checked=s.enabled;frequency.value=s.frequency;cheekiness.value=s.cheekiness;frequency.disabled=cheekiness.disabled=!s.enabled;}
  enabled.onchange=()=>{personality.update({enabled:enabled.checked});refresh();doc.dispatchEvent(new Event('hannes-personality-changed'));};
  frequency.onchange=()=>personality.update({frequency:frequency.value});
  cheekiness.onchange=()=>personality.update({cheekiness:Number(cheekiness.value)});
  refresh();
}
