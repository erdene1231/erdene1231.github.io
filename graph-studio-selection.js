import {siteText} from './site-i18n.js?v=165';
import {optionOnly,studioAria} from './graph-studio-keys.js?v=2';
import {drawableRefs,graphLayerPlan,isLayerEditable,layerFolderName} from './graph-layer-order.js?v=165';
import {connectorVisible} from './graph-connectors.js?v=164';

export function selectableLayerMembers(graph,active){
  if(!isLayerEditable(graph,active))return [];
  const {resolve}=graphLayerPlan(graph);
  return drawableRefs(graph).filter(([kind,ref])=>{
    if(graph.shapesOnly&&(kind==='node'||kind==='edge'))return false;
    if(kind==='connector'&&!connectorVisible(graph,graph.connectors[ref]))return false;
    const [type,id]=resolve(kind,ref);
    return type===active[0]&&id===active[1];
  });
}
// Marquee selection is view-only. Resolve actual rendered object boxes in CSS pixels,
// so the same rule applies under pan, zoom, responsive sizes and fixed artboards.
const OBJECTS=[
  ['g[data-shape]', 'shape', 'shape'],['g[data-node]', 'node', 'node'],
  ['g[data-edge]','edge','edge'],['g[data-connector]','connector','connector']
];
const ns='http://www.w3.org/2000/svg';

export const rectangle=(a,b)=>({left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),
  right:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y)});

export function contained(box,rect){
  // SVG stroke widths and subpixel rounding differ between renderers. A tiny
  // tolerance avoids excluding objects whose true edge coincides with the box.
  return box.left>=rect.left-.5&&box.right<=rect.right+.5&&box.top>=rect.top-.5&&box.bottom<=rect.bottom+.5;
}
export function marqueeObjects(figure,rect){
  const result=[];
  for(const [selector,type,key] of OBJECTS)for(const obj of figure.querySelectorAll(selector)){
    const boxes=[...obj.children].filter(el=>!(el.localName==='title'||el.localName==='desc'||
      el.matches('.gs-shape-hit,.gs-edge-hit,.gs-artboard-frame-hit,[data-shape-handle]'))).map(el=>el.getBoundingClientRect());
    if(!boxes.length)continue;
    if(boxes.every(b=>contained(b,rect)))result.push(type==='node'?{type,id:obj.dataset[key]}:{type,i:Number(obj.dataset[key])});
  }
  return result;
}
export function startMarquee(stage,point){
  const el=document.createElementNS(ns,'rect');el.setAttribute('class','gs-marquee');el.setAttribute('aria-hidden','true');
  el.setAttribute('pointer-events','none');stage.append(el);
  function move(p){
    const rect=rectangle(point,p),s=stage.getBoundingClientRect();
    for(const [key,value] of Object.entries({x:rect.left-s.left,y:rect.top-s.top,width:rect.right-rect.left,height:rect.bottom-rect.top}))el.setAttribute(key,value);
    return rect;
  }
  move(point);return {move,end:()=>el.remove()};
}

// Move all selected movable items by the largest common safe displacement.
// Each shape implementation retains ownership of its own geometric bounds.
const origin=s=>s.type==='path'?s.points[0]:s.x!==undefined?s:{x:s.x1,y:s.y1};
export function moveSelection(nodePairs,shapePairs,dx,dy,translateShape,round=(_,v)=>Math.round(v*100)/100){
  const restrict=(d,other)=>d>0?Math.min(d,Math.max(0,other)):Math.max(d,Math.min(0,other));
  let x=dx,y=dy;
  for(const [,p] of nodePairs){x=restrict(x,x>0?100-p.x:-p.x);y=restrict(y,y>0?100-p.y:-p.y);}
  for(const [,s] of shapePairs){
    const t=origin(translateShape(s,x,y)),o=origin(s);
    x=restrict(x,t.x-o.x);y=restrict(y,t.y-o.y);
  }
  for(const [n,p] of nodePairs){n.x=round('x',p.x+x);n.y=round('y',p.y+y);}
  return shapePairs.map(([i,s])=>[i,translateShape(s,x,y)]);
}

