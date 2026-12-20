import {editorAutosaveEnabled,onEditorAutosaveChange,setEditorAutosave} from './editor-autosave.js?v=1';
import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {uiIcon} from './ui-icons.js?v=1';

export function studioAutosaveAction(id,afterToggle){
 const button=document.createElement('button'),label=document.createTextNode('');
 const check=uiIcon('check',16);
 button.id=id;button.type='button';button.dataset.siteNoTranslate='';
 button.setAttribute('role','checkbox');
 button.append(check,label);
 function render(enabled){
  button.setAttribute('aria-checked',String(enabled));
  check.style.visibility=enabled?'':'hidden';
 }
 const translate=()=>{label.data=siteText('Автоматаар хадгалах','Auto Save');};
 button.onclick=()=>{if(setEditorAutosave(!editorAutosaveEnabled()))afterToggle();};
 render(editorAutosaveEnabled());translate();
 onEditorAutosaveChange(render);onSiteLanguage(translate);
 return button;
}
