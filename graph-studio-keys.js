// The same editor is used on the full page and in the tutorial dialog.
export const primaryModifier=event=>Boolean(event.ctrlKey||event.metaKey);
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

export function canvasHistoryDirection(event){
 if(event.defaultPrevented||event.isComposing||event.altKey||!primaryModifier(event)||typingTarget(event.target))return null;
 if(physicalKey(event,'KeyZ','z'))return event.shiftKey?'redo':'undo';
 // Ctrl+Y is also the Windows convention for redo. Avoid taking Cmd+Y
 // from the host browser, where it may open the History page.
 if(event.ctrlKey&&!event.metaKey&&!event.shiftKey&&physicalKey(event,'KeyY','y'))return 'redo';
 return null;
}
