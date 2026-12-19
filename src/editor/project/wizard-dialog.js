import { protectNativeDraft } from '../shared/dialogs/window-stack.js';
/** Three-step native modal. Preview evaluation is bounded to 128² and debounced. */
import { addWindowClose } from '../shared/dialogs/window-close.js';
import { TERRAIN_RESOLUTIONS } from './terrain-resolution.js';
import { WIZARD_PROFILES, WIZARD_SURFACES, FEATURE_SIZES, wizardDefaults, normalizeWizardSettings, wizardRecipe, evaluateWizard, wizardNodeNames, wizardPreviewPixels } from './wizard-model.js';

const steps=['Landscape','Customize','Review'];
const cardPixels=new Map();
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
function button(label,cls=''){const b=el('button',cls,label);b.type='button';return b;}
function draw(canvas,result){
  canvas.width=result.width;canvas.height=result.height;
  canvas.getContext('2d').putImageData(new ImageData(wizardPreviewPixels(result),result.width,result.height),0,0);
}
function profileImage(profile,canvas){
  try{
    if(!cardPixels.has(profile.id)){
      const {result}=evaluateWizard(wizardDefaults(profile.id,128));
      cardPixels.set(profile.id,new ImageData(wizardPreviewPixels(result),result.width,result.height));
    }
    const data=cardPixels.get(profile.id);
    canvas.width=data.width;canvas.height=data.height;canvas.getContext('2d').putImageData(data,0,0);
  }catch{canvas.hidden=true;}
}
function field(name,control,help){
  const label=el('label','wizard-field');label.append(el('span','wizard-label',name),control);
  if(help)label.append(el('small','wizard-help',help));
  return label;
}
function selectControl(options,value){
  const select=el('select');for(const opt of options)select.add(new Option(opt.label??opt.value,opt.value));select.value=String(value);return select;
}
const currentProfile=settings=>WIZARD_PROFILES.find(p=>p.id===settings.profile);

