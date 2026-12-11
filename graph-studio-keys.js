// The same editor is used on the full page and in the tutorial dialog.
export const primaryModifier=event=>Boolean(event.ctrlKey||event.metaKey);
export const isMacStudio=(platform=globalThis.navigator?.userAgentData?.platform||globalThis.navigator?.platform||'')=>/^Mac/i.test(platform);
// Keep native Command keyboard aliases, but Option is the Mac equivalent of
// Windows Control inside the studio. An extra modifier is not an alias.
export function studioCommand(event,mac=isMacStudio()){
 return event.altKey?mac&&!primaryModifier(event):primaryModifier(event);
}
export const primaryPointer=(event,mac=isMacStudio())=>mac?Boolean(event.altKey):primaryModifier(event);
export const secondaryPointer=(event,mac=isMacStudio())=>Boolean(mac?event.metaKey:event.altKey);
export const studioAria=(keys)=>isMacStudio()?'Alt+'+keys+' Meta+'+keys:'Control+'+keys+' Meta+'+keys;
export const optionOnly=event=>Boolean(event.altKey&&!primaryModifier(event));

export function physicalKey(event,code,key){
 return event.code===code||String(event.key??'').toLowerCase()===key;
}

export function typingTarget(target){
 // closest() also covers a child of a contenteditable/ARIA text field.
 return Boolean(target?.isContentEditable||target?.closest?.(
  'textarea,select,[role="textbox"],input:not([type=checkbox],[type=radio],[type=button],[type=color]),[contenteditable]:not([contenteditable=false])'
 ));
}

export function panelKeyStep(event){
 if(event.defaultPrevented||event.isComposing||primaryModifier(event))return 0;
 if(event.key==='F6'&&!event.altKey)return event.shiftKey?-1:1;
 // On Apple keyboards F6 may be tied to a system feature. Match the
 // physical bracket because Option changes the printable key on macOS.
 if(optionOnly(event)&&!event.shiftKey&&!typingTarget(event.target)){
  if(physicalKey(event,'BracketLeft','['))return -1;
  if(physicalKey(event,'BracketRight',']'))return 1;
 }
 return 0;
}

export function canvasHistoryDirection(event,mac=isMacStudio()){
 if(event.defaultPrevented||event.isComposing||!studioCommand(event,mac)||typingTarget(event.target))return null;
 if(physicalKey(event,'KeyZ','z'))return event.shiftKey?'redo':'undo';
 // Ctrl+Y is also the Windows convention for redo. Avoid taking Cmd+Y
 // from the host browser, where it may open the History page.
 if((event.ctrlKey||event.altKey&&mac)&&!event.metaKey&&!event.shiftKey&&physicalKey(event,'KeyY','y'))return 'redo';
 return null;
}
