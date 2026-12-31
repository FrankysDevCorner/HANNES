import {registerWindow} from '../../shared/dialogs/window-stack.js';
import { downloadBlob, downloadStem } from '../shared/download.js';

export const WEB_PLAY_PROTOCOL = 'hannes-web-play-v2';
export const MAX_WEB_WORLD_BYTES = 128*1024*1024;
export const MAX_SAVED_WORLD_BYTES = 200*1024*1024;
export const MAX_WEB_PROJECT_BYTES = 256*1024*1024;

// Do not persist a history or carry it over to another Studio project.
const priorImports = new WeakMap();
function sourceNotice(graph,nodeId,session) {
  if(!graph||!nodeId||typeof session?.source!=='string'||!/^[a-f0-9]{64}$/.test(session.source))return '';
  let previous=priorImports.get(graph);
  if(!previous){previous=new Map();priorImports.set(graph,previous);}
  const last=previous.get(nodeId);
  previous.set(nodeId,{name:session.name,source:session.source});
  return last && last.name===session.name && last.source!==session.source
    ? 'World source changed · Game uses the local settings for this version.' : '';
}

function validSession(s) {
  return !!s && typeof s.name==='string' && s.name.length<=80 &&
    typeof s.revision==='string' && /^[a-f0-9]{64}$/.test(s.revision) &&
    ['editor','draft','busy'].every(key=>typeof s[key]==='boolean') && (!s.draft||s.editor);
}

function worldFileName(name,saved) {
  const stem=downloadStem(name);
  if(!stem)return saved?'HANNES-Game-World.hannesworld':'HANNES-World.zip';
  return stem+(saved?'.hannesworld':'-Godot.zip');
}

function returnDialog(onStay,onLeave,onSave) {
  const dialog=document.createElement('dialog');
  dialog.className='hannes-return-dialog';
  dialog.setAttribute('aria-labelledby','hannes-return-title');
  const title=document.createElement('h2');
  title.id='hannes-return-title';title.textContent='Save world changes before leaving?';
  const detail=document.createElement('p');
  detail.textContent='Download a new Game World file to keep these changes. Mission progress is not included.';
  const actions=document.createElement('footer');actions.className='hannes-dialog-actions';
  const button=(label,action,style='')=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className=style;
    b.onclick=()=>{dialog.close();dialog.remove();action();};actions.append(b);return b;
  };
  button('Return without saving',onLeave,'hannes-action-danger');
  const stay=button('Stay',onStay);
  button('Save Game World…',onSave,'hannes-action-primary');
  dialog.addEventListener('cancel',e=>{e.preventDefault();stay.click();});
  dialog.append(title,detail,actions);document.body.append(dialog);dialog.showModal();stay.focus();
}