export function terrainWizardDialog(resolution, confirmReplace = async () => true){
  return new Promise(resolve=>{
    let settings=wizardDefaults('hills',resolution),step=0,result=null,timer=null,preview=null,previewKey=null;
    const dialog=el('dialog','hannes-library-dialog terrain-wizard');
    dialog.id='terrain-wizard';dialog.setAttribute('aria-label','Terrain Wizard');
    const header=el('header');header.append(el('strong','','Terrain Wizard'));
    const baseline = JSON.stringify(settings);
    let deciding = false;
    const origin = document.activeElement;
    const launcher = origin?.closest('#project-actions-menu') ? document.querySelector('#project-actions-menu summary') : origin;
    const dismiss = protectNativeDraft(dialog, () => JSON.stringify(settings) !== baseline, {busy:()=>deciding, launcher});
    const cancel=button('Cancel');cancel.onclick=dismiss;addWindowClose(header,cancel);
    async function finish(candidate) {
      if (deciding) return;
      deciding = true;
      try {
        if (await confirmReplace()) { result=candidate;dialog.close(); }
      } finally { deciding=false; }
    }
    const progress=el('ol','wizard-progress');progress.setAttribute('aria-label','Progress');
    const body=el('section','wizard-body');
    const actions=el('footer','hannes-dialog-actions wizard-actions');
    const empty=button('Empty project','wizard-empty');empty.onclick=()=>finish({empty:true,resolution:settings.resolution});
    const back=button('Back');back.onclick=()=>{clearTimeout(timer);step--;render();};
    const next=button('Next','hannes-action-primary');
    actions.append(empty,back,cancel,next);dialog.append(header,progress,body,actions);
    function status(message,error=false){const info=body.querySelector('.wizard-preview-status');if(info){info.textContent=message;info.classList.toggle('wizard-error',error);}}
    function paintPreview(canvas){
      clearTimeout(timer);
      try{
        const normalized=normalizeWizardSettings(settings),key=JSON.stringify(normalized);
        if(previewKey!==key){preview=evaluateWizard(normalized);previewKey=key;}
        if(!dialog.open)return false;
        draw(canvas,preview.result);
        const info=`Draft: ${preview.resolution} × ${preview.resolution} · Project: ${normalized.resolution} × ${normalized.resolution}`;
        const pads=preview.result.metadata?.settlementPads;
        status(info+(pads?` · ${pads.length} / 8 sites in draft`:''));
        next.disabled=false;return true;
      }catch(error){previewKey=null;preview=null;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);status(error.message,true);next.disabled=true;return false;}
    }
    function previewPanel(){
      const panel=el('figure','wizard-preview');
      const canvas=el('canvas');canvas.width=128;canvas.height=128;
      canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Calculated terrain preview');
      const caption=el('figcaption','wizard-preview-status','Calculating preview…');caption.setAttribute('role','status');
      panel.append(canvas,caption);return {panel,canvas};
    }
    function title(t,description){
      const h=el('h2','wizard-title',t);h.tabIndex=-1;body.append(h);
      if(description)body.append(el('p','wizard-intro',description));return h;
    }
    function render(){
      clearTimeout(timer);progress.replaceChildren();body.replaceChildren();
      steps.forEach((name,i)=>{const item=el('li',i===step?'is-current':i<step?'is-complete':'',name);if(i===step)item.setAttribute('aria-current','step');progress.append(item);});
      empty.hidden=step!==0;back.hidden=step===0;
      next.textContent=step===2?'Create project':'Next';next.disabled=false;
      let h;
      if(step===0){
        h=title('What do you want to create?','Choose a starting landscape. You can edit every node later.');
        const group=el('fieldset','wizard-profile-grid');group.setAttribute('aria-label','Landscape');
        for(const profile of WIZARD_PROFILES){
          const label=el('label','wizard-profile');
          const radio=el('input');radio.type='radio';radio.name='wizard-profile';radio.value=profile.id;radio.checked=settings.profile===profile.id;
          radio.onchange=()=>{if(radio.checked&&settings.profile!==profile.id){settings=wizardDefaults(profile.id,settings.resolution);previewKey=null;}};
          const canvas=el('canvas');canvas.setAttribute('aria-hidden','true');profileImage(profile,canvas);
          label.append(radio,canvas,el('strong','',profile.name),el('small','',profile.description));group.append(label);
        }
        body.append(group);
      }else if(step===1){
        h=title('Customize your terrain',currentProfile(settings).name+' · Change the settings and see the calculated draft.');
        const layout=el('div','wizard-customize');
        const {panel,canvas}=previewPanel();
        const controls=el('section','wizard-controls');controls.setAttribute('aria-label','Terrain settings');
        const seed=el('input');seed.type='number';seed.min='0';seed.max='2147483647';seed.step='1';seed.value=String(settings.seed);
        seed.id='wizard-seed';seed.required=true;seed.setAttribute('aria-label','Seed');
        const seedRow=el('div','wizard-seed-row');const random=button('Randomize');random.onclick=()=>{seed.value=String(crypto.getRandomValues(new Uint32Array(1))[0]&0x7fffffff);changed();};
        const seedField=field('Seed',seed);seedRow.append(seedField,random);
        const feature=el('input');feature.type='range';feature.min='1';feature.max='5';feature.step='1';feature.value=settings.featureSize;feature.id='wizard-feature-size';
        const featureLabel=field('Feature size',feature,'Size of ridges, islands or other generated forms.');
        const featureValue=el('output','wizard-value',FEATURE_SIZES[settings.featureSize-1]);featureValue.htmlFor=feature.id;featureLabel.firstChild.append(featureValue);
        const relief=el('input');relief.type='range';relief.min='25';relief.max='150';relief.step='5';relief.value=settings.relief;relief.id='wizard-relief';
        const reliefLabel=field('Relief',relief,'Changes the actual height of the terrain, not just the camera.');
        const reliefValue=el('output','wizard-value',settings.relief+'%');reliefValue.htmlFor=relief.id;reliefLabel.firstChild.append(reliefValue);
        const res=selectControl(TERRAIN_RESOLUTIONS.map(value=>({value,label:`${value} × ${value}`})),settings.resolution);res.id='wizard-resolution';
        const surface=selectControl(WIZARD_SURFACES.map(value=>({value})),settings.surface);surface.id='wizard-surface';
        controls.append(seedRow,featureLabel,reliefLabel,field('Resolution',res,'Higher resolutions require more calculation time.'),field('Surface style',surface,'Optional editable material node.'));
        function changed(){
          clearTimeout(timer);
          settings={...settings,seed:seed.valueAsNumber,featureSize:Number(feature.value),relief:Number(relief.value),resolution:Number(res.value),surface:surface.value};
          featureValue.value=FEATURE_SIZES[settings.featureSize-1];reliefValue.value=settings.relief+'%';
          if(!seed.validity.valid){next.disabled=true;previewKey=null;status('Enter a whole seed from 0 to 2147483647.',true);canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);return;}
          next.disabled=true;status('Calculating preview…');timer=setTimeout(()=>paintPreview(canvas),100);
        }
        for(const input of [seed,feature,relief,res,surface])input.addEventListener(input.tagName==='SELECT'?'change':'input',changed);
        layout.append(panel,controls);body.append(layout);paintPreview(canvas);
      }else{
        h=title('Ready to create?', 'Your project will contain these connected, editable nodes.');
        const recipe=wizardRecipe(settings);
        const layout=el('div','wizard-customize wizard-review');
        const {panel,canvas}=previewPanel();
        const details=el('section','wizard-review-details');
        const name=currentProfile(settings).name;
        details.append(el('h3','',name));
        const values=el('dl','wizard-summary');
        for(const [label,value] of [['Seed',settings.seed],['Feature size',FEATURE_SIZES[settings.featureSize-1]],['Relief',settings.relief+'%'],['Resolution',settings.resolution+' × '+settings.resolution],['Surface style',settings.surface]]){
          values.append(el('dt','',label),el('dd','',String(value)));
        }
        const graph=el('ol','wizard-node-chain');graph.setAttribute('aria-label','Connected nodes');
        wizardNodeNames(recipe).forEach(n=>graph.append(el('li','',n)));
        details.append(values,graph);layout.append(panel,details);body.append(layout);paintPreview(canvas);
      }
      h.focus({preventScroll:true});
    }
    next.onclick=()=>{
      if(step<2){
        if(step===1&&!paintPreview(body.querySelector('.wizard-preview canvas')))return;
        step++;render();
      }else{
        try{void finish({empty:false,resolution:settings.resolution,entry:wizardRecipe(settings).entry});}
        catch(error){status(error.message,true);}
      }
    };
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    dialog.addEventListener('close',()=>{clearTimeout(timer);dialog.remove();resolve(result);},{once:true});
    document.body.append(dialog);
    try{dialog.showModal();render();}catch(error){dialog.remove();throw error;}
  });
}