export function removeDecorationSelection(graph,shapes,connectors,remap){
  if(!shapes.size&&!connectors.size)return graph;
  const next={...graph},ids=new Map();
  if(graph.connectors)next.connectors=graph.connectors.filter((_,i)=>!connectors.has(i));
  if(graph.shapes&&shapes.size)next.shapes=graph.shapes.filter((_,i)=>{
    if(shapes.has(i))return false;ids.set(i,ids.size);return true;
  });
  if(shapes.size)remap(next,i=>ids.get(i)??-1);
  if(next.connectors&&!next.connectors.length)delete next.connectors;
  return next;
}

const layerIcons={
  new:'M3.5 6.5 12 2.5l8.5 4L12 10.7 3.5 6.5Zm0 4.4 8.5 4.2m-8.5.1 8.5 4.2M17 12v8m-4-4h8',
  all:'M8 3H3v5m13-5h5v5m0 8v5h-5M3 16v5h5m0-12h8v6H8z',
  group:'M9 7H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8l-2-3H4a1 1 0 0 0-1 1v2m9 2v6m-3-3h6',
  ungroup:'M9 7H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8l-2-3H4a1 1 0 0 0-1 1v2m6 5h6',
  clear:'M3 8V4h4m10 0h4v4m0 8v4h-4M3 16v4h4m2-5 5.8-6a1.5 1.5 0 0 1 2 0l2 2-6.6 6H10l-1-1.2a.6.6 0 0 1 0-.8Zm2.7-2.9 2.6 2.6',
  hide:'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  show:'M4 4l16 16M2 12s1.4-2.2 4-3.9M9 6.4a11 11 0 0 1 3-.4c6.4 0 10 6 10 6s-1.4 2.4-4 4m-3 1.6a11 11 0 0 1-3 .4c-6.4 0-10-6-10-6M9 12a3 3 0 0 0 3 3m3-3a3 3 0 0 0-3-3',
  lock:'M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Zm6 4v2',
  unlock:'M7 11V8a5 5 0 0 1 9.6-2M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Zm6 4v2',
  delete:'M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6m4 4v6m4-6v6',
  stackTitle:'M3 8l9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5',
  grip:'M5 7h14M5 12h14M5 17h14',
  up:'M12 19V5M6.5 10.5 12 5l5.5 5.5',
  down:'M12 5v14m-5.5-5.5L12 19l5.5-5.5',
  open:'m6 9 6 6 6-6',
  closed:'m9 6 6 6-6 6'
};
function layerGlyph(btn,key,caption,tooltip=caption){
  if(btn.dataset.layerGlyph!==key){
    btn.dataset.layerGlyph=key;
    const icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.65');
    icon.setAttribute('stroke-linejoin','round');icon.setAttribute('stroke-linecap','round');
    path.setAttribute('d',layerIcons[key]);icon.append(path);btn.replaceChildren(icon);
  }
  if(btn.dataset.layerCaption!==caption){
    btn.dataset.layerCaption=caption;
    btn.setAttribute('aria-label',caption);btn.title=tooltip;
  }
}

