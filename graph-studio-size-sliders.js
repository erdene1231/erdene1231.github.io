// Keep existing numeric inputs and validators as the authority. A range
// displays the live number under the pointer and commits exactly once on
// release so undo, numeric bounds and panel rebuilds work as before.
const isSizing=/хэмжээ|өргөн|өндөр|радиус|зузаан|\b(?:size|width|height|radius|thickness|depth)\b/iu;
export function installStudioSizeSliders(properties){
 const known=new WeakSet();
 const present=()=>{
  for(const number of properties.querySelectorAll('input[type=number][min][max]')){
   if(known.has(number)||number.hasAttribute("data-native-size-slider"))continue;
   known.add(number);
   const forceLength=number.hasAttribute('data-force-edge-length');
   const label=number.closest('label')??number.parentElement;
   const title=number.getAttribute('aria-label')||[...label.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
   if(!title||!forceLength&&!isSizing.test(title))continue;
   const range=document.createElement('input');range.type='range';range.className='gs-size-slider';range.dataset.sizeSlider='';
   if(forceLength)range.dataset.forceEdgeLengthSlider='';
   range.setAttribute('aria-label',title+' · хэмжээний гулсуур');
   function sync(){
    const min=Number(number.min),max=Number(number.max);
    range.disabled=number.disabled||number.readOnly||!Number.isFinite(min)||!Number.isFinite(max)||max<=min;
    range.min=String(min);range.max=String(max);range.step=forceLength?'1':number.step&&number.step!=='any'?number.step:'any';
    const value=number.value!==''?number.valueAsNumber:number.placeholder.trim()?Number(number.placeholder):NaN;
    range.value=Number.isFinite(value)?String(value):range.value===''?String(min):String((min+max)/2);
   }
   sync();
   number.addEventListener('studio-size-sync',sync);number.addEventListener('input',sync);number.addEventListener('change',()=>queueMicrotask(sync));
   range.addEventListener('focus',sync);
   range.addEventListener('input',()=>{number.value=range.value;if(number.hasAttribute('data-typography-bulk-size'))number.dispatchEvent(new Event('input'));});
   range.addEventListener('change',()=>{
    if(!number.isConnected)return;
    const focused=forceLength&&document.activeElement===range;
    number.value=range.value;
    number.dispatchEvent(new Event('input',{bubbles:true}));
    if(number.isConnected)number.dispatchEvent(new Event('change',{bubbles:true}));
    if(focused&&!range.isConnected){
     // A Force commit rebuilds Properties. Keep arrow-key focus on the new
     // slider rather than sending the next step to the canvas or number box.
     present();properties.querySelector('[data-force-edge-length-slider]')?.focus({preventScroll:true});
    }
   });
   label.after(range);
  }
 };
 const observer=new MutationObserver(present);observer.observe(properties,{childList:true,subtree:true});
 present();
 return ()=>observer.disconnect();
}
