import {gameNodePreferences,GAME_NODES_CHANGED} from "../../graph/palette/game-node-preferences.js";
import {editorState,stage,positions} from '../../app/state.js';
import {createNode,setMessage} from '../../graph/model.js';
import {select} from '../../graph/selection.js';
import {applyViewport} from '../../graph/view-transform.js';
import {nodeRects} from '../../graph/node-rects.js';
import {paletteInsertion} from '../../graph/palette-placement.js';
import {navigateToDepth} from '../../groups/group-navigation.js';
import {getProjectSettings} from '../../project/project-actions.js';
import {needsOutputRefresh} from '../../evaluation/main-output-selector.js';
import {evaluate} from '../../evaluation/evaluate.js';
import {outputTargets,playTarget} from '../../evaluation/output-target.js';
import {captureWorldRequest,currentAmplitude,prepareWorldArchive,withWorldBuild,worldBuildBusy} from './export.js';
import {openWebPlayView,MAX_SAVED_WORLD_BYTES} from './web-play.js';
import {checkGameRuntime,requireWorldFeatures,requireChunkTextureFeature} from './game-runtime.js';

function currentTarget() {
  const {graph,selectedMainOutputId,mainOutputCheck,activeGroupId}=editorState;
  return playTarget(outputTargets(graph),selectedMainOutputId,mainOutputCheck,!!activeGroupId);
}

function showOutput(id) {
  select(id);
  const rect=nodeRects().find(r=>r.id===id);
  if(!rect)return;
  const view=editorState.viewport;
  const left=view.x+rect.x*view.zoom, top=view.y+rect.y*view.zoom;
  if(left>=0 && top>=0 && left+rect.width*view.zoom<=stage.clientWidth &&
      top+rect.height*view.zoom<=stage.clientHeight)return;
  view.x=stage.clientWidth/2-(rect.x+rect.width/2)*view.zoom;
  view.y=stage.clientHeight/2-(rect.y+rect.height/2)*view.zoom;
  applyViewport();
}

function addOutput() {
  const {x,y,zoom}=editorState.viewport;
  const bounds={width:stage.clientWidth/zoom,height:stage.clientHeight/zoom};
  const occupied=editorState.graph.nodes.map(n=>positions.get(n.id)).filter(Boolean)
    .map(p=>({x:p.x+x/zoom,y:p.y+y/zoom}));
  const point=paletteInsertion({x:bounds.width*.64,y:bounds.height*.35},occupied,bounds);
  // One explicit, undoable graph edit. A terrain source is never guessed.
  createNode('output',point.x-x/zoom,point.y-y/zoom);
}

