import {uiIcon} from './ui-icons.js?v=1';
import {onSiteLanguage,setSiteLanguage,siteLanguage,siteText} from './site-i18n.js?v=165';
import {preserveLanguagePosition,preserveReaderPosition} from './reader-position.js?v=2';

function init(){
 const picker=document.getElementById('site-language');
 if(!picker||document.getElementById('site-language-toggle'))return;
 const control=picker.closest('[data-site-language-control]');
 if(!control)return;
 picker.hidden=true;picker.tabIndex=-1;
 const button=document.createElement('button');
 button.type='button';button.id='site-language-toggle';button.className='site-language-toggle';
 button.append(uiIcon('languages',20));
 const label=()=>{const target=siteText('Англи хэл рүү шилжих','Switch to Mongolian');button.title=target;button.setAttribute('aria-label',target);button.dataset.language=siteLanguage();};
 button.onclick=()=>setSiteLanguage(siteLanguage()==='mn'?'en':'mn');
 control.append(button);
 const theme=document.getElementById('theme-toggle');
 function place(){
  const actions=document.body.matches('.ps-window[data-site-page="admin-section"]')?
   document.querySelector('.ps-workspace:not([hidden]) .ps-actions'):null;
  if(actions&&theme&&theme.parentNode!==actions)actions.append(theme);
  else if(!actions&&theme?.parentElement?.classList.contains('ps-actions'))document.querySelector('.top-actions')?.append(theme);
  if(theme?.parentNode&&control!==theme.previousElementSibling)theme.before(control);
 }
 const placement=new MutationObserver(place);
 placement.observe(document.body,{attributes:true,attributeFilter:['class','data-site-page']});
 const problemStudio=document.getElementById('admin-section');if(problemStudio)placement.observe(problemStudio,{attributes:true,attributeFilter:['hidden','class']});
 place();label();
 onSiteLanguage(()=>{place();label();});
 window.addEventListener('erdene:before-language',preserveLanguagePosition);
 window.addEventListener('erdene:before-theme',preserveReaderPosition);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
