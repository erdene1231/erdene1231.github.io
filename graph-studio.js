import {MAX_GRAPH_NODES,maxGraphNodes} from './graph-limits.js?v=130';
import {artboardFrame,artboardNodePoint,artboardRoutes,artboardArrowPath,artboardColor,artboardTextColor,artboardShapePresentation} from './graph-artboard.js?v=131';
import {artboardControls,artboardNodeControls,artboardEdgeControls} from './graph-studio-artboard-controls.js?v=131';
// The public workspace and the tutorial dialog edit the same diagram document.
import {edgeRoutes,edgeMode,edgeModes,edgeTitle} from './graph-edge-routes.js?v=103';
import {graphPoint, createForceLayout, teachingLayout} from './graph-studio-layout.js?v=111';
import {nextGraphNodeId, removeGraphItems} from './graph-studio-numbering.js?v=111';
import {validateExtendedBlock} from './tutorial-blocks.js?v=132';
import {MAX_SHAPES,newShape,translateShape,resizeShape} from './graph-shapes.js?v=129';
import {isShapeTool,shapeTitle,shapeInspector,studioShapeLayers} from './graph-studio-shapes.js?v=132';

const clone = value => structuredClone(value);
const bounded = p => Math.round(Math.min(100, Math.max(0,p))*100)/100;
const NS = 'http://www.w3.org/2000/svg';
function tag(name, cls, text) {
  const e = document.createElement(name);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function svg(name, attrs, text) {
  const el = document.createElementNS(NS,name);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if (text !== undefined) el.textContent = text;
  return el;
}
function button(label, fn, cls='') {
  const el=tag('button',cls,label); el.type='button'; el.onclick=fn; return el;
}
function validate(b) {
  if (!b || b.type!=='diagram' || !['graph','tree'].includes(b.kind)) throw Error('Граф эсвэл модны JSON сонгоно уу.');
  validateExtendedBlock(b);
}
export function sampleGraph() {
  return {type:'diagram',kind:'graph',nodes:[
    {id:'0',label:'0',x:25,y:38},{id:'1',label:'1',x:50,y:23},
    {id:'2',label:'2',x:75,y:40},{id:'3',label:'3',x:59,y:73},
    {id:'4',label:'4',x:34,y:78}],edges:[['0','1'],['1','2'],['0','3'],['4','3']],
    edgeStyles:[{label:'2'},{label:'4'},{label:'7'},{label:'3'}]};
}
const short = (s,n) => [...s].length>n ? [...s].slice(0,n-1).join('')+'…' : s;
let workspaceCount=0;
const glyphs={
  select:'M5 3l13 10-6 1.5-2.5 6-4.5-17.5z',
  multi:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  pan:'M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  shapes:'M3 3h8v8H3zm11 15a4 4 0 1 1 8 0 4 4 0 0 1-8 0zm-11 3 8-8',
  layout:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  inspector:'M3 5h18v14H3zm11 0v14m2-10h2m-2 4h2',
  fullscreen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'
};
function actionIcon(el,name,label){
  const icon=svg('svg',{class:'gs-tool-icon',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.7,
    'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'});
  icon.append(svg('path',{d:glyphs[name]}));
  el.classList.add('gs-tool-action');el.replaceChildren(icon,tag('span','gs-tool-label',label));
}
const modes={select:'Сонгох',pan:'Зөөж харах',node:'+ Орой',edge:'+ Ирмэг',line:'+ Шугам',rect:'+ Тэгш өнцөгт',text:'+ Текст',brace:'+ Хаалт'};
const help={pan:'Самбарыг чирж эсвэл сумтай товчоор зөөж харна. + / − томруулж, 0 дарж графыг бүхэлд нь харна.',select:'Оройг чирж байрлуулна. Shift эсвэл Ctrl/⌘: олон сонгох. Зай + чирэх: самбар зөөх. Дугуй: томруулах.',
  node:'Самбар дээр дарж орой нэмнэ. Гараас нэмэх бол самбарт Tab-аар очоод Enter дарна.',
  edge:'Холбох хоёр оройг дарааллаар нь сонгоно уу.',
  line:'Шугамын эхлэлээс төгсгөл хүртэл чирнэ. Тасархай зураасыг Тохиргооноос өөрчилнө.',
  rect:'Тэгш өнцөгтийн нэг булангаас нөгөө хүртэл чирнэ. Булангийн бариулаар хэмжээг өөрчилнө.',
  text:'Текст байрлуулах цэг дээр дарж, бичгээ Тохиргоонд засна.',
  brace:'Хаалтын нэг үзүүрээс нөгөө хүртэл чирнэ.'};

// Rounded node capsules stay compact with long source labels; full text remains in the inspector.
export function mountGraphStudio(host, original, {onChange, footer}={}) {
  validate(original);
  let graph=clone(original),mode='select',first=null,forceMode=false,drag=null,multi=false;
  let motion=null,forceFrame=0,forceSession=0,selectedShape=null,shapePreview=null;
  const fixed=new Set();
  // The camera is per mounted workspace; navigation is never an edit, an
  // undo step, a saved coordinate, or a reason to mark an account graph dirty.
  let camera={x:.5,y:.5,z:1},showGrid=true,snap=false;
  const selectedNodes=new Set(),selectedEdges=new Set();
  const total=()=>selectedNodes.size+selectedEdges.size;
  const clear=()=>{selectedNodes.clear();selectedEdges.clear();selectedShape=null;};
  const includes=s=>s.type==='node'?selectedNodes.has(s.id):selectedEdges.has(s.i);
  function toggle(s){const [set,key]=s.type==='node'?[selectedNodes,s.id]:[selectedEdges,s.i];if(set.has(key))set.delete(key);else set.add(key);}
  const pickValue=s=>s.type==='node'?'n'+graph.nodes.findIndex(n=>n.id===s.id):'e'+s.i;
  let past=[],future=[],lastField=null,lastTime=0,frame=0,disposed=false;
  const root=tag('section','gs-workspace');host.append(root);
  const serial=++workspaceCount,bar=tag('div','gs-toolbar'),history=tag('div','gs-tools gs-history');
  function group(title,kind){
    const wrap=tag('div','gs-toolgroup'),label=tag('span','gs-group-label',title),items=tag('div','gs-tools');
    wrap.dataset.toolgroup=kind;label.id='gs-tools-'+serial+'-'+kind;
    wrap.setAttribute('role','group');wrap.setAttribute('aria-labelledby',label.id);
    wrap.append(label,items);bar.append(wrap);return items;
  }
  const editTools=group('Засах','edit'),drawTools=group('Зурах','draw'),viewTools=group('Харах','view');
  const popovers=[];
  function disclosure(label,cls){
    const node=tag('details','gs-popover '+cls),summary=tag('summary','gs-popover-trigger',label),items=tag('div','gs-popover-body');
    actionIcon(summary,cls==='gs-shape-menu'?'shapes':'layout',label);summary.setAttribute('aria-label',label);node.append(summary,items);popovers.push(node);
    node.addEventListener('toggle',()=>{if(node.open)for(const other of popovers)if(node!==other)other.open=false;});
    node.addEventListener('keydown',e=>{if(e.key==='Escape'&&node.open){e.preventDefault();e.stopPropagation();node.open=false;summary.focus();}});
    return {node,summary,items};
  }
  const dismissPopovers=e=>{for(const item of popovers)if(item.open&&!item.contains(e.target))item.open=false;};
  document.addEventListener('pointerdown',dismissPopovers,true);
  bar.setAttribute('aria-label','Граф зурах хэрэгслүүд');
  const grid=tag('div','gs-main'),drawing=tag('div','gs-drawing'),stage=svg('svg',{class:'gs-canvas',tabindex:'0',role:'group','aria-label':'Графын самбар'});
  const count=tag('span','gs-count'),aside=tag('aside','gs-inspector'),ins=tag('div','gs-ins-body'),picker=tag('select');
  picker.setAttribute('aria-label','Засах элемент');
  const rail=tag('div','gs-ins-header'),selection=tag('p','gs-selection'),list=tag('fieldset','gs-selection-list');
  selection.setAttribute('aria-live','polite');list.hidden=true;
  const inspectorTitle=tag('h2','','Тохиргоо'),inspectorHeader=tag('div','gs-ins-title');
  aside.id='gs-inspector-'+serial;inspectorTitle.id=aside.id+'-title';
  aside.setAttribute('aria-labelledby',inspectorTitle.id);
  const boardOptions=button('Самбар',()=>{inspectorOverride=true;select(null);picker.focus({preventScroll:true});},'gs-board-options');
  inspectorHeader.append(inspectorTitle,boardOptions);rail.append(inspectorHeader,picker,selection,list);
  const smallInspector=window.matchMedia('(max-width: 700px)');
  let inspectorOverride=null;
  const inspectorToggle=button('Тохиргоо',()=>{inspectorOverride=aside.hidden;updateInspector();},'gs-inspector-toggle');
  actionIcon(inspectorToggle,'inspector','Тохиргоо');
  inspectorToggle.setAttribute('aria-controls',aside.id);
  inspectorToggle.title='Тохиргооны самбар';inspectorToggle.setAttribute('aria-label',inspectorToggle.title);
  function updateInspector(){
    const show=inspectorOverride??(!smallInspector.matches||total()>0||selectedShape!==null||multi);
    aside.hidden=!show;root.toggleAttribute('data-inspector-closed',!show);
    inspectorToggle.setAttribute('aria-expanded',String(show));
  }
  const onInspectorMedia=()=>{inspectorOverride=null;updateInspector();};
  smallInspector.addEventListener('change',onInspectorMedia);
  const board=tag('div','gs-board'),viewBar=tag('div','gs-viewbar'),world=svg('g',{class:'gs-world'});
  const bounds=svg('g',{class:'gs-coordinate-bounds','aria-hidden':'true'}),figure=svg('g',{class:'gs-figure'});
  const outline=svg('rect',{class:'gs-coordinate-box'}),axes=[
    svg('text',{'text-anchor':'start'},'0, 0'),svg('text',{'text-anchor':'end'},'100, 0'),
    svg('text',{'text-anchor':'start'},'0, 100'),svg('text',{'text-anchor':'end'},'100, 100')];
  bounds.append(outline,...axes);world.append(bounds,figure);stage.append(world);viewBar.setAttribute('role','group');viewBar.setAttribute('aria-label','Самбарын харагдац');
  aside.append(rail,ins);drawing.append(stage,count);board.append(drawing,viewBar);grid.append(board,aside);
  const status=tag('p','gs-status');status.setAttribute('role','status');
  const foot=tag('div','gs-foot');foot.append(status);if(footer)foot.append(footer);
  root.append(bar,grid,foot);
  stage.setAttribute('aria-description','Зай товчийг дарж байгаад самбарыг чирнэ. Хулганы дугуйгаар заагчийн байрлалд томруулж, жижигрүүлнэ.');
  const buttons={};
  const {node:shapeMenu,summary:shapeSummary,items:shapeTools}=disclosure('Дүрс нэмэх','gs-shape-menu');
  shapeTools.classList.add('gs-shape-menu-items');
  for(const [id,title] of Object.entries(modes)){
    const isShape=isShapeTool(id);
    buttons[id]=button(title,()=>{choose(id);if(isShape)stage.focus({preventScroll:true});});
    (isShape?shapeTools:id==='select'?editTools:id==='pan'?viewTools:drawTools).append(buttons[id]);
    if(!isShape)buttons[id].dataset.modeTool=id;
    if(id==='select'||id==='pan'){actionIcon(buttons[id],id,title);buttons[id].setAttribute('aria-label',title);}
  }
  drawTools.append(shapeMenu);
  const multiButton=button('Олон сонгох',()=>{if(!multi&&mode!=='select')choose('select');setMulti(!multi);});
  multiButton.setAttribute('aria-pressed','false');actionIcon(multiButton,'multi','Олон сонгох');editTools.append(multiButton,history);
  function setMulti(value){multi=value;multiButton.setAttribute('aria-pressed',String(value));list.hidden=!value;
    if(value)say('Олон сонголт асаалттай. Самбар дээр дарж эсвэл жагсаалтаас тэмдэглэнэ.');
    renderList();inspect();paint();}
  const force=button('Force',()=>setForceMode(!forceMode));
  force.setAttribute('aria-pressed','false');
  force.title='Графыг төвд, боломжтой үед тэгш хэмтэй байрлуулна. Орой дээр дарж тогтоох эсвэл суллана.';
  const releaseAll=button('Бүх оройг суллах',()=>{
    finishForce();const previous=snapshot();fixed.clear();paint();force.focus({preventScroll:true});startForce(true,false,previous);
    say('Бүх оройн тогтоолтыг суллав. Force графыг дахин төвлөрүүлнэ.');
  });
  releaseAll.hidden=true;
  releaseAll.title='Тогтоосон бүх оройг суллаж, графыг дахин төвлөрүүлэх';
  const {node:layoutMenu,summary:layoutSummary,items:layoutTools}=disclosure('Байрлуулах','gs-layout-menu');
  layoutTools.append(force,releaseAll);viewTools.append(layoutMenu);
  const layout=tag('select'),layoutLabel=tag('label','gs-layout');
  layoutLabel.append(tag('span','','Байрлал'),layout);layoutTools.append(layoutLabel);
  layout.add(new Option('Сонгох…',''));layout.add(new Option('Тойргоор','circle'));layout.add(new Option('Модны түвшнээр','tree'));
  layout.setAttribute('aria-label','Оройн байрлал');layout.title='Модны үндэс болгох оройг сонгож болно';
  layout.onchange=()=>{
    const kind=layout.value;layout.value='';if(!kind)return;
    if(forceMode)setForceMode(false);
    const {w,h}=graphFrame(),rootId=selectedNodes.size===1?[...selectedNodes][0]:undefined;
    const pts=teachingLayout(graph,kind,w,h,rootId);
    if(pts.some((p,i)=>{const old=graphPoint(graph.nodes[i],i,pts.length);return p.x!==old.x||p.y!==old.y;})){
      record();pts.forEach((p,i)=>Object.assign(graph.nodes[i],p));commit();
    }
    fit();layoutMenu.open=false;layoutSummary.focus();
    say(kind==='circle'?'Оройнуудыг тойргоор байрлууллаа.':('Оройнуудыг '+(rootId!==undefined?rootId+' оройноос эхлэн ':'')+'түвшнээр байрлууллаа. Бүх ирмэг хэвээр үлдсэн.'));
  };
  const minus=button('−',()=>zoom(1/1.25)),scale=button('100%',resetView),plus=button('+',()=>zoom(1.25)),fitButton=button('Багтаах',fit);
  const title=(el,t)=>{el.title=t;el.setAttribute('aria-label',t);};
  title(minus,'Жижигрүүлэх');title(plus,'Томруулах');title(scale,'Харагдацыг 100% болгох');title(fitButton,'Графыг бүхэлд нь багтаах');
  const gridButton=button('Тор',()=>{showGrid=!showGrid;if(!showGrid)snap=false;renderCamera();});
  const snapButton=button('Торонд тааруулах',()=>{snap=!snap;if(snap)showGrid=true;renderCamera();});
  stage.dataset.spacePan='false';
  viewBar.title='Координатын хүрээ: 0–100 · Зай + чирэх: самбар зөөх · Хулганы дугуй: заагч дээр томруулах / жижигрүүлэх';
  gridButton.title='5 нэгж тутмын координатын тор';snapButton.title='Шинэ болон чирсэн оройг хамгийн ойрын торны цэгт байрлуулах';
  const zoomTools=tag('div','gs-view-group'),gridTools=tag('div','gs-view-group');
  zoomTools.append(minus,scale,plus,fitButton);gridTools.append(gridButton,snapButton);viewBar.append(zoomTools,gridTools);
  const back=button('↶',()=>travel(false)),forward=button('↷',()=>travel(true));
  back.setAttribute('aria-label','Буцаах');forward.setAttribute('aria-label','Сэргээх');
  back.setAttribute('aria-keyshortcuts','Control+Z Meta+Z');
  forward.setAttribute('aria-keyshortcuts','Control+Shift+Z Meta+Shift+Z');
  back.title='Буцаах (Ctrl+Z / ⌘Z)';forward.title='Сэргээх (Ctrl+Shift+Z / ⌘⇧Z)';
  const fullscreen=button('Бүтэн дэлгэц',()=>setFullscreen(!root.hasAttribute('data-fullscreen')),'gs-fullscreen');
  fullscreen.title='Графын засварлагчийг бүтэн дэлгэцээр харах';
  history.append(back,forward);
  actionIcon(fullscreen,'fullscreen','Бүтэн дэлгэц');
  fullscreen.setAttribute('aria-label','Бүтэн дэлгэц');
  fullscreen.setAttribute('aria-pressed','false');
  gridTools.append(inspectorToggle,fullscreen);
  const background=[];
  function setFullscreen(value,focus=true){
    if(value===root.hasAttribute('data-fullscreen'))return;
    // Expand this exact editor in place, including its canvas, toolbar and
    // inspector. A viewport overlay also works inside the tutorial modal
    // and on phones where element-level browser fullscreen is unavailable.
    root.toggleAttribute('data-fullscreen',value);
    actionIcon(fullscreen,'fullscreen',value?'Хэвийн хэмжээ':'Бүтэн дэлгэц');
    fullscreen.setAttribute('aria-label',value?'Хэвийн хэмжээ':'Бүтэн дэлгэц');
    fullscreen.setAttribute('aria-pressed',String(value));
    fullscreen.title=value?'Хэвийн хэмжээнд буцах (Esc)':'Графын засварлагчийг бүтэн дэлгэцээр харах';
    if(value){
      if(!root.closest('dialog[open]')){
        root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
        root.setAttribute('aria-label','Графын засварлагч');
      }
      for(let el=root; el.parentElement&&el!==document.body; el=el.parentElement){
        for(const sibling of el.parentElement.children){
          if(sibling!==el&&sibling instanceof HTMLElement&&!sibling.inert){
            sibling.inert=true;background.push(sibling);
          }
        }
        if(el.parentElement.matches('dialog[open]'))break;
      }
      document.addEventListener('keydown',fullscreenKeys,true);
    }else{
      root.removeAttribute('role');root.removeAttribute('aria-modal');root.removeAttribute('aria-label');
      for(const el of background.splice(0))el.inert=false;
      document.removeEventListener('keydown',fullscreenKeys,true);
    }
    if(focus)fullscreen.focus({preventScroll:true});
  }
  function fullscreenKeys(event){
    if(event.isComposing)return;
    if(event.key==='Tab'){
      const controls=[...root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')]
        .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length);
      const first=controls[0],last=controls.at(-1);
      const from=document.activeElement;
      if(first&&(!root.contains(from)||from===(event.shiftKey?first:last))){
        event.preventDefault();(event.shiftKey?last:first).focus();
      }
      return;
    }
    if(event.key!=='Escape')return;
    const opened=popovers.find(el=>el.open);
    if(opened){event.preventDefault();event.stopPropagation();opened.open=false;opened.querySelector('summary').focus();return;}
    // Exit the expanded view before Escape can reset graph selection or
    // cancel the surrounding tutorial dialog.
    event.preventDefault();event.stopPropagation();setFullscreen(false);
  }
  function say(s){status.textContent=s;}
  function choose(m){if(m==='edge'||m==='node'||isShapeTool(m))finishForce();mode=m;first=null;for(const item of popovers)item.open=false;shapeSummary.dataset.drawing=String(isShapeTool(m));if(m!=='select'&&multi)setMulti(false);for(const [k,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(k===m));stage.dataset.mode=m;say(help[m]);paint();}
  function snapshot(){return {graph:clone(graph),fixed:[...fixed],forceSession};}
  function remember(field=null,previous=null){
    const now=Date.now();if(!field||field!==lastField||now-lastTime>1200){past.push(previous??snapshot());if(past.length>40)past.shift();}
    lastTime=now;lastField=field;future=[];updateHistory();
  }
  function record(field=null){finishForce();remember(field);}
  function updateHistory(){back.disabled=!past.length&&!motion?.independent;forward.disabled=!future.length;}
  function commit(){updateHistory();paint();onChange?.(clone(graph));}
  function travel(isForward){
    finishForce();
    const src=isForward?future:past,dst=isForward?past:future;if(!src.length)return;
    dst.push(snapshot());const state=src.pop();graph=state.graph;fixed.clear();
    if(forceMode&&state.forceSession===forceSession)state.fixed.forEach(id=>fixed.add(id));
    lastField=null;clear();first=null;renderList();inspect();commit();say(isForward?'Өөрчлөлтийг сэргээлээ.':'Өмнөх төлөвт буцаалаа.');
  }
  function extents(){return {w:stage.clientWidth||640,h:stage.clientHeight||460};}
  // Padding keeps a node at 0 or 100 fully visible without changing its
  // saved coordinate. Camera centering is still relative to the screen.
  function graphFrame({w,h}=extents()){
    const x=Math.min(64,w*.2),y=Math.min(39,h*.2);
    const padded={x,y,w:w-2*x,h:h-2*y};
    return graph.artboard?artboardFrame(graph.artboard,padded):padded;
  }
  function toGraph(x,y){
    const {w,h}=extents(),f=graphFrame({w,h}),{z}=camera;
    return {x:(camera.x*w+(x-w/2)/z-f.x)/f.w,y:(camera.y*h+(y-h/2)/z-f.y)/f.h};
  }
  function renderCamera(){
    const {w,h}=extents(),f=graphFrame({w,h}),{x,y,z}=camera,tx=w*(.5-x*z),ty=h*(.5-y*z);
    world.setAttribute('transform',`translate(${tx} ${ty}) scale(${z})`);
    // Grid and pointer math use the same world-space interval (5/100 on each axis).
    drawing.dataset.grid=String(showGrid);
    drawing.style.backgroundSize=`${f.w*z/4}px ${f.h*z/4}px, ${f.w*z/4}px ${f.h*z/4}px, ${f.w*z/20}px ${f.h*z/20}px, ${f.w*z/20}px ${f.h*z/20}px`;
    drawing.style.backgroundPosition=`${tx+f.x*z}px ${ty+f.y*z}px`;
    scale.textContent=Math.round(100*z)+'%';minus.disabled=z<=.5;plus.disabled=z>=2.5;
    gridButton.setAttribute('aria-pressed',String(showGrid));snapButton.setAttribute('aria-pressed',String(snap));
  }
  function resetView(){camera={x:.5,y:.5,z:1};renderCamera();}
  function zoom(factor,anchor){
    const {w,h}=extents(),{x,y,z}=camera,nz=Math.max(.5,Math.min(2.5,z*factor));
    const a=anchor||{x:w/2,y:h/2};
    camera={x:x+(a.x/w-.5)*(1/z-1/nz),y:y+(a.y/h-.5)*(1/z-1/nz),z:nz};
    renderCamera();
  }
  function fit(){
    // Local SVG bounds include the rendered text, loops and routed edges, not
    // just vertex centers. The group's own camera transform is excluded by SVG.
    if(graph.shapesOnly&&!graph.shapes?.length){resetView();return;}
    const b=figure.getBBox(),{w,h}=extents();
    camera={x:(b.x+b.width/2)/w,y:(b.y+b.height/2)/h,z:Math.max(.5,Math.min(2.5,(w-40)/Math.max(1,b.width),(h-40)/Math.max(1,b.height)))};
    renderCamera();
  }
  const snapTo=v=>snap?Math.round(v/5)*5:v;
  function forcePoint(n,i){return motion?.preview[i]??graphPoint(n,i,graph.nodes.length);}
  function setForceMode(value){
    if(value&&graph.shapesOnly)return;
    finishForce();forceMode=value;forceSession++;fixed.clear();force.setAttribute('aria-pressed',String(value));
    if(value&&mode!=='select')choose('select');
    inspect();paint();
    layoutSummary.dataset.active=String(value);
    if(value)startForce();
    say(value?'Force графыг төвд, боломжтой үед тэгш хэмтэй байрлуулна. Орой дээр дарж тогтоох эсвэл суллана. Чирж тавьсан орой тогтоно.':'Force унтарлаа. Одоогийн байрлалыг хэвээр үлдээлээ.');
  }
  function finishForce(notify=true){
    if(!motion)return;
    const state=motion;motion=null;cancelAnimationFrame(forceFrame);forceFrame=0;delete root.dataset.forceRunning;
    const updates=[];
    graph.nodes.forEach((n,i)=>{
      if(fixed.has(n.id)||!state.preview[i])return;
      const old=graphPoint(n,i,graph.nodes.length),at=state.preview[i],x=bounded(at.x),y=bounded(at.y);
      if(Math.hypot(at.x-old.x,at.y-old.y)>.005&&(x!==old.x||y!==old.y))updates.push([n,x,y]);
    });
    if(updates.length&&state.independent)remember(null,state.previous);
    updates.forEach(([n,x,y])=>Object.assign(n,{x,y}));
    if(notify&&updates.length)commit();else{updateHistory();if(notify)paint();}
  }
  function startForce(independent=true,live=false,previous=null){
    if(graph.shapesOnly)return;
    if(!forceMode||graph.nodes.length<2||graph.nodes.every(n=>fixed.has(n.id)))return;
    // Large, explicitly positioned artboards use the bounded live solver,
    // not the more expensive search for a preset geometric arrangement.
    const {w,h}=graphFrame(),sim=createForceLayout(graph,w,h,{geometric:!live&&graph.nodes.length<=MAX_GRAPH_NODES});
    motion={sim,preview:sim.read(),independent,live,previous,steps:0,last:0,tail:0};
    root.dataset.forceRunning='true';updateHistory();
    forceFrame=requestAnimationFrame(tickForce);
  }
  function tickForce(now){
    if(!motion||disposed)return;
    const run=motion;
    if(now-run.last>=26){
      run.last=now;
      if(run.steps<54||run.live){
        const pinned=new Map(),held=run.live?drag?.group:undefined;
        graph.nodes.forEach((n,i)=>{
          if(fixed.has(n.id)||held?.some(([v])=>v===n))pinned.set(n.id,graphPoint(n,i,graph.nodes.length));
        });
        const heat=run.live ? .72 : Math.max(.22,1-run.steps/65);
        run.sim.step(pinned,heat);run.sim.step(pinned,heat);run.steps+=2;
        run.preview=run.sim.read();
      }else{
        if(!run.tail){
          run.origin=run.preview;
          const aim=run.sim.settledTarget();
          if(aim.some((p,i)=>Math.hypot(p.x-run.origin[i].x,p.y-run.origin[i].y)>.01))run.target=aim;
        }
        if(!run.target||run.tail===7){finishForce();return;}
        const t=++run.tail/7,p=t*t*(3-2*t);
        run.preview=run.origin.map(({x,y},i)=>({x:x+(run.target[i].x-x)*p,y:y+(run.target[i].y-y)*p}));
      }
      paint();
    }
    forceFrame=requestAnimationFrame(tickForce);
  }
  function toggleFixed(ids){
    const next=!ids.every(id=>fixed.has(id));
    finishForce();
    ids.forEach(id=>next?fixed.add(id):fixed.delete(id));
    paint();
    if(!next)startForce();
    say(next?(fixed.size===graph.nodes.length?'Бүх орой тогтсон. Төвлөрүүлэх бол «Бүх оройг суллах»-ыг дарна уу.':
      'Оройн байрлалыг тогтоолоо. Дахин дарахад суллана.'):'Оройн байрлалыг суллалаа.');
  }
  function shapePoint(p){
    const q=toGraph(p.x,p.y);
    return {x:bounded(snapTo(q.x*100)),y:bounded(snapTo(q.y*100))};
  }
  function addShape(shape){
    if((graph.shapes?.length??0)>=MAX_SHAPES){say('Нэг самбарт '+MAX_SHAPES+' хүртэл дүрс нэмнэ.');return;}
    record();graph.shapes??=[];graph.shapes.push(shape);
    choose('select');selectShape(graph.shapes.length-1);commit();
    say('Дүрс нэмэгдлээ. Хэмжээ, өнгө, бичгийг Тохиргооноос өөрчилж болно.');
  }
  function selectShape(i){clear();selectedShape=i;if(multi)setMulti(false);inspect();paint();}
  function defaultShape(type,start){
    const end={x:start.x+20<=100?start.x+20:start.x-20,y:start.y+14<=100?start.y+14:start.y-14};
    if(type==='line'||type==='brace')end.y=start.y;
    return newShape(type,start,end);
  }
  function removeShape(){
    if(selectedShape===null)return;
    record();graph.shapes.splice(selectedShape,1);selectedShape=null;inspect();commit();say('Дүрс устгалаа.');
  }
  function moveLayer(direction){
    const i=selectedShape,next=i+direction;
    if(i===null||next<0||next>=graph.shapes.length)return;
    record();[graph.shapes[i],graph.shapes[next]]=[graph.shapes[next],graph.shapes[i]];selectedShape=next;
    inspect();commit();
  }
  function setShapesOnly(value){
    if(graph.shapesOnly===value)return;
    record();
    if(value){
      if(forceMode)setForceMode(false);
      graph.shapesOnly=true;
      selectedNodes.clear();selectedEdges.clear();
      if(mode==='node'||mode==='edge')choose('select');
    }else delete graph.shapesOnly;
    renderList();inspect();commit();
    say(value?'Зөвхөн дүрс харагдана. Орой, ирмэг хадгалагдсан хэвээр.':'Орой, ирмэг дахин харагдана.');
  }
  function addAtView(x,y){
    if(x<-.008||y<-.008||x>1.008||y>1.008){say('Хүрээ дотор дарж орой нэмнэ үү (X, Y: 0–100).');return;}
    newNode(snapTo(bounded(x*100)),snapTo(bounded(y*100)));
  }
  function newNode(x,y) {
    if(graph.nodes.length>=maxGraphNodes(graph)){say(graph.artboard?'Самбарт 64 хүртэл орой нэмж болно.':'Нэг графд 32 хүртэл орой нэмж болно.');return;}
    const id=nextGraphNodeId(graph.nodes);
    if(id===null){say('Дараагийн оройн дугаар 50 тэмдэгтээс хэтэрсэн тул нэмэх боломжгүй.');return;}
    record();graph.nodes.push({id,label:id,x:bounded(x),y:bounded(y)});
    select({type:'node',id});renderList();commit();startForce(false);say('Орой '+id+' нэмэгдлээ.');
  }
  function connect(id) {
    if(first===null){finishForce();first=id;say('Эхний орой: '+id+'. Одоо төгсгөлийн оройг сонгоно уу.');paint();return;}
    if(graph.edges.length>=100){first=null;paint();say('Нэг графд 100 хүртэл ирмэг нэмж болно.');return;}
    record();const from=first;first=null;graph.edges.push([from,id]);
    select({type:'edge',i:graph.edges.length-1});renderList();commit();startForce(false);say(from+' → '+id+' ирмэг нэмэгдлээ.');
  }
  function removeSelected(){
    if(!total())return;
    if(selectedNodes.size===graph.nodes.length){say('Графд дор хаяж нэг орой үлдээнэ.');return;}
    finishForce();
    const compacted=selectedNodes.size>0;
    const next=removeGraphItems(graph,selectedNodes,selectedEdges);
    if(next===graph)return;
    record();
    if(compacted){
      const ids=graph.nodes.filter(n=>!selectedNodes.has(n.id))
        .flatMap((n,i)=>fixed.has(n.id)?[next.nodes[i].id]:[]);
      fixed.clear();ids.forEach(id=>fixed.add(id));
    }
    graph=next;first=null;clear();renderList();inspect();commit();startForce(false);
    say(compacted?'Устгалаа. Үлдсэн оройг 1–'+graph.nodes.length+' хүртэл дугаарлалаа.':'Ирмэг устгалаа. Буцаах товчоор сэргээж болно.');
  }
  function select(s,additive=false){
    if(!s||!additive)clear();
    if(s)toggle(s);
    inspect();paint();
  }
  function renderList(){
    list.replaceChildren(tag('legend','','Элемент сонгох'));
    if(!multi)return;
    const choice=(s,name)=>{
      const label=tag('label','gs-check'),box=tag('input');
      box.type='checkbox';box.dataset.selectionKey=pickValue(s);box.checked=includes(s);
      box.onchange=()=>select(s,true);label.append(box,tag('span','',name));list.append(label);
    };
    if(!graph.shapesOnly)for(const n of graph.nodes)choice({type:'node',id:n.id},'Орой · '+short(n.label,40));
    if(!graph.shapesOnly)graph.edges.forEach((_,i)=>choice({type:'edge',i},'Ирмэг '+(i+1)+' · '+edgeTitle(graph,i)));
  }
  function moveGroup(items,dx,dy){
    if(!items.length)return;
    for(const axis of ['x','y']){
      const values=items.map(([,p])=>p[axis]);
      const shift=Math.max(-Math.min(...values), Math.min(100-Math.max(...values),axis==='x'?dx:dy));
      items.forEach(([n,p])=>n[axis]=bounded(p[axis]+shift));
    }
  }
  function groupPoints(){return graph.nodes.flatMap((n,i)=>selectedNodes.has(n.id)?[[n,graphPoint(n,i,graph.nodes.length)]]:[]);}
  function edgeStyle(i){graph.edgeStyles??=[];while(graph.edgeStyles.length<=i)graph.edgeStyles.push({});return graph.edgeStyles[i];}
  let readCoordinates=()=>{};
  function coordinateFields(nodes){
    const box=tag('div','gs-coordinates'),hint=tag('small','gs-muted','Координат: X, Y тус бүр 0–100.');ins.append(box,hint);
    const controls={};
    for(const axis of ['x','y']){
      const title=axis.toUpperCase(),label=tag('label','gs-field',title);
      const value=tag(nodes.length===1?'input':'output');label.append(value);box.append(label);controls[axis]=value;
      if(nodes.length!==1){value.setAttribute('aria-label',title+' хүрээ');continue;}
      value.type='number';value.min=0;value.max=100;value.step=.01;value.inputMode='decimal';
      value.onchange=()=>{
        const n=nodes[0],p=forcePoint(n,graph.nodes.indexOf(n)),v=value.valueAsNumber;
        if(!Number.isFinite(v)||v<0||v>100){value.value=bounded(p[axis]);say('Координатыг 0–100 хооронд оруулна уу.');return;}
        if(bounded(v)===bounded(p[axis])){value.value=bounded(v);return;}
        record();n[axis]=bounded(v);value.value=n[axis];
        if(forceMode)fixed.add(n.id);commit();startForce(false);
      };
    }
    readCoordinates=()=>{
      const positions=nodes.map(n=>forcePoint(n,graph.nodes.indexOf(n)));
      for(const axis of ['x','y']){
        const control=controls[axis],vals=positions.map(p=>bounded(p[axis]));
        if(nodes.length===1){if(document.activeElement!==control)control.value=vals[0];}
        else {const lo=Math.min(...vals),hi=Math.max(...vals);control.value=lo===hi?String(lo):lo+' – '+hi;}
      }
    };
  }
  const expandedInspector=new Set();
  function inspect(){
    updateInspector();
    for(const el of ins.querySelectorAll('details[data-properties]')){
      if(el.open)expandedInspector.add(el.dataset.properties);else expandedInspector.delete(el.dataset.properties);
    }
    const selected=total()>0||selectedShape!==null;
    inspectorTitle.textContent=selected?'Сонголтын тохиргоо':'Самбарын тохиргоо';
    boardOptions.hidden=!selected;
    readCoordinates=()=>{};
    picker.replaceChildren(new Option('Ерөнхий тохиргоо',''));
    if(!graph.shapesOnly)graph.nodes.forEach((n,i)=>picker.add(new Option('Орой · '+short(n.label,32),'n'+i)));
    if(!graph.shapesOnly)graph.edges.forEach((_,i)=>picker.add(new Option('Ирмэг · '+edgeTitle(graph,i),'e'+i)));
    graph.shapes?.forEach((shape,i)=>picker.add(new Option(shapeTitle(shape,i),'s'+i)));
    const nodes=graph.nodes.filter(n=>selectedNodes.has(n.id)),edges=[...selectedEdges].sort((a,b)=>a-b);
    picker.value=selectedShape!==null?'s'+selectedShape:total()===1?(nodes.length?pickValue({type:'node',id:nodes[0].id}):'e'+edges[0]):'';
    selection.textContent=selectedShape!==null?shapeTitle(graph.shapes[selectedShape],selectedShape)+' сонгосон':total()?nodes.length+' орой, '+edges.length+' ирмэг сонгосон':'Сонгосон элемент алга';
    if(total()>1)picker.options[0].textContent='Олон элемент сонгосон';
    for(const el of list.querySelectorAll('input[data-selection-key]')){
      const key=el.dataset.selectionKey,i=+key.slice(1);
      el.checked=key[0]==='n'?selectedNodes.has(graph.nodes[i]?.id):selectedEdges.has(i);
    }
    ins.replaceChildren();
    const field=(title,value,set,{type='text',max=100,parent=ins}={})=>{
      const lab=tag('label','gs-field',title),input=tag('input');input.type=type;input.value=value??'';input.maxLength=max;
      input.oninput=()=>{record(input);set(input.value);commit();};lab.append(input);parent.append(lab);return input;
    };
    const color=(title,value,defaultColor,set,parent=ins)=>{
      const row=tag('div','gs-color'),lab=tag('label','gs-field',title),swatch=tag('input');
      swatch.type='color';swatch.value=value||defaultColor;const hex=tag('input');hex.type='text';hex.maxLength=7;hex.value=swatch.value;hex.setAttribute('aria-label',title+' HEX');
      const apply=v=>{record(hex);set(v);swatch.value=v||defaultColor;hex.value=swatch.value;hex.setCustomValidity('');commit();};
      swatch.oninput=()=>apply(swatch.value);hex.onchange=()=>{if(/^#[a-f\d]{6}$/i.test(hex.value))apply(hex.value);else {hex.value=swatch.value;say('Өнгөө #RRGGBB хэлбэрээр оруулна уу.');}};
      const reset=button('↺',()=>apply(undefined));reset.setAttribute('aria-label',title+' анхны өнгө');lab.append(swatch);row.append(lab,hex,reset);parent.append(row);
    };
    const more=(key,label='Нарийвчилсан тохиргоо')=>{
      const box=tag('details','gs-properties'),body=tag('div','gs-properties-body');
      box.dataset.properties=key;box.open=expandedInspector.has(key);
      box.append(tag('summary','',label),body);ins.append(box);return body;
    };
    if(selectedShape!==null){
      const i=selectedShape,read=()=>graph.shapes[i];
      readCoordinates=shapeInspector(ins,read(),i,graph.shapes.length,{
        tag,button,color,read,say,reorder:moveLayer,remove:removeShape,more:()=>more('shape'),
        change(key,value,input){
          const current=read();if(current[key]===value)return;
          record(input);setKey(current,key,value);
          if(key==='text'){picker.selectedOptions[0].textContent=shapeTitle(current,i);selection.textContent=shapeTitle(current,i)+' сонгосон';}
          commit();
        }
      });
      return;
    }
    const title=s=>ins.append(tag('h3','',s));
    if(!total()){
    const shapesLabel=tag('label','gs-switch'),only=tag('input');only.type='checkbox';only.checked=!!graph.shapesOnly;
    only.onchange=()=>{setShapesOnly(only.checked);ins.querySelector('[data-shapes-only]')?.focus();};only.dataset.shapesOnly='';
    shapesLabel.append(only,tag('span','','Зөвхөн дүрс харуулах'));ins.append(shapesLabel);
      artboardControls(ins,graph.artboard?{...graph.artboard}:null,(value,control,rebuild)=>{
        if(!value&&graph.nodes.length>MAX_GRAPH_NODES){
          control.checked=true;
          say('32-оос олон оройтой графт тогтмол харьцаатай самбар шаардлагатай.');return;
        }
        record(control);
        setKey(graph,'artboard',value?{...value}:undefined);if(rebuild)inspect();commit();
        if(rebuild)ins.querySelector('.gs-artboard-fields input[type=checkbox]')?.focus();
      });
    }
    if(!total()){ins.prepend(tag('p','gs-muted','Самбар дээрх элемент эсвэл жагсаалтаас сонгож засна.'));return;}
    if(nodes.length){
      const n=nodes[0];title(nodes.length===1?'Орой · '+n.id:nodes.length+' оройн тохиргоо');coordinateFields(nodes);
      const frameMode=!!graph.artboard&&nodes.every(n=>n.form==='frame');
      if(nodes.length===1){
        field('Оройн текст',n.label,v=>{n.label=v;if(total()===1)picker.selectedOptions[0].textContent='Орой · '+short(v,32);renderList();},{max:500});
      }
      if(forceMode){
        const ids=nodes.map(n=>n.id),pressed=ids.every(id=>fixed.has(id));
        const pin=button('Байрлал тогтоох',()=>toggleFixed(ids));pin.dataset.forcePin='';pin.setAttribute('aria-pressed',String(pressed));
        ins.append(pin);
      }
      color(frameMode?'Хүрээний өнгө':'Оройн өнгө',shared(nodes,'color'),frameMode?'#151515':'#e9f0f6',v=>nodes.forEach(item=>setKey(item,'color',v)));
      const extra=more('node');
      if(graph.artboard)artboardNodeControls(extra,{form:shared(nodes,'form'),size:shared(nodes,'size'),height:shared(nodes,'height')},
        (key,value,control)=>{
          record(control);
          nodes.forEach(n=>{setKey(n,key,value);if(key==='form'&&value!=='frame')delete n.height;});
          if(key==='form')inspect();
          commit();
          if(key==='form')ins.querySelector('[data-artboard-form]')?.focus();
        });
      if(nodes.length===1)field('Гаднах тэмдэглэгээ',n.annotation,v=>setKey(n,'annotation',v||undefined),{parent:extra});
      if(!frameMode){
        color('Текстийн өнгө',shared(nodes,'textColor'),'#152132',v=>nodes.forEach(item=>setKey(item,'textColor',v)),extra);
        color('Тэмдэглэгээний өнгө',shared(nodes,'annotationColor'),'#9fcad8',v=>nodes.forEach(item=>setKey(item,'annotationColor',v)),extra);
      }
    }
    if(edges.length){
      const styles=edges.map(i=>graph.edgeStyles?.[i]||{});
      title(edges.length===1?edgeTitle(graph,edges[0]):edges.length+' ирмэгийн тохиргоо');
      const dirLabel=tag('label','gs-field','Ирмэгийн чиглэл'),dir=tag('select');
      const mixed=new Option('Өөр өөр чиглэлтэй','mixed');mixed.disabled=true;
      dir.add(mixed);dir.add(new Option('Графын үндсэн тохиргоо',''));for(const [k,{label}] of Object.entries(edgeModes))dir.add(new Option(label,k));
      dir.value=styles.every(it=>it.direction===styles[0].direction)?styles[0].direction??'':'mixed';
      dir.onchange=()=>{record();edges.forEach(i=>setKey(edgeStyle(i),'direction',dir.value||undefined));renderList();inspect();commit();ins.querySelector('[data-edge-dir]')?.focus();};
      dir.setAttribute('aria-label','Ирмэгийн чиглэл');dir.dataset.edgeDir='';dirLabel.append(dir);ins.append(dirLabel);
      if(edges.length===1)field('Жин / ирмэгийн текст',styles[0].label,v=>setKey(edgeStyle(edges[0]),'label',v||undefined));
      color('Ирмэгийн өнгө',shared(styles,'color'),'#91a8be',v=>edges.forEach(i=>setKey(edgeStyle(i),'color',v)));
      if(graph.artboard)artboardEdgeControls(more('edge'),shared(styles,'width'),shared(styles,'arrowhead'),(key,value,control)=>{
        record(control);edges.forEach(i=>setKey(edgeStyle(i),key,value));commit();
      });
    }
    const remove=button(total()>1?'Сонгосныг устгах':nodes.length?'Орой устгах':'Ирмэг устгах',removeSelected,'gs-danger');
    remove.disabled=nodes.length===graph.nodes.length;ins.append(remove);
  }
  function shared(objs,key){return objs.every(x=>x[key]===objs[0][key])?objs[0][key]:undefined;}
  function setKey(obj,key,value){if(value===undefined)delete obj[key];else obj[key]=value;}
  picker.onchange=()=>{const v=picker.value;if(v[0]==='s'){selectShape(+v.slice(1));return;}select(v?(v[0]==='n'?{type:'node',id:graph.nodes[+v.slice(1)].id}:{type:'edge',i:+v.slice(1)}):null,multi);};
  let frameWidth=0,frameHeight=0,frameAspect=null;
  function paint(){
    if(disposed)return;
    const {w,h}=extents(),f=graphFrame({w,h});
    const art=graph.artboard,aspect=art?art.width/art.height:null,k=f.scale??1;
    stage.dataset.artboardFont=art?.font??'sans';stage.toggleAttribute('data-artboard',!!art);
    if(w!==frameWidth||h!==frameHeight||aspect!==frameAspect){
      frameWidth=w;frameHeight=h;frameAspect=aspect;
      for(const [name,value] of Object.entries({x:f.x,y:f.y,width:f.w,height:f.h}))outline.setAttribute(name,value);
      axes.forEach((text,i)=>{text.setAttribute('x',f.x+(i%2)*f.w);text.setAttribute('y',i<2?f.y-23:f.y+f.h+31);});
    }
    const designFrame=art?{...f,scaleStrokeWithTransform:true}:f;
    const sourceShapes=graph.shapes||[],previewShapes=art?sourceShapes.map(artboardShapePresentation):sourceShapes;
    const {layer,handles}=studioShapeLayers(previewShapes,designFrame,selectedShape,shapePreview,camera.z,art?'var(--graph-art-ink)':'var(--gs-shape-stroke)');
    const design=art?graph.nodes.map((n,i)=>artboardNodePoint(graph,i,forcePoint(n,i))):[];
    const pts=graph.shapesOnly?[]:graph.nodes.map((n,i)=>{const p=forcePoint(n,i),label=art?n.label:short(n.label,14);
      if(art){const d=design[i];return {...d,x:f.x+k*d.x,y:f.y+k*d.y,rx:d.rx*k,ry:d.ry*k,label};}
      return {x:f.x+p.x*f.w/100,y:f.y+p.y*f.h/100,rx:Math.max(18,Math.min(80,7.2*[...label].length/2+10)),label};});
    const frameLayer=document.createDocumentFragment(),content=document.createDocumentFragment(),labels=document.createDocumentFragment(),nodeLayer=document.createDocumentFragment(),
      paper=art?svg('rect',{class:'gs-artboard-paper',x:f.x,y:f.y,width:f.w,height:f.h}):document.createDocumentFragment();
    const fontSize=art?(art.fontSize??16)*k:13,
      font=art?.font==='serif'?'"Times New Roman",Georgia,serif':'system-ui,sans-serif',
      artTransform=`translate(${f.x} ${f.y}) scale(${k})`;
    const stylize=(node,size=fontSize)=>{if(art)node.style.font='400 '+size+'px '+font;return node;};
    const tip=(parent,label)=>parent.append(svg('title',{},label));
    function textLabel(layer,text,x,y,color,attrs={}){
      const t=svg('text',{x:Math.max(7,Math.min(w-7,x)),y:Math.max(8,Math.min(h-8,y)),class:'gs-label',fill:color,'text-anchor':'middle','dominant-baseline':'central',...attrs},art?text:short(text,35));stylize(t,Math.max(8,fontSize*.65));tip(t,text);layer.append(t);return t;
    }
    if(!graph.shapesOnly)(art?artboardRoutes(graph,design):edgeRoutes(graph,pts)).forEach((route,i)=>{
      const s=graph.edgeStyles?.[i]||{},active=selectedEdges.has(i);
      const g=svg('g',{'data-edge':i,class:'gs-edge'+(active?' gs-active':'')});tip(g,edgeTitle(graph,i)+(s.label?' : '+s.label:''));
      if(art)g.setAttribute('transform',artTransform);
      const shade=art?artboardColor(s.color,'var(--graph-art-ink)'):s.color||'var(--gs-edge-stroke)',width=s.width??1.6;
      const hit=svg('path',{d:route.d,class:'gs-edge-hit'}),body=svg('path',{d:route.d,class:'gs-edge-line',stroke:shade});
      if(art){hit.setAttribute('vector-effect','non-scaling-stroke');body.style.strokeWidth=active?width+2:width;}
      g.append(hit,body);
      const arrow=(tip,angle,side)=>{
        const {x,y}=tip,open=s.arrowhead==='open';
        if(art)g.append(svg('path',{'data-arrow-end':side,d:artboardArrowPath(tip,angle,width,s.arrowhead),
          fill:open?'none':shade,stroke:open?shade:'none','stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}));
        else g.append(svg('path',{'data-arrow-end':side,d:'M 0 0 L -9 -4 L -9 4 Z',transform:`translate(${x} ${y}) rotate(${angle*180/Math.PI})`,fill:shade}));
      };
      const {start,end}=edgeMode(graph,i);
      if(start)arrow(route.startTip,route.startAngle,'start');if(end)arrow(route.tip,route.angle,'end');content.append(g);
      if(s.label)textLabel(labels,s.label,(art?f.x+k*route.x:route.x)+(s.labelDx||0)*k,
        (art?f.y+k*route.y:route.y)+(s.labelDy??-9)*k,art?shade:s.color||'var(--gs-edge-text)',{'data-edge-label':i});
    });
    if(!graph.shapesOnly)graph.nodes.forEach((n,i)=>{
      const p=pts[i],active=selectedNodes.has(n.id)||first===n.id;
      const g=svg('g',{'data-node':n.id,class:'gs-node'+(active?' gs-active':''),transform:`translate(${p.x} ${p.y})`});tip(g,n.label);
      if(art&&p.form==='frame'){
        g.dataset.nodeForm='frame';
        const bounds={x:-p.rx,y:-p.ry,width:2*p.rx,height:2*p.ry,fill:'none'};
        g.append(svg('rect',{...bounds,class:'gs-artboard-frame-hit','stroke':'transparent','stroke-width':14,
          'vector-effect':'non-scaling-stroke','pointer-events':'stroke'}));
        const body=svg('rect',{...bounds,class:'gs-artboard-node gs-artboard-frame',stroke:artboardColor(n.color,'var(--graph-art-ink)')});
        body.style.setProperty('--gs-artboard-node-line',Math.max(.4,1.15*k));
        body.style.setProperty('--gs-frame-color',artboardColor(n.color,'var(--graph-art-ink)'));
        g.append(body);frameLayer.append(g);return;
      }
      const fill=art?artboardColor(n.color,'var(--graph-art-paper)'):n.color||'#e9f0f6';
      if(art){
        const body=p.form==='square'?svg('rect',{x:-p.rx,y:-p.ry,width:2*p.rx,height:2*p.ry,fill}):svg('circle',{r:p.rx,fill});
        body.classList.add('gs-artboard-node');body.style.setProperty('--gs-artboard-node-line',Math.max(.4,1.05*k));
        g.append(body);
      }else g.append(svg('rect',{x:-p.rx,y:-18,width:p.rx*2,height:36,rx:18,fill}));
      g.append(stylize(svg('text',{'text-anchor':'middle','dominant-baseline':'central',
        fill:art?artboardTextColor(n.color,n.textColor):n.textColor||'#152132'},p.label)));
      if(fixed.has(n.id)){
        g.setAttribute('data-force-fixed','true');
        const mark=svg('g',{transform:`translate(${p.rx-2} -16)`,'pointer-events':'none','aria-hidden':'true'});
        mark.append(svg('circle',{r:8,fill:'#143226',stroke:'#abf1c8'}),
          svg('path',{d:'M -3 0 H 3 V 4 H -3 Z M -2 0 V -2 A 2 2 0 0 1 2 -2 V 0',stroke:'#d4fce4',fill:'none','stroke-width':1.2}));
        g.append(mark);
      }
      nodeLayer.append(g);if(n.annotation)textLabel(labels,n.annotation,p.x+(n.annotationDx||0)*k,p.y+(n.annotationDy??-35)*k,n.annotationColor||(art?'var(--graph-art-ink)':'var(--gs-edge-text)'),{'data-note':n.id});
    });
    figure.replaceChildren(paper,layer,frameLayer,content,nodeLayer,labels,handles);renderCamera();readCoordinates();
    releaseAll.hidden=!forceMode||!fixed.size;
    ins.querySelector('[data-force-pin]')?.setAttribute('aria-pressed',String([...selectedNodes].every(id=>fixed.has(id))));
    buttons.node.disabled=buttons.edge.disabled=force.disabled=layout.disabled=multiButton.disabled=!!graph.shapesOnly;
    const shapeCount=(graph.shapes?.length??0)+' дүрс';
    count.textContent=graph.shapesOnly?shapeCount:graph.nodes.length+' орой · '+graph.edges.length+' ирмэг'+(graph.shapes?.length?' · '+shapeCount:'');
  }
  const xy=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height};};
  const found=(e,attr)=>e.target.closest('['+attr+']')?.getAttribute(attr)??null;
  // Space is a momentary hand, not a new editing tool. In particular it must
  // not clear a partial edge or selection, or steal a space from a text field.
  let spaceHeld=false,pointerButton=null;
  root.addEventListener('pointerdown',e=>{
    if(!spaceHeld||!stage.contains(e.target))pointerButton=e.target.closest('button');
  },true);
  const isSpace=e=>e.code==='Space'||e.key===' ';
  function spaceDown(e){
    if(e.key==='Tab')pointerButton=null;
    if(!isSpace(e)||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.defaultPrevented)return;
    const target=e.target;
    if(target instanceof Element&&(target.isContentEditable||target.closest('input,textarea,select,[role=textbox],a[href]')))return;
    if(target!==stage&&!stage.matches(':hover'))return;
    if(target instanceof Element&&target.closest('button')&&target.closest('button')!==pointerButton)return;
    e.preventDefault();spaceHeld=true;stage.dataset.spacePan='true';
  }
  function releaseSpace(){
    spaceHeld=false;stage.dataset.spacePan='false';
    if(drag?.temporary){
      const ptr=drag.ptr;drag=null;delete stage.dataset.panning;
      if(stage.hasPointerCapture(ptr))stage.releasePointerCapture(ptr);
    }
  }
  function spaceUp(e){if(spaceHeld&&isSpace(e)){e.preventDefault();releaseSpace();}}
  function onVisibility(){if(document.hidden){releaseSpace();finishForce();}}
  document.addEventListener('keydown',spaceDown);document.addEventListener('keyup',spaceUp);
  window.addEventListener('blur',releaseSpace);document.addEventListener('visibilitychange',onVisibility);
  stage.addEventListener('blur',releaseSpace);
  // The board handles touch with Pointer Events. Cancel native gestures here
  // only, so Chromium doesn't consume the next toolbar tap to stop a fling.
  stage.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  stage.onpointerdown=e=>{
    if((e.button!==0&&e.button!==1)||!e.isPrimary||drag)return;const p=xy(e),id=found(e,'data-node'),note=found(e,'data-note'),line=found(e,'data-edge'),edgeLabel=found(e,'data-edge-label');
    if(!spaceHeld)stage.focus({preventScroll:true});
    if(spaceHeld||mode==='pan'||e.button===1){
      drag={kind:'pan',temporary:spaceHeld&&e.button===0,ptr:e.pointerId,p,start:{...camera}};stage.dataset.panning='true';stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(isShapeTool(mode)){
      if((graph.shapes?.length??0)>=MAX_SHAPES){say('Нэг самбарт '+MAX_SHAPES+' хүртэл дүрс нэмнэ.');return;}
      const q=toGraph(p.x,p.y);
      if(q.x<0||q.x>1||q.y<0||q.y>1){say('Хүрээ дотор зурна уу (X, Y: 0–100).');return;}
      const start=shapePoint(p);
      if(mode==='text'){addShape(newShape('text',start,start));return;}
      drag={kind:'shapeDraw',tool:mode,p,start,ptr:e.pointerId};
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(mode==='edge'){if(id!==null)connect(id);else say('Ирмэгийн үзүүр болох орой дээр дарна уу.');return;}
    if(mode==='node'){
      if(id!==null||note!==null||line!==null||edgeLabel!==null){say('Шинэ орой нэмэхдээ самбарын сул хэсэгт дарна уу.');return;}
      const q=toGraph(p.x,p.y);addAtView(q.x,q.y);return;
    }
    const pick=id??note,edge=line??edgeLabel,s=pick!==null?{type:'node',id:pick}:edge!==null?{type:'edge',i:Number(edge)}:null;
    const shapeIndex=found(e,'data-shape');
    if(shapeIndex!==null&&(!s||found(e,'data-shape-handle')!==null)){
      const i=Number(shapeIndex),handle=found(e,'data-shape-handle');
      finishForce();selectShape(i);
      drag={kind:handle?'shapeResize':'shapeMove',i,handle,p,start:shapePoint(p),original:clone(graph.shapes[i]),ptr:e.pointerId};
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(!s){if(!multi)select(null);return;}
    if(e.shiftKey||e.ctrlKey||e.metaKey){select(s,true);say(selection.textContent);return;}
    if(pick!==null||edgeLabel!==null)finishForce();
    const existing=includes(s);
    if(!existing)select(s,multi);
    if(pick===null&&edgeLabel===null){if(existing&&(multi||total()>1))select(s,multi);return;}
    const n=pick===null?null:graph.nodes.find(n=>n.id===pick),style=graph.edgeStyles?.[Number(edgeLabel)]||{};
    const start=note!==null?{x:n.annotationDx||0,y:n.annotationDy??-35}:n?null:{x:style.labelDx||0,y:style.labelDy??-9};
    drag={kind:note!==null?'note':n?'node':'edgeLabel',id:pick,i:Number(edgeLabel),start,p,ptr:e.pointerId,
      selected:s,existing,group:n&&note===null?groupPoints():[],moved:false,...graphFrame(p)};
    stage.setPointerCapture(e.pointerId);e.preventDefault();
  };
  stage.onpointermove=e=>{
    const d=drag;if(!d||e.pointerId!==d.ptr)return;const p=xy(e),sx=p.x-d.p.x,sy=p.y-d.p.y;
    if(d.kind==='pan'){
      camera={...d.start,x:d.start.x-sx/(d.p.w*d.start.z),y:d.start.y-sy/(d.p.h*d.start.z)};renderCamera();return;
    }
    if(d.kind==='shapeDraw'||d.kind==='shapeMove'||d.kind==='shapeResize'){
      if(!d.moved&&Math.hypot(sx,sy)<3)return;
      if(!d.moved&&d.kind!=='shapeDraw')record();d.moved=true;
      const now=shapePoint(p);
      if(d.kind==='shapeDraw')shapePreview=newShape(d.tool,d.start,now);
      else if(d.kind==='shapeMove')graph.shapes[d.i]=translateShape(d.original,now.x-d.start.x,now.y-d.start.y);
      else graph.shapes[d.i]=resizeShape(d.original,d.handle,now.x,now.y);
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
      return;
    }
    const dx=sx/camera.z,dy=sy/camera.z;
    const began=!d.moved;
    if(began){if(Math.hypot(sx,sy)<3)return;record();d.moved=true;}
    const n=d.id===null?null:graph.nodes.find(n=>n.id===d.id);
    if(d.kind==='node'){
      const [,anchor]=d.group.find(([node])=>node===n);
      moveGroup(d.group,snapTo(anchor.x+dx/d.w*100)-anchor.x,snapTo(anchor.y+dy/d.h*100)-anchor.y);
      if(began)startForce(false,true);
      if(motion?.live)for(const [node] of d.group){
        const i=graph.nodes.indexOf(node);motion.preview[i]=graphPoint(node,i,graph.nodes.length);
      }
    }
    else{const off=v=>Math.round(Math.max(-100,Math.min(100,v)));const obj=d.kind==='note'?n:edgeStyle(d.i),key=d.kind==='note'?'annotation':'label';obj[key+'Dx']=off(d.start.x+dx/(d.scale??1));obj[key+'Dy']=off(d.start.y+dy/(d.scale??1));}
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
  };
  const done=e=>{if(!drag||e.pointerId!==drag.ptr)return;const d=drag;drag=null;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
    if(d.kind==='pan'){delete stage.dataset.panning;return;}
    if(d.kind==='shapeDraw'){
      const result=shapePreview;shapePreview=null;
      if(e.type==='pointerup')addShape(result||defaultShape(d.tool,d.start));
      else paint();
      return;
    }
    if(d.kind==='shapeResize'||d.kind==='shapeMove'){if(d.moved)commit();return;}
    if(d.moved){
      if(forceMode&&d.kind==='node'){
        d.group.forEach(([node])=>fixed.add(node.id));finishForce(false);
        inspect();commit();startForce(false);
      }else commit();
    }else if(e.type==='pointerup'){
      if(d.existing&&(multi||total()>1))select(d.selected,multi);
      if(forceMode&&d.kind==='node'&&!multi)toggleFixed([d.id]);
    }
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=done;
  stage.addEventListener('wheel',e=>{
    if(!e.deltaY)return;
    e.preventDefault();if(drag)return; // A concurrent zoom would distort an active drag.
    const units=e.deltaMode===1?16:e.deltaMode===2?extents().h:1;
    zoom(Math.exp(-.0022*Math.max(-160,Math.min(160,e.deltaY*units))),xy(e));
  },{passive:false});
  stage.onkeydown=e=>{
    if(drag||e.ctrlKey||e.metaKey||e.altKey)return;
    if(['+','=','-','0','1'].includes(e.key)){e.preventDefault();if(e.key==='0')fit();else if(e.key==='1')resetView();else zoom(e.key==='-'?1/1.25:1.25);return;}
    if(e.key==='Escape'){if(mode!=='select'||multi||total()||selectedShape!==null){e.preventDefault();e.stopPropagation();choose('select');if(multi)setMulti(false);select(null);}return;}
    if(mode==='pan'){
      const pan={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(pan){e.preventDefault();const k=(e.shiftKey ? .25 : .07)/camera.z;camera.x+=pan[0]*k;camera.y+=pan[1]*k;renderCamera();}return;
    }
    if(mode==='node'&&e.key==='Enter'){e.preventDefault();const {w,h}=extents(),q=toGraph(w/2,h/2);addAtView(q.x,q.y);return;}
    if(isShapeTool(mode)&&e.key==='Enter'){e.preventDefault();const {w,h}=extents();addShape(defaultShape(mode,shapePoint({x:w/2,y:h/2})));return;}
    if(selectedShape!==null&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();removeShape();return;}
    if(mode==='edge'&&e.key==='Enter'&&selectedNodes.size===1){e.preventDefault();connect(selectedNodes.values().next().value);return;}
    if((e.key==='Delete'||e.key==='Backspace')&&total()){e.preventDefault();removeSelected();return;}
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta&&selectedShape!==null){
      e.preventDefault();record(stage);const k=e.shiftKey?5:1;
      graph.shapes[selectedShape]=translateShape(graph.shapes[selectedShape],k*delta[0],k*delta[1]);commit();return;
    }
    if(delta&&selectedNodes.size){
      e.preventDefault();record(stage);const k=e.shiftKey?5:1;
      moveGroup(groupPoints(),k*delta[0],k*delta[1]);if(forceMode)selectedNodes.forEach(id=>fixed.add(id));
      inspect();commit();startForce(false);}
  };
  function historyKeys(e){
    if(e.defaultPrevented||e.isComposing||e.altKey||drag||!(e.ctrlKey||e.metaKey)||
       (e.code!=='KeyZ'&&e.key.toLowerCase()!=='z'))return;
    const target=e.target;
    if(!(target instanceof Element)||target.isContentEditable||
       target.closest('textarea,[role=textbox],input:not([type=checkbox],[type=radio],[type=button],[type=color])'))return;
    const inside=target.closest('.gs-workspace')===root;
    const dialog=root.closest('.gs-dialog[open]');
    const pageFocus=(target===document.body||target===document.documentElement)&&
      document.body.matches('.gs-page')&&!document.querySelector('dialog[open]');
    if(!inside&&target!==dialog&&!pageFocus)return;
    e.preventDefault();travel(e.shiftKey);
  }
  document.addEventListener('keydown',historyKeys);
  const observer=new ResizeObserver(paint);observer.observe(stage);inspect();choose('select');updateHistory();
  return {value({finishMotion=true}={}){if(finishMotion)finishForce();validate(graph);return clone(graph);},
    finishMotion:finishForce,replace(doc){validate(doc);if(forceMode)setForceMode(false);record();graph=clone(doc);clear();first=null;resetView();renderList();inspect();commit();say('Граф орууллаа.');},
    message:say,destroy(){disposed=true;cancelAnimationFrame(forceFrame);motion=null;setFullscreen(false,false);releaseSpace();
      smallInspector.removeEventListener('change',onInspectorMedia);
      document.removeEventListener('pointerdown',dismissPopovers,true);
      document.removeEventListener('keydown',historyKeys);
      document.removeEventListener('keydown',spaceDown);document.removeEventListener('keyup',spaceUp);
      window.removeEventListener('blur',releaseSpace);document.removeEventListener('visibilitychange',onVisibility);
      observer.disconnect();cancelAnimationFrame(frame);root.remove();}};
}

export function openTutorialGraph(block, apply, opener) {
  validate(block);
  if(!document.querySelector('link[data-graph-studio-css]')){
    const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./graph-studio.css?v=132',import.meta.url).href;css.dataset.graphStudioCss='';document.head.append(css);
  }
  const dialog=tag('dialog','gs-dialog');dialog.setAttribute('aria-label','Graph Visualizer Studio');
  const head=tag('header','gs-heading'),title=tag('div');
  title.append(tag('small','gs-kicker','ERDENE CLUB / TUTORIAL EDITOR'),tag('h2','','Graph Visualizer Studio'));
  head.append(title);dialog.append(head);document.body.append(dialog);dialog.showModal();
  const footer=tag('div','gs-tools');let studio;
  function close(){dialog.close();}
  const cancel=button('Болих',close),save=button('Хэрэглэх',()=>{
    try{const result=studio.value();if(!opener.isConnected||opener.disabled||!apply(result)){studio.message('Засвар түгжигдсэн эсвэл хичээл өөрчлөгдсөн байна. Графыг хичээлд оруулаагүй.');return;}close();}
    catch(err){studio.message(err.message);}
  },'gs-primary');
  footer.append(cancel,save);
  studio=mountGraphStudio(dialog,block,{footer});
  dialog.onclose=()=>{studio.destroy();dialog.remove();if(opener.isConnected)opener.focus();else document.querySelector('[data-open-graph-studio]')?.focus();};
  return dialog;
}
