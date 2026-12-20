const key='erdene:editor-autosave';
const change='erdene:editor-autosave-change';
let enabled=true;

export function editorAutosaveEnabled(){
 try{enabled=localStorage.getItem(key)!=='off';}catch{}
 return enabled;
}

export function setEditorAutosave(enabled){
 try{localStorage.setItem(key,enabled?'on':'off');}catch{return false;}
 window.dispatchEvent(new Event(change));
 return true;
}

export function onEditorAutosaveChange(listener){
 const update=()=>listener(editorAutosaveEnabled());
 window.addEventListener(change,update);
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null)update();});
}
