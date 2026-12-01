import {drawableRefs,graphLayerPlan,isLayerEditable} from './graph-layer-order.js?v=156';
import {connectorVisible} from './graph-connectors.js?v=149';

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

export function createLayers(parent,{graph,shapeTitle,connectorTitle,edgeTitle,visibleGroup,groupTitle,selected,active,pick,step,selectAll,editLayer,groupAction,activeFolder,openFolders,chosenLayers,discloseFolder,editFolder}){
  const make=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const details=make('details','gs-layers'),summary=make('summary','','Давхарга'),body=make('div','gs-layer-list');
  const tools=make('div','gs-layer-tools'),settings=make('div','gs-layer-settings'),name=make('input','gs-layer-name');
  function action(parent,caption,key,fn){
    const b=make('button','',caption);b.type='button';b.dataset.layerAction=key;b.onclick=fn;parent.append(b);return b;
  }
  action(tools,'Шинэ давхарга','new',()=>{editLayer('new');name.focus({preventScroll:true});name.select();});
  const all=action(tools,'Давхаргын бүх объектыг сонгох','all',selectAll);
  all.dataset.selectLayerAll='';all.setAttribute('aria-keyshortcuts','Control+A Meta+A');all.title='Ctrl+A / ⌘A';
  const group=action(tools,'Бүлэг болгох','group',()=>groupAction(true));
  const groupingLayers=action(tools,'Давхаргуудыг бүлэглэх','group-layers',()=>editFolder('group'));
  const ungroupingLayers=action(tools,'Давхаргын бүлэг задлах','ungroup-layers',()=>editFolder('ungroup'));
  const clear=action(tools,'Самбар цэвэрлэх','clear',()=>editLayer('clear'));
  name.type='text';name.maxLength=200;name.setAttribute('aria-label','Давхаргын нэр');
  function rename(){
    // An implicit main graph has a localizable display label, not an authored
    // layer name. Enter on its empty placeholder must not materialize a name.
    if(active()?.[0]!=='graph'||name.value.trim())editLayer('rename',name.value);
  }
  name.onchange=()=>{rename();refresh();};
  name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rename();name.select();}};
  settings.append(name);
  const hide=action(settings,'Нуух','hide',()=>editLayer('hide')),lock=action(settings,'Түгжих','lock',()=>editLayer('lock'));
  const remove=action(settings,'Давхарга устгах','delete',()=>editLayer('delete'));
  details.append(summary,tools,settings,body);parent.append(details);
  // Keeps the label editor's focus stable: rendering is lazy and signatures
  // ignore all positions/styles that do not alter rows or their order.
  let signature='';
  function refresh(){
    if(!details.open)return;
    const g=graph(),{stack}=graphLayerPlan(g,{includeHidden:true}),current=active(),key=current?.join(':');
    const setting=current?.[0]==='layer'?g.layers[current[1]]:null;
    groupingLayers.hidden=chosenLayers.size<2;
    ungroupingLayers.hidden=!activeFolder();
    clear.disabled=!stack.length&&!drawableRefs(g).length;
    remove.disabled=!current||!!(setting?.locked||setting?.hidden);
    settings.hidden=!current;all.disabled=!current||!!(setting?.locked||setting?.hidden);
    hide.textContent=setting?.hidden?'Харуулах':'Нуух';hide.setAttribute('aria-pressed',String(!!setting?.hidden));
    lock.textContent=setting?.locked?'Тайлах':'Түгжих';lock.setAttribute('aria-pressed',String(!!setting?.locked));
    const grouping=groupAction(false);group.disabled=!grouping;group.textContent=grouping==='ungroup'?'Бүлэг задлах':'Бүлэг болгох';
    const makeLayer=([type,i],rank)=>[{type,i},type==='layer'?g.layers[i].name:type==='group'?groupTitle(i):
      type==='graph'?'Үндсэн граф':type==='shape'?shapeTitle(g.shapes[i],i):connectorTitle(g.connectors[i],i),rank];
    const blocks=[],folders=new Map();
    stack.forEach((ref,i)=>{
      const folder=ref[0]==='layer'?g.layers[ref[1]].folder:null;
      if(!folder){blocks.push([makeLayer(ref,i)]);return;}
      let block=folders.get(folder);
      if(!block){
        block=[[{type:'folder',i:folder},'Давхаргын бүлэг '+folder,i]];
        folders.set(folder,block);blocks.push(block);
      }
      if(openFolders.has(folder))block.splice(1,0,[...makeLayer(ref,i),folder]);
    });
    const main=blocks.reverse().flat();
    const groups=(g.groups??[]).flatMap((row,i)=>visibleGroup(i)&&!main.some(([o,title])=>o.type==='group'&&o.i===i||o.type==='layer'&&!Array.isArray(row)&&title===groupTitle(i)&&g.layers[o.i].members.length===row.members.length)?[[{type:'group',i},groupTitle(i)]]:[]);
    const currentTitle=main.find(([o])=>o.type+':'+o.i===key)?.[1]??'';
    const implicitMain=current?.[0]==='graph';
    if(implicitMain){if(!name.hasAttribute('placeholder'))name.placeholder='Үндсэн граф';}
    else name.removeAttribute('placeholder');
    if(name.dataset.currentLayer!==key||name!==document.activeElement)name.value=implicitMain?'':currentTitle;
    name.dataset.currentLayer=key??'';
    const signatureNext=JSON.stringify([key,...[...main,...groups].map(([o,title,rank])=>[o,title,rank,selected(o),chosenLayers.has(o.type+':'+o.i),o.type==='folder'&&openFolders.has(o.i),activeFolder()===o.i,
      o.type==='layer'&&g.layers[o.i].hidden,o.type==='layer'&&g.layers[o.i].locked])]);
    if(signatureNext===signature)return;signature=signatureNext;
    const focused=body.contains(document.activeElement)?document.activeElement.closest('.gs-layer-row')?.querySelector('.gs-layer-select'):null;
    const scroll=body.scrollTop,outer=details.closest('.gs-layers-window'),outerScroll=outer?.scrollTop;
    const frag=document.createDocumentFragment();
    frag.append(make('p','gs-layer-note','Урд талын объект эхэнд харагдана. Граф, дүрс, холбоосыг нэг жагсаалтаар эрэмбэлнэ.'));
    for(const [obj,title,rank,folder] of [...main,...groups]){
      if(obj===groups[0]?.[0])frag.append(make('h4','gs-layer-kind','Бүлгүүд'));
      const row=make('div','gs-layer-row'),select=make('button','gs-layer-select',title||'∅');
      select.type='button';select.title=title;select.dataset.layerType=obj.type;select.dataset.layerId=String(obj.i);
      const chosen=chosenLayers.size?chosenLayers.has(obj.type+':'+obj.i):selected(obj);
      select.setAttribute('aria-pressed',String(obj.type==='folder'?activeFolder()===obj.i:chosen));
      if(folder)row.classList.add('gs-layer-child');
      if(obj.type==='folder'){
        const expanded=openFolders.has(obj.i);
        row.classList.add('gs-layer-folder');
        const toggle=make('button','gs-layer-step',expanded?'▾':'▸');
        toggle.type='button';toggle.dataset.layerFolderToggle=String(obj.i);
        toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',expanded?'Бүлэг хураах':'Бүлэг дэлгэх');
        toggle.onclick=()=>{discloseFolder(obj.i);focus(obj);};row.append(toggle);
        select.ondblclick=()=>{if(!openFolders.has(obj.i))discloseFolder(obj.i);focus(obj);};
      }
      if(rank!==undefined&&obj.type+':'+obj.i===key)select.setAttribute('aria-current','true');
      if(obj.type==='layer'){
        const state=g.layers[obj.i];
        const [[kind,id]=[]]=state.members;
        // Localize the names produced by the editor, not names the author
        // typed. The editable value and serialized document stay verbatim.
        const auto=/^Давхарга \d+$/u.test(state.name)||state.name==='Үндсэн граф'||state.name==='Оруулсан граф'||
          (state.members.length===1&&(kind==='shape'&&state.name===shapeTitle(g.shapes[id],id)||
           kind==='connector'&&state.name==='Холбоос '+(id+1)));
        if(!auto)select.dataset.siteNoTranslate='';
        if(state.hidden||state.locked){
          const status=make('small','gs-layer-state',[state.hidden?'Далд':'',state.locked?'Түгжээтэй':''].filter(Boolean).join(' · '));
          row.append(status);
        }
      }
      select.onclick=event=>{pick(obj,undefined,event);focus(obj);};row.append(select);
      if(rank!==undefined&&!folder)for(const [dir,icon,label] of [[1,'↑','Нэг давхаргаар урагшлуулах'],[-1,'↓','Нэг давхаргаар хойшлуулах']]){
        const b=make('button','gs-layer-step',icon);b.type='button';b.setAttribute('aria-label',label);b.title=label;
        b.dataset.layerShift=String(dir);const top=main.filter(row=>!row[3]);b.disabled=dir===1?obj===top[0]?.[0]:obj===top.at(-1)?.[0];
        b.onclick=()=>{focus(step(obj,dir)??obj);};row.append(b);
      }
      frag.append(row);
    }
    body.replaceChildren(frag);
    if(focused)focus({type:focused.dataset.layerType,i:focused.dataset.layerId});
    body.scrollTop=scroll;if(outer)outer.scrollTop=outerScroll;
  }
  function focus(obj){[...body.querySelectorAll('[data-layer-type]')].find(el=>el.dataset.layerType===obj.type&&el.dataset.layerId===String(obj.id??obj.i))?.focus({preventScroll:true});}
  details.addEventListener('keydown',e=>{
    if((e.key==='Delete'||e.key==='Backspace')&&e.target.matches('button[data-layer-type]')&&active()){
      e.preventDefault();editLayer('delete');
    }
  });
  details.ontoggle=refresh;
  return {refresh};
}
