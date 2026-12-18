import { renderVisualHelp } from "./visual-help.js";
import { openAssetLibrary } from "../../library/dialogs/library-dialog.js";
import { resolveAsset } from "../../assets/asset-resolver.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { nodeAt } from "../../graph/model.js";
import { showProperties } from "../../graph/selection.js";
import { commitGroupEdit } from "../../groups/boundary.js";

/** Image pixels are embedded in node parameters so project save/load is self-contained. */
export function renderImageUpload(pane, node, parameter) {
  const wrap=document.createElement("div");wrap.className="property";
  const title=document.createElement("span");title.textContent=parameter.label;wrap.append(title);
  const input=document.createElement("input");input.type="file";input.accept="image/png,image/jpeg,image/webp,image/bmp";
  input.setAttribute("aria-label",parameter.label);
  const info=document.createElement("small");
  const current=node.parameters[parameter.id]??"";
  const dimensions=/^(\d+):(\d+):/.exec(current);
  info.textContent=dimensions?`Embedded image: ${dimensions[1]} × ${dimensions[2]}`:"No image selected";
  const clear=document.createElement("button");clear.type="button";clear.className="hannes-remove";clear.textContent="Remove image";
  clear.disabled=!current;
  clear.addEventListener("click",()=>{
    const ok=commitGroupEdit(()=>{node.parameters[parameter.id]="";delete node.parameters[`${parameter.id}AssetId`];});
    if(ok!==false){evaluate();showProperties(node.id);}
  });
  input.addEventListener("change",async()=>{
    const file=input.files?.[0];if(!file)return;
    if(!["image/png","image/jpeg","image/webp","image/bmp"].includes(file.type)){
      info.textContent="Unsupported image format";return;
    }
    try {
      const bitmap=await createImageBitmap(file);
      const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
      const width=Math.max(1,Math.round(bitmap.width*scale));
      const height=Math.max(1,Math.round(bitmap.height*scale));
      const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
      const context=canvas.getContext("2d",{willReadFrequently:true});
      context.drawImage(bitmap,0,0,width,height);bitmap.close();
      const pixels=context.getImageData(0,0,width,height).data;
      // Chunked conversion avoids stack overflow for large images.
      let encoded="";
      for(let i=0;i<pixels.length;i+=8192)encoded+=String.fromCharCode(...pixels.subarray(i,i+8192));
      const value=`${width}:${height}:${btoa(encoded)}`;
      const ok=commitGroupEdit(()=>{node.parameters[parameter.id]=value;delete node.parameters[`${parameter.id}AssetId`];});
      if(ok!==false){evaluate();showProperties(node.id);}
      else info.textContent="Image change could not be committed";
    }catch(error){info.textContent=`Image import failed: ${error.message}`;}
  });
  const browse=document.createElement("button");browse.type="button";browse.textContent="Browse Assets";
  browse.onclick=()=>openAssetLibrary(async(record,active)=>{
    const value=await resolveAsset(record,"pixels");
    if(!active()||!input.isConnected||nodeAt(node.id)!==node)throw Error("Image target changed.");
    const ok=commitGroupEdit(()=>{node.parameters[parameter.id]=value;node.parameters[`${parameter.id}AssetId`]=record.id;});
    if(ok===false)throw Error("Image change could not be committed.");evaluate();showProperties(node.id);
  });
  if(node.parameters[`${parameter.id}AssetId`])info.textContent += " · Library asset";
  wrap.append(input,browse,info,clear);pane.append(wrap);
  renderVisualHelp(node,parameter,wrap);
  if(node.type==="color-region-extractor") {
    const preview=document.createElement("canvas");
    preview.width=256;preview.height=256;
    preview.style.cssText="display:block;width:100%;height:auto;max-height:260px;object-fit:contain;cursor:crosshair;border:1px solid #536476;border-radius:5px;margin-top:8px";
    preview.title="Click a pixel to select its color";
    if(current) {
      try {
        const match=/^(\d+):(\d+):([A-Za-z0-9+/=]+)$/.exec(current);
        if(match){
          const w=Number(match[1]),h=Number(match[2]);
          const raw=atob(match[3]);
          if(raw.length===w*h*4){
            preview.width=w;preview.height=h;
            const context=preview.getContext("2d",{willReadFrequently:true});
            const pixels=context.createImageData(w,h);
            for(let i=0;i<raw.length;i++)pixels.data[i]=raw.charCodeAt(i);
            context.putImageData(pixels,0,0);
            preview.addEventListener("click",event=>{
              const rect=preview.getBoundingClientRect();
              const x=Math.max(0,Math.min(w-1,Math.floor((event.clientX-rect.left)*w/rect.width)));
              const y=Math.max(0,Math.min(h-1,Math.floor((event.clientY-rect.top)*h/rect.height)));
              const pixel=context.getImageData(x,y,1,1).data;
              const hex="#"+[0,1,2].map(i=>pixel[i].toString(16).padStart(2,"0")).join("");
              const ok=commitGroupEdit(()=>{node.parameters.targetColor=hex;});
              if(ok!==false){evaluate();showProperties(node.id);}
            });
          }
        }
      }catch(error){info.textContent=`Image preview failed: ${error.message}`;}
    }
    if(current)wrap.append(preview);
  }
}

export function renderColorInput(pane,node,p) {
  const wrap=document.createElement("label");wrap.className="property property-compact-field";
  const title=document.createElement("span");title.className="property-caption";title.textContent=p.label;
  const input=document.createElement("input");input.type="color";input.value=node.parameters[p.id]??p.default;
  input.addEventListener("change",()=>{
    const ok=commitGroupEdit(()=>{node.parameters[p.id]=input.value;});
    if(ok!==false)evaluate();
  });
  wrap.append(title,input);pane.append(wrap);
  renderVisualHelp(node,p,wrap);
}