// One full-workspace view; removing the iframe releases Godot's canvas and
// WASM memory without reloading the editor or mutating the authored project.
export function openWebPlayView({launcher=document.activeElement,savedWorlds=false,sourceGraph=null,sourceNode=null,onReturn=null}={}) {
  const root=document.createElement('section');
  root.className='hannes-play-view';root.id='hannes-play-view';
  root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','HANNES Game');
  root.dataset.phase='preparing';
  const header=document.createElement('header');
  const name=document.createElement('strong');name.textContent='HANNES Game';
  const identity=document.createElement('div');identity.className='hannes-play-identity';
  const dimensions=document.createElement('small');dimensions.className='hannes-play-dimensions';dimensions.hidden=true;
  identity.append(name,dimensions);
  const status=document.createElement('span');status.className='hannes-play-status';status.setAttribute('role','status');status.textContent='Preparing world…';
  const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='Export Godot Project…';exportButton.disabled=true;
  const saveButton=document.createElement('button');saveButton.type='button';saveButton.textContent='Save Game World…';saveButton.disabled=true;saveButton.hidden=!savedWorlds;
  const back=document.createElement('button');back.type='button';back.textContent='Return to Studio';
  header.append(identity,status,saveButton,exportButton,back);
  const viewport=document.createElement('div');viewport.className='hannes-play-viewport';
  const loading=document.createElement('p');loading.textContent=status.textContent;loading.setAttribute('aria-live','polite');
  viewport.append(loading);root.append(header,viewport);document.body.append(root);
  const main=document.querySelector('main');const previousInert=main?.inert;
  if(main)main.inert=true;
  document.dispatchEvent(new Event('hannes:play-view-changed'));
  let frame=null, pending=null, closed=false, release, exportSerial=0;
  const progress=(message)=>{if(!closed){status.textContent=message;loading.textContent=message;}};
  let session=null, baseline='', checking=false, confirming=false, downloading=false;
  let notice='', initialStatus='', returnWarning='';
  const changed=()=>!!session&&session.revision!==baseline;
  const focusGame=()=>{
    if(!frame||closed)return;
    const canvas=frame.contentDocument?.getElementById('canvas');
    (canvas||frame).focus({preventScroll:true});
  };
  const refresh=()=>{
    if(closed||root.dataset.phase!=='playing')return;
    const blocked=!!(session?.editor||session?.busy||checking||confirming||downloading);
    exportButton.disabled=blocked;saveButton.disabled=blocked||!savedWorlds;
    back.disabled=blocked;
    const reason=session?.busy?'Game is busy…':session?.editor?
      (session.draft?'Apply or cancel your changes to continue.':'Close the editor to save, export or return.'):'';
    exportButton.title=reason||'Download an editable Godot project (.zip). Missions start from the beginning.';
    saveButton.title=reason||'Download this world and its settings (.hannesworld). Mission progress is excluded.';
    back.title=session?.editor?'Close the editor first to return to Studio.':'Return to the Studio graph.';
    name.textContent=session?.name?'HANNES Game · '+session.name:'HANNES Game';
    name.title=name.textContent;
    dimensions.textContent=typeof session?.dimensions==='string'?session.dimensions.slice(0,96):'';
    dimensions.hidden=!dimensions.textContent;
    dimensions.title=dimensions.textContent;
    if(!downloading)progress(reason||notice||(changed()?'World changed · Save Game World to download a copy.':initialStatus));
  };
  const detach=()=>{if(frame){frame.remove();frame=null;}exportButton.disabled=saveButton.disabled=true;};
  const rejectPending=error=>{if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(error);}};
  const close=()=>{
    if(closed)return;closed=true;rejectPending(Error('Play World cancelled.'));
    window.removeEventListener('message',onMessage);detach();
    if(main)main.inert=previousInert;
    release?.();root.remove();document.dispatchEvent(new Event('hannes:play-view-changed'));
    if(root.dataset.phase==='playing')onReturn?.(returnWarning);
  };
  const onMessage=event=>{
    if(closed||!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    const m=event.data;if(!m||m.protocol!==WEB_PLAY_PROTOCOL)return;
    if(m.type==='session'){
      if(!session||!validSession(m.session))return;
      if(m.id!=='' && !(pending?.type==='session'&&m.id===pending.id))return;
      if(session.revision!==m.session.revision || session.editor!==m.session.editor)notice='';
      session=m.session;
      if(m.id!==''){
        const p=pending;pending=null;clearTimeout(p.timer);p.resolve();
      }
      refresh();return;
    }
    if(!pending)return;
    if(m.type==='ready'&&pending.type==='ready'){
      const p=pending;pending=null;clearTimeout(p.timer);p.resolve();
    }else if(m.type==='result'&&pending.type==='result'&&m.id===pending.id){
      const p=pending;pending=null;clearTimeout(p.timer);
      if(m.ok===true&&typeof m.message==='string')p.resolve(m);
      else p.reject(Error(String(m.message||'Game rejected the world.').slice(0,2000)));
    }else if(['export-result','save-world-result'].includes(m.type)&&m.type===pending.type+'-result'&&m.id===pending.id){
      const p=pending;pending=null;clearTimeout(p.timer);
      if(m.ok===true&&m.bytes instanceof ArrayBuffer&&m.bytes.byteLength>=4&&m.bytes.byteLength<=(p.type==='save-world'?MAX_SAVED_WORLD_BYTES:MAX_WEB_PROJECT_BYTES)){
        const signature=new Uint8Array(m.bytes,0,4);
        if(signature[0]===80&&signature[1]===75&&signature[2]===3&&signature[3]===4){p.resolve({bytes:m.bytes,revision:m.revision});return;}
      }
      p.reject(Error(String(m.message||'Download did not return a valid ZIP.').slice(0,2000)));
    }
  };
  const waitFor=(type,ms,id)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending=null;reject(Error(type==='session'?'Game did not respond. Please try again.':type==='ready'?'Game did not start. Check WebGL 2 support and the installed Game Web runtime.':['export','save-world'].includes(type)?'Download timed out. Try a smaller world.':'Game import timed out. Try a smaller terrain.'));},ms);
    pending={type,id,resolve,reject,timer};
  });
  window.addEventListener('message',onMessage);
  // Ask Godot for the latest draft before removing the iframe. A delayed or
  // stale message cannot close the page. Return remains immediate on old builds.
  const requestReturn=async(skipPrompt=false)=>{
    if(closed||downloading||confirming||checking)return;
    if(!session||root.dataset.phase!=='playing')return close();
    if(pending)return;
    checking=true;refresh();
    try{
      const id='check-'+(++exportSerial);
      const result=waitFor('session',5000,id);
      try{frame.contentWindow.postMessage({protocol:WEB_PLAY_PROTOCOL,type:'session-request',id},location.origin);}
      catch(error){rejectPending(error);}
      await result;
      if(closed||session.busy)return;
      if(session.editor){focusGame();return;}
      if(!changed()||skipPrompt===true){close();return;}
      confirming=true;
      const stay=()=>{confirming=false;refresh();focusGame();};
      returnDialog(stay,()=>{confirming=false;void requestReturn(true);},()=>{
        confirming=false;refresh();void download(true);
      });
    }catch(error){confirming=false;notice=error.message;}
    finally{checking=false;refresh();}
  };
  release=registerWindow(root,()=>requestReturn(),{launcher,dirty:()=>!!session?.draft||changed()||downloading});
  back.onclick=()=>requestReturn();
  const download=async(saved)=>{
    const button=saved?saveButton:exportButton;
    if(closed||!frame||pending||button.disabled||button.hidden)return;
    downloading=true;back.disabled=true;exportButton.disabled=saveButton.disabled=true;
    progress(saved?'Saving Game World…':'Exporting Godot project…');
    const type=saved?'save-world':'export';
    const id=`${type}-${++exportSerial}`;
    try{
      const result=waitFor(type,180000,id);
      try{frame.contentWindow.postMessage({protocol:WEB_PLAY_PROTOCOL,type,id},location.origin);}
      catch(error){rejectPending(error);}
      const {bytes,revision}=await result;
      if(closed)return;
      const filename=worldFileName(session?.name,saved);
      downloadBlob(new Blob([bytes],{type:'application/zip'}),filename,60000);
      // A browser can acknowledge dispatch, never the final disk write. Keep
      // the game open so a blocked or cancelled download can be retried.
      if(saved&&session&&revision===session.revision)baseline=revision;
      notice='Download started · '+filename+(changed()?' · World changes still need saving.':'');
    }catch(error){notice=(saved?'Save Game World':'Project export')+' failed: '+error.message;}
    finally{downloading=false;if(!closed&&frame)refresh();}
  };
  exportButton.onclick=()=>download(false);
  saveButton.onclick=()=>download(true);
  back.focus();
  return {
    get closed(){return closed;},progress,
    enableSavedWorlds(){savedWorlds=true;saveButton.hidden=false;},
    fail(message){if(!closed){detach();root.dataset.phase='error';progress(message);}},
    async play(blob,worldWarnings=[],saved=false){
      if(closed)throw Error('Play World cancelled.');
      if(saved&&!savedWorlds)throw Error('Install Game R45 or newer to open a saved Game World.');
      if(!blob.size||blob.size>(saved?MAX_SAVED_WORLD_BYTES:MAX_WEB_WORLD_BYTES))throw Error(saved?'Saved Game World exceeds 200 MiB.':'World exceeds the 128 MiB Web import limit. Try a smaller terrain.');
      progress('Starting HANNES Game…');root.dataset.phase='starting';
      frame=document.createElement('iframe');frame.title='HANNES Game viewport';
      frame.src=new URL('game/index.html?embedded=1',document.baseURI).href;
      const ready=waitFor('ready',90000);viewport.append(frame);
      await ready;
      if(closed)throw Error('Play World cancelled.');
      const bytes=await blob.arrayBuffer();
      if(closed)throw Error('Play World cancelled.');
      const id=String(Date.now());
      progress('Importing and building world…');root.dataset.phase='importing';
      const result=waitFor('result',180000,id);
      try{frame.contentWindow.postMessage({protocol:WEB_PLAY_PROTOCOL,type:saved?'saved-world':'world',id,bytes},location.origin,[bytes]);}
      catch(error){rejectPending(error);}
      const message=await result;
      root.dataset.phase='playing';root.dataset.chunks=String(message.chunks??0);root.dataset.trees=String(message.trees??0);
      // Keep Game's complete message available for diagnostics. With a
      // separate identity block, only its actionable warning belongs here.
      const marker=' · Placement warnings: ';
      const split=message.message.lastIndexOf(marker);
      const warning=validSession(message.session) && message.session.dimensions && split>0
        ? message.message.slice(split+marker.length) : message.message;
      returnWarning=[...worldWarnings,...(message.warnings>0?[warning]:[])].join(' ');
      const warnings=[...worldWarnings,...(message.warnings>0?[message.message]:[])];
      // Studio warnings would otherwise only be visible after returning to
      // the editor. Show the first during play; retain the full details in
      // the status tooltip and the existing Studio status bar.
      if(worldWarnings.length){
        progress(`World ready with ${warnings.length===1?'a warning':warnings.length+' warnings'}: ${warnings[0]}${warnings.length>1?' (hover for details)':''}`);
        status.title=warnings.join('\n');
      }else{
        progress(message.warnings>0 ? warning : 'Click to play · Esc for menu');
        status.title=message.warnings>0 ? message.message : '';
      }
      initialStatus=status.textContent;
      if(validSession(message.session)){session=message.session;baseline=session.revision;}
      const note=saved?'':sourceNotice(sourceGraph,sourceNode,session);
      if(note){
        if(warnings.length)status.title+='\n'+note;
        else initialStatus=note;
      }
      loading.hidden=true;refresh();
      // The cancel button owns focus during loading only. Hand keyboard
      // input to Godot without capturing the mouse or starting play.
      if(document.activeElement===back || document.activeElement===document.body)focusGame();
      return message;
    }
  };
}