export function createLayers(parent,{graph,layerTitles,visibleGroup,groupTitle,selected,active,pick,renameRow,moveRow,selectAll,editLayer,groupAction,activeFolder,openFolders,chosenLayers,discloseFolder,editFolder,compactRows=false}){
  const make=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const details=make('details','gs-layers'),summary=make('summary','','Давхарга'),body=make('div','gs-layer-list');
  const tools=make('div','gs-layer-tools'),settings=make('div','gs-layer-settings'),name=make('input','gs-layer-name');
  function action(parent,caption,key,fn){
    const b=make('button','gs-layer-icon-button');b.type='button';b.dataset.layerAction=key;b.onclick=fn;
    const glyph=key==='group-layers'?'group':key==='ungroup-layers'?'ungroup':key;
    layerGlyph(b,glyph,caption,key==='all'?'Давхаргын бүх объектыг сонгох (Ctrl+A / ⌥A)':caption);
    parent.append(b);return b;
  }
  if(compactRows){
    const icon=make('span','gs-layer-title-icon');
    layerGlyph(icon,'stackTitle','');icon.removeAttribute('aria-label');icon.removeAttribute('title');icon.setAttribute('aria-hidden','true');
    summary.prepend(icon);
  }
  action(tools,'Шинэ давхарга','new',()=>{editLayer('new');name.focus({preventScroll:true});name.select();});
  const all=action(tools,'Давхаргын бүх объектыг сонгох','all',selectAll);
  all.dataset.selectLayerAll='';all.setAttribute('aria-keyshortcuts',studioAria('A'));
  const group=action(tools,'Бүлэг болгох','group',()=>groupAction(true));
  const groupingLayers=action(tools,'Давхаргуудыг бүлэглэх','group-layers',()=>editFolder('group'));
  const ungroupingLayers=action(tools,'Давхаргын бүлэг задлах','ungroup-layers',()=>editFolder('ungroup'));
  const clear=action(tools,'Самбар цэвэрлэх','clear',()=>editLayer('clear'));
  name.type='text';name.maxLength=200;name.setAttribute('aria-label','Давхаргын нэр');
  function rename(){
    // An implicit main graph has a localizable display label, not an authored
    // layer name. Enter on its empty placeholder must not materialize a name.
    if(activeFolder())renameRow({type:'folder',i:activeFolder()},name.value);
    else if(active()?.[0]!=='graph'||name.value.trim())editLayer('rename',name.value);
  }
  name.onchange=()=>{rename();refresh();};
  name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rename();name.select();}};
  settings.append(name);
  const hide=action(settings,'Нуух','hide',()=>editLayer('hide')),lock=action(settings,'Түгжих','lock',()=>editLayer('lock'));
  const remove=action(settings,'Давхарга устгах','delete',()=>editLayer('delete'));
  details.append(summary,tools,settings,body);parent.append(details);
  // Keeps the label editor's focus stable: rendering is lazy and signatures
  // ignore all positions/styles that do not alter rows or their order.
  let signature='',renaming=null,lastClick=null,gesture=null,dropMark=null,scrollFrame=0,ignoreClick=false;
  const same=(a,b)=>a?.type===b?.type&&a?.i===b?.i;
  const keyOf=o=>o.type+':'+o.i;
  const rowRef=el=>({type:el.dataset.stackType,i:Number(el.dataset.stackId)});
  function beginRename(o,title){
    lastClick=null;renaming={o,title};signature='';refresh();
    const input=body.querySelector('[data-layer-inline-name]');
    input?.focus({preventScroll:true});input?.select();
  }
  function endRename(apply,input){
    if(!renaming)return;
    const {o}=renaming;renaming=null;signature='';
    const moved=apply?renameRow(o,input.value):null;
    refresh();focus(moved??o);
  }
  function dropAt(x,y){
    const el=document.elementFromPoint(x,y);
    if(!el||!body.contains(el))return null;
    const edge=el.closest('[data-stack-edge]');
    if(edge)return {el:edge,o:{type:'root',i:0},where:edge.dataset.stackEdge};
    const row=el.closest('[data-stack-type]');
    if(!row)return null;
    const o=rowRef(row),rect=row.getBoundingClientRect(),fraction=(y-rect.top)/Math.max(1,rect.height);
    if(same(gesture.o,o)||gesture.o.type==='folder'&&(row.dataset.stackParent===String(gesture.o.i)||row.dataset.stackParent))return null;
    const where=o.type==='folder'&&gesture.o.type!=='folder'&&fraction>=.27&&fraction<=.73?'inside':fraction<.5?'above':'below';
    return {el:row,o,where};
  }
  function mark(target){
    if(dropMark)delete dropMark.el.dataset.layerDrop;
    dropMark=target;
    if(target)target.el.dataset.layerDrop=target.where;
  }
  function scrollWhileDragging(){
    scrollFrame=0;if(!gesture?.moved)return;
    const {x,y}=gesture;
    const outer=details.closest('.gs-layers-window'),scroller=body.scrollHeight>body.clientHeight+1?body:outer;
    if(!scroller)return;
    const rect=scroller.getBoundingClientRect();
    if(x<rect.left||x>rect.right||y<rect.top-12||y>rect.bottom+12)return;
    const delta=y<rect.top+27?-8:y>rect.bottom-27?8:0;
    if(delta){
      const previous=scroller.scrollTop;scroller.scrollTop+=delta;
      if(scroller.scrollTop!==previous){mark(dropAt(x,y));scrollFrame=requestAnimationFrame(scrollWhileDragging);}
    }
  }
  body.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||gesture)return;
    ignoreClick=false;
    const grip=e.target.closest('[data-layer-drag-grip]');
    // Preserve native touch scrolling from the rest of the row.
    if(e.pointerType==='touch'&&!grip)return;
    const row=e.target.closest('[data-stack-type]');
    if(row&&(grip||e.target.closest('.gs-layer-select'))){
      gesture={id:e.pointerId,o:rowRef(row),row,x:e.clientX,y:e.clientY,moved:false};
    }
  };
  body.onpointermove=e=>{
    if(gesture?.id!==e.pointerId)return;
    if(!gesture.moved){
      if(Math.hypot(gesture.x-e.clientX,gesture.y-e.clientY)<5)return;
      gesture.moved=true;ignoreClick=true;lastClick=null;body.setPointerCapture(e.pointerId);
      gesture.row.dataset.layerDragging='';body.dataset.layerDragging='';
    }
    gesture.x=e.clientX;gesture.y=e.clientY;mark(dropAt(e.clientX,e.clientY));
    if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollWhileDragging);
    e.preventDefault();
  };
  const endDrag=(e,apply)=>{
    if(gesture?.id!==e.pointerId)return;
    const source=gesture,target=apply&&source.moved?dropAt(e.clientX,e.clientY):null;
    gesture=null;mark(null);delete body.dataset.layerDragging;delete source.row.dataset.layerDragging;
    if(body.hasPointerCapture(e.pointerId))body.releasePointerCapture(e.pointerId);
    if(scrollFrame)cancelAnimationFrame(scrollFrame);scrollFrame=0;
    if(target){const moved=moveRow(source.o,target.o,target.where);if(moved)focus(moved);}
  };
  body.onpointerup=e=>endDrag(e,true);
  body.onpointercancel=e=>endDrag(e,false);
  body.onlostpointercapture=e=>{
    // Releasing the handle's implicit touch capture fires a bubbling event
    // when the scroll container takes over. The container still owns the drag.
    if(e.target===body&&!body.hasPointerCapture(e.pointerId))endDrag(e,false);
  };
  body.onpointerleave=e=>{if(gesture&&!gesture.moved&&e.pointerType!=='touch')endDrag(e,false);};
  body.addEventListener('click',e=>{if(ignoreClick&&e.detail){ignoreClick=false;e.stopPropagation();e.preventDefault();}},true);

  function refresh(){
    if(!details.open)return;
    const g=graph(),{stack}=graphLayerPlan(g,{includeHidden:true}),current=active(),activeGroupId=activeFolder();
    const key=activeGroupId?'folder:'+activeGroupId:current?.join(':');
    const setting=current?.[0]==='layer'?g.layers[current[1]]:null;
    groupingLayers.hidden=chosenLayers.size<2;
    ungroupingLayers.hidden=!activeFolder();
    clear.disabled=!stack.length&&!drawableRefs(g).length;
    remove.disabled=!current||!!(setting?.locked||setting?.hidden);
    settings.hidden=!stack.length;settings.toggleAttribute('data-no-layer',!current&&!activeGroupId);
    hide.disabled=lock.disabled=!current;
    all.disabled=!current||!!(setting?.locked||setting?.hidden);
    layerGlyph(hide,setting?.hidden?'show':'hide',setting?.hidden?'Харуулах':'Нуух');hide.setAttribute('aria-pressed',String(!!setting?.hidden));
    layerGlyph(lock,setting?.locked?'unlock':'lock',setting?.locked?'Тайлах':'Түгжих');lock.setAttribute('aria-pressed',String(!!setting?.locked));
    const grouping=groupAction(false),ungroup=grouping==='ungroup';group.disabled=!grouping;
    layerGlyph(group,ungroup?'ungroup':'group',ungroup?'Бүлэг задлах':'Бүлэг болгох',ungroup?'Бүлэг задлах (Ctrl+Shift+G / ⌥⇧G)':'Бүлэг болгох (Ctrl+G / ⌥G)');
    group.setAttribute('aria-keyshortcuts',studioAria(ungroup?'Shift+G':'G'));
    const titles=layerTitles();
    const makeLayer=([type,i],rank)=>[{type,i},titles.get(type+':'+i),rank];
    const blocks=[],folders=new Map();
    stack.forEach((ref,i)=>{
      const folder=ref[0]==='layer'?g.layers[ref[1]].folder:null;
      if(!folder){blocks.push([makeLayer(ref,i)]);return;}
      let block=folders.get(folder);
      if(!block){
        block=[[{type:'folder',i:folder},layerFolderName(g,folder)??'Давхаргын бүлэг '+folder,i]];
        folders.set(folder,block);blocks.push(block);
      }
      if(openFolders.has(folder))block.splice(1,0,[...makeLayer(ref,i),folder]);
    });
    const main=blocks.reverse().flat();
    const groups=(g.groups??[]).flatMap((row,i)=>visibleGroup(i)&&!main.some(([o,title])=>o.type==='group'&&o.i===i||o.type==='layer'&&!Array.isArray(row)&&g.layers[o.i].members.length===row.members.length&&row.members.every(ref=>g.layers[o.i].members.some(member=>member[0]===ref[0]&&member[1]===ref[1])))?[[{type:'group',i},groupTitle(i)]]:[]);
    const currentTitle=main.find(([o])=>o.type+':'+o.i===key)?.[1]??'';
    const implicitMain=current?.[0]==='graph';
    if(implicitMain)name.placeholder=currentTitle;
    else name.removeAttribute('placeholder');
    if(name.dataset.currentLayer!==key||name!==document.activeElement)name.value=implicitMain?'':currentTitle;
    name.dataset.currentLayer=key??'';
    const signatureNext=JSON.stringify([key,...[...main,...groups].map(([o,title,rank])=>[o,title,rank,selected(o),chosenLayers.has(o.type+':'+o.i),o.type==='folder'&&openFolders.has(o.i),activeFolder()===o.i,
      o.type==='layer'&&g.layers[o.i].hidden,o.type==='layer'&&g.layers[o.i].locked])]);
    if(signatureNext===signature)return;signature=signatureNext;
    const focused=body.contains(document.activeElement)?document.activeElement.closest('.gs-layer-row')?.querySelector('.gs-layer-select'):null;
    const scroll=body.scrollTop,outer=details.closest('.gs-layers-window'),outerScroll=outer?.scrollTop;
    const frag=document.createDocumentFragment();
    frag.append(make('p','gs-layer-note','Давхаргыг чирж эрэмбэлнэ. Нэрийг давхар товшиж солино.'));
    const boundary=where=>{const el=make('div','gs-stack-boundary');el.dataset.stackEdge=where;el.setAttribute('aria-hidden','true');return el;};
    frag.append(boundary('above'));
    for(const [obj,title,rank,folder] of [...main,...groups]){
      if(obj===groups[0]?.[0])frag.append(boundary('below'),make('h4','gs-layer-kind','Бүлгүүд'));
      const row=make('div','gs-layer-row'),select=make('button','gs-layer-select',title||'∅');
      select.type='button';select.title=title;select.dataset.layerType=obj.type;select.dataset.layerId=String(obj.i);
      const chosen=chosenLayers.size?chosenLayers.has(obj.type+':'+obj.i):selected(obj);
      select.setAttribute('aria-pressed',String(obj.type==='folder'?activeFolder()===obj.i:chosen));
      if(rank!==undefined){
        row.dataset.stackType=obj.type;row.dataset.stackId=String(obj.i);
        select.setAttribute('aria-keyshortcuts','F2 Alt+Enter Alt+ArrowUp Alt+ArrowDown');
        select.setAttribute('aria-description','Давхар товших, F2 эсвэл Alt / ⌥ + Enter: нэр солих. Alt / ⌥ + ↑ / ↓: эрэмбэлэх.');
      }
      if(folder){row.classList.add('gs-layer-child');row.dataset.stackParent=String(folder);}
      if(obj.type==='folder'){
        const expanded=openFolders.has(obj.i);
        row.classList.add('gs-layer-folder');
        const toggle=make('button','gs-layer-step gs-layer-icon-button');
        toggle.type='button';toggle.dataset.layerFolderToggle=String(obj.i);
        toggle.setAttribute('aria-expanded',String(expanded));layerGlyph(toggle,expanded?'open':'closed',expanded?'Бүлэг хураах':'Бүлэг дэлгэх');
        toggle.onclick=()=>{discloseFolder(obj.i);focus(obj);};row.append(toggle);
        if(layerFolderName(g,obj.i))select.dataset.siteNoTranslate='';
      }
      if(rank!==undefined&&obj.type+':'+obj.i===key)select.setAttribute('aria-current','true');
      if(obj.type==='layer'){
        const state=g.layers[obj.i];
        select.dataset.siteNoTranslate='';
        if(state.hidden||state.locked){
          const status=make('small','gs-layer-state',[state.hidden?'Далд':'',state.locked?'Түгжээтэй':''].filter(Boolean).join(' · '));
          row.append(status);
        }
      }
      select.onclick=event=>{
        if(rank!==undefined&&event.detail&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
          if(lastClick&&lastClick.key===keyOf(obj)&&event.timeStamp-lastClick.time<450){
            beginRename(obj,title);return;
          }
          lastClick={key:keyOf(obj),time:event.timeStamp};
        }else lastClick=null;
        pick(obj,undefined,event);focus(obj);
      };
      if(rank!==undefined)select.onkeydown=e=>{
        if(e.defaultPrevented||e.isComposing)return;
        if((e.key==='F2'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)||(e.key==='Enter'&&optionOnly(e)&&!e.shiftKey)){e.preventDefault();beginRename(obj,title);return;}
        if(!optionOnly(e)||e.shiftKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();
        const siblings=main.filter(([o,, ,parent])=>parent===folder),i=siblings.findIndex(([o])=>same(o,obj));
        const up=e.key==='ArrowUp',neighbor=siblings[i+(up?-1:1)]?.[0];
        if(neighbor){const moved=moveRow(obj,neighbor,up?'above':'below');if(moved)focus(moved);}
      };
      if(same(renaming?.o,obj)){
        const input=make('input','gs-layer-inline-name');input.dataset.layerInlineName='';
        input.value=renaming.title;input.maxLength=200;
        input.setAttribute('aria-label',obj.type==='folder'?'Бүлгийн нэр':'Давхаргын нэр');
        input.onkeydown=e=>{
          if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();e.stopPropagation();endRename(e.key==='Enter',input);}
        };
        input.onblur=()=>endRename(true,input);
        row.append(input);
      }else row.append(select);
      if(compactRows&&!same(renaming?.o,obj)){
        if(rank!==undefined&&obj.type!=='folder'){
          const state=obj.type==='layer'?g.layers[obj.i]:{},ref=[obj.type,obj.i];
          const act=key=>{editLayer(key,undefined,ref);focus(obj);};
          const visibility=action(row,state.hidden?'Харуулах':'Нуух',state.hidden?'show':'hide',()=>act('hide'));
          visibility.dataset.rowAction='visibility';visibility.setAttribute('aria-pressed',String(!!state.hidden));
          const locking=action(row,state.locked?'Тайлах':'Түгжих',state.locked?'unlock':'lock',()=>act('lock'));
          locking.dataset.rowAction='lock';locking.setAttribute('aria-pressed',String(!!state.locked));
          const currentRow=obj.type+':'+obj.i===key;
          const del=action(row,currentRow?'Давхарга устгах':'Устгахын тулд энэ давхаргыг сонгоно уу','delete',()=>act('delete'));
          del.dataset.rowAction='delete';del.disabled=!currentRow||!!(state.hidden||state.locked);
        }
        if(rank!==undefined){
          const grip=make('span','gs-layer-drag-grip');layerGlyph(grip,'grip','');
          grip.removeAttribute('aria-label');grip.setAttribute('aria-hidden','true');
          grip.title=siteText('Чирж эрэмбэлэх','Drag to reorder');grip.dataset.layerDragGrip='';grip.style.touchAction='none';row.append(grip);
        }
      }
      frag.append(row);
    }
    if(!groups.length)frag.append(boundary('below'));
    body.replaceChildren(frag);
    if(focused)focus({type:focused.dataset.layerType,i:focused.dataset.layerId});
    body.scrollTop=scroll;if(outer)outer.scrollTop=outerScroll;
  }
  function focus(obj){[...body.querySelectorAll('[data-layer-type]')].find(el=>el.dataset.layerType===obj.type&&el.dataset.layerId===String(obj.id??obj.i))?.focus({preventScroll:true});}
  details.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!['Delete','Backspace'].includes(e.key))return;
    if(!e.target.matches('button[data-layer-type]'))return;
    e.preventDefault();
    const {layerType,layerId}=e.target.dataset;
    const current=active();
    if(!current||layerType!==current[0]||layerId!==String(current[1]))return;
    editLayer('delete',undefined,current);
  });
  details.ontoggle=refresh;
  return {refresh};
}