function assistPlay() {
  if(!gameNodePreferences.visible())return;
  const {action,id}=currentTarget();
  const selector=document.getElementById('main-output-select');
  if(['add','show','root'].includes(action)) {
    const expand=document.getElementById('terrain-expand');
    if(expand?.getAttribute('aria-pressed')==='true')expand.click();
  }
  if(action==='add')addOutput();
  if(action==='root')navigateToDepth(0);
  if(action==='show')showOutput(id);
  if(action==='switch' && selector.value!==id) {
    selector.value=id;
    if(selector.value===id)selector.dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(action==='choose' || action==='switch')selector.focus();
  if(action==='choose') {
    // Older engines only support focusing a native select.
    try { selector.showPicker?.(); } catch { /* Keyboard selection still works. */ }
  }
}

export async function playCurrentWorld() {
  if(!gameNodePreferences.visible())return setMessage("Enable HANNES Game in HANNES Settings → Game.",true);
  const target=currentTarget();
  if(target.action!=='play')return setMessage(target.message);
  const nodeId=target.id;
  if(worldBuildBusy())return setMessage('A HANNES Game World export is already in progress.');
  return playWebWorld(nodeId);
}

function onReturn(warning){
  setMessage(['Returned to Studio.',warning].filter(Boolean).join(' '),false,null,!!warning);
}

async function playWebWorld(nodeId) {
  if(document.getElementById('hannes-play-view'))return;
  const request=captureWorldRequest(nodeId,{...getProjectSettings().gameWorld,amplitude:currentAmplitude()},{root:true});
  const view=openWebPlayView({onReturn,sourceGraph:editorState.graph,sourceNode:nodeId});
  try{
    await withWorldBuild(async()=>{
      view.progress('Checking HANNES Game installation…');
      const runtime=await checkGameRuntime();
      if(request.options.textureResolution)requireChunkTextureFeature(runtime);
      if(runtime.features.includes("saved-world-v1"))view.enableSavedWorlds();
      if(view.closed){setMessage('Play World cancelled.');return;}
      const {blob,result}=await prepareWorldArchive(request,step=>{
        if(!view.closed){view.progress(`${step}…`);setMessage(`Play World — ${step}…`);}
      });
      if(view.closed){setMessage('Play World cancelled.');return;}
      requireWorldFeatures(runtime,result.manifest);
      setMessage('Play World — loading browser game…');
      const message=await view.play(blob,result.warnings);
      setMessage([message.message,result.textureSummary,...result.warnings].filter(Boolean).join(' '),false,null,result.warnings.length>0 || message.warnings>0);
    });
  }catch(error){
    if(view.closed){setMessage('Play World cancelled.');return;}
    // Leave the return button available and report the Game's real error.
    view.fail(`Play World failed: ${error.message}`);
    setMessage(`Play World failed: ${error.message}`,true);
  }
}

// Opening a Game World bypasses terrain graph evaluation and does not change
// the current Studio project. The Game owns and validates its portable format.
export async function openSavedGameWorld(file){
  if(!file || document.getElementById('hannes-play-view'))return;
  if(worldBuildBusy())return setMessage('A HANNES Game World export is already in progress.');
  if(!file.size||file.size>MAX_SAVED_WORLD_BYTES)return setMessage('Choose a Game World file up to 200 MiB.',true);
  const view=openWebPlayView({onReturn});
  try{
    const runtime=await checkGameRuntime();
    if(!runtime.features.includes('saved-world-v1'))throw Error('Install Game R45 (0.44.0) or newer.');
    if(view.closed)return;
    view.enableSavedWorlds();
    const result=await view.play(file,[],true);
    setMessage(result.message,false,null,result.warnings>0);
  }catch(error){
    if(!view.closed){view.fail(`Open Game World failed: ${error.message}`);setMessage(`Open Game World failed: ${error.message}`,true);}
  }
}

export function bindPlayWorld() {
  const play=document.getElementById('play-world');
  const open=document.getElementById('open-game-world');
  const input=document.getElementById('game-world-file');
  const guide=document.getElementById('play-world-guide');
  const message=document.getElementById('play-world-message');
  const action=document.getElementById('play-world-action');
  let supportsSaved=false;
  const sync=()=>{
    play.hidden=!gameNodePreferences.visible();
    open.hidden=play.hidden||!supportsSaved;
    if(play.hidden){guide.hidden=true;return;}
    const target=currentTarget();
    play.disabled=target.action!=='play';
    play.title=target.message;
    play.dataset.state=target.action;
    guide.hidden=!play.disabled || target.action==='wait';
    const text=guide.hidden?'':target.message;
    if(message.textContent!==text)message.textContent=text;
    action.textContent=guide.hidden?'':target.label;
    action.title=action.textContent;
  };
  document.addEventListener('hannes:main-output-changed',sync);
  action.addEventListener('click',assistPlay);
  let checking=null;
  const refresh=()=>{
    if(checking)return checking;
    checking=checkGameRuntime().then(runtime=>{supportsSaved=runtime.features.includes('saved-world-v1');return true;},()=>{supportsSaved=false;return false;}).then(installed=>{
      gameNodePreferences.setInstalled(installed);
      document.dispatchEvent(new Event(GAME_NODES_CHANGED));
    }).finally(()=>{checking=null;});
    return checking;
  };
  sync();
  document.addEventListener(GAME_NODES_CHANGED,()=>{
    const justEnabled=play.hidden && gameNodePreferences.visible();
    sync();
    // A project load sets preferences before replacing the graph.
    if(justEnabled)queueMicrotask(()=>{
      if(gameNodePreferences.visible() && needsOutputRefresh())evaluate();
    });
  });
  document.addEventListener('hannes:settings-open',()=>void refresh());
  window.addEventListener('focus',()=>void refresh());
  void refresh();
  play.addEventListener('click',()=>void playCurrentWorld());
  open.addEventListener('click',()=>{input.value='';input.click();});
  input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';if(file)void openSavedGameWorld(file);});
}
