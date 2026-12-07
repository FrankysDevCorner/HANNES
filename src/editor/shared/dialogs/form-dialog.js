// Shared in-app form, using the browser's modal focus management, not prompt().
export function libraryDialog(title, fields = [], action = 'Save', message = '') {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'tf-library-dialog tf-template-dialog library-form-dialog';
    const header = document.createElement('header'); header.textContent = title;
    dialog.setAttribute('aria-label', title);
    const form = document.createElement('form'); form.className = 'tf-template-form';
    if(message){const p=document.createElement('p');p.textContent=message;form.append(p);}
    const controls = {};
    for(const field of fields){const label=document.createElement('label');label.textContent=field.label;const input=document.createElement(field.multiline?'textarea':'input');input.value=field.value??'';input.required=!!field.required;input.maxLength=field.maxLength??500;label.append(input);form.append(label);controls[field.key]=input;}
    const actions=document.createElement('div');actions.className='tf-template-actions';
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>dialog.close();
    const save=document.createElement('button');save.type='submit';save.textContent=action;save.className=/^(delete|remove)$/i.test(action)?'tf-action-danger':'tf-action-primary';actions.append(cancel,save);form.append(actions);dialog.append(header,form);
    let result=null;form.onsubmit=e=>{e.preventDefault();result=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value.trim()]));dialog.close();};
    dialog.addEventListener('close',()=>{dialog.remove();resolve(result);},{once:true});
    dialog.addEventListener('keydown',e=>e.stopPropagation());document.body.append(dialog);dialog.showModal();
  });
}
export async function libraryConfirm(title,message,action='Confirm'){return (await libraryDialog(title,[],action,message))!==null;}
