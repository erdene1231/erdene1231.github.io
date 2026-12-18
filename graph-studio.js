import {localGraphFeature} from './graph-write-protocol.js?v=217';
import {renderTablePresets} from './graph-studio-table-presets.js?v=1';
import {resizeTableBoundary,resizeTableOuterEdge} from './graph-table-structure.js?v=213';
import {propertyIcon} from './graph-studio-property-icons.js?v=1';
import {canvasHistoryDirection,panelKeyStep,physicalKey,primaryPointer,secondaryPointer,studioCommand,studioAria} from './graph-studio-keys.js?v=2';
import {edgeWeightMetrics,vertexNoteMetrics} from './graph-text-metrics.js?v=218';
import {conflictingVertexLabel,hasVertexLabel,nextVertexLabel,graphLayerTopology,setGraphLayerIndex,inheritedVertexStyle,readGraphLayerWeights,numericVertexLabel,inspectGraphLayerEdgeEdits,deletedGraphLayerRows,graphLayerDirection,graphLayerEdgeDefault,setGraphLayerDirection} from './graph-layer-topology.js?v=218';
import {installLayerDock} from './graph-studio-pane-dock.js?v=167';
import {installPaneSplitter} from './graph-studio-pane-splitter.js?v=166';
import {installStudioSizeSliders} from './graph-studio-size-sliders.js?v=169';
import {createTypographyControls,typographySize,setTypographySize,setTypographyText} from './graph-studio-typography.js?v=219';
import {mountToolOptions} from './graph-studio-tool-options.js?v=177';
import {hasNeutralDrawingPlaceholder,MAX_DRAWING_LAYERS,drawableRefs,materializeGraphLayers,isLayerEditable,layerKey,layerFolderIndices,layerFolderName,renameLayerFolder,moveGraphLayerRows,groupGraphLayers,ungroupGraphLayers,mergeTopologyLayers,pruneVacantGraphLayers,graphLayerPlan, shiftedGraphLayers, remapGraphLayers, usesLayerPaint, paintGraphLayers} from './graph-layer-order.js?v=165';
import {installLayerScrollGuard} from './graph-inspector-scroll.js?v=160';
import {makeResizeTarget,resizeFromDelta,resizeHandleNames,resizeOverlay,scaleLimits} from './graph-studio-resize.js?v=164';
import {splitGraphForLibrary} from './graph-format.js?v=168';
import {fitImageBox,prepareRasterImage,rasterSourceInfo,imageBudget,imageErrors,MAX_IMAGE_SRC,MAX_IMAGE_TOTAL,MAX_IMAGES} from './graph-raster-image.js?v=156';
import {artboardDimensions,canvasGeometrySpan,defaultCanvasBoard,defaultCanvasVertex,graphHeightUnits,normalizedHeightMinimum,displayHeight,fromHeightUnits,storedY,fitGraphHeight,MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT} from './graph-height.js?v=164';
import {mountInsertGallery} from './graph-studio-insert.js?v=167';
import {placeInsertScene} from './graph-insert-presets.js?v=165';
import {rectangle,marqueeObjects,startMarquee,moveSelection,removeDecorationSelection,createLayers,selectableLayerMembers} from './graph-studio-selection.js?v=179';
import {composeGraphInsertion,needsTopologyReveal} from './graph-object-insert.js?v=168';
import {openGraphInsertDialog,renderGraphObjectProperties} from './graph-studio-graph-object.js?v=176';
import {MAX_GRAPH_GROUPS,MAX_GROUP_MEMBERS,groupMember,groupIndex,groupRefs,isGraphObject,memberValue,remapGraphGroups,remapDeletedGraphGroups} from './graph-groups.js?v=165';
import {MAX_CONNECTORS,remapConnectors,renderConnectors,arrowPath,isVertexEndpoint,connectorVisible} from './graph-connectors.js?v=164';
import {dataModes,dataHelp,dataTypographyTargets,selectTableCell,tableSelectionRange} from './graph-studio-data.js?v=191';
import {MAX_GRAPH_NODES,maxGraphNodes} from './graph-limits.js?v=130';
import {artboardFrame,artboardNodePoint,artboardRoutes,artboardArrowPath,artboardColor,artboardTextColor,artboardShapePresentation} from './graph-artboard.js?v=176';
import {artboardControls,artboardNodeControls,artboardEdgeControls} from './graph-studio-artboard-controls.js?v=180';
// The public workspace and the tutorial dialog edit the same diagram document.
import {createEdgeCurveTools} from './graph-studio-edge-curves.js?v=176';
import {scaleEdgeCurve,validEdgeCurve} from './graph-edge-curves.js?v=164';
import {edgeRoutes,edgeMode,edgeModes} from './graph-edge-routes.js?v=164';
import {graphPoint, createLayerForceLayout} from './graph-studio-layout.js?v=165';
import {nextGraphNodeId, removeGraphItems} from './graph-studio-numbering.js?v=165';
import {translateUI,siteText} from './site-i18n.js?v=165';
import {objectBox,freePlacement} from './graph-studio-placement.js?v=177';
import {validateExtendedBlock} from './tutorial-blocks.js?v=168';
import {MAX_SHAPES,newShape,translateShape,resizeShape} from './graph-shapes.js?v=165';
import {isShapeTool,shapeTitle,shapeInspector,studioShapeLayers} from './graph-studio-shapes.js?v=191';

import {nearestPathSegment,splitPathSegment,removePathPoint,togglePathHandles,MAX_PATH_POINTS} from './graph-vector-path.js?v=156';
import {createPenDraft,drawPenDraft} from './graph-studio-pen.js?v=176';
import {enhanceGraphMath} from './graph-math-label.js?v=149';
import {nodeGeometry,hasResponsiveNodeGeometry,vertexLabelSize,resizeExplicitVertexLabel} from './graph-node-geometry.js?v=164';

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
  return {type:'diagram',kind:'graph',artboard:defaultCanvasBoard(),nodes:[
    {id:'0',label:'0',x:25,y:38},{id:'1',label:'1',x:50,y:23},
    {id:'2',label:'2',x:75,y:40},{id:'3',label:'3',x:59,y:73},
    {id:'4',label:'4',x:34,y:78}].map(n=>({...n,...defaultCanvasVertex()})),edges:[['0','1'],['1','2'],['0','3'],['4','3']],
    edgeStyles:['2','4','7','3'].map(label=>({label}))};
}
const short = (s,n) => [...s].length>n ? [...s].slice(0,n-1).join('')+'…' : s;
let workspaceCount=0;
const glyphs={
  insert:'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm8 1v8m-4-4h8',
  node:'M16 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0m3-9v6m-3-3h6',
  edge:'M4 19 20 5m-4 0h4v4M4 15v4h4',
  connector:'M3 14h5v5H3zm13-9h5v5h-5zM8 16h4V8h4',
  select:'M5 3l13 10-6 1.5-2.5 6-4.5-17.5z',
  multi:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  pan:'M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  shapes:'M3 3h8v8H3zm11 15a4 4 0 1 1 8 0 4 4 0 0 1-8 0zm-11 3 8-8',
  viewOptions:'M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4',
  inspector:'M3 5h18v14H3zm11 0v14m2-10h2m-2 4h2',
  pickObject:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  layers:'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  fullscreen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  fitCanvas:'M9 3H3v6m12-6h6v6m0 6v6h-6m-6 0H3v-6',
  fitWidth:'M3 5v14M21 5v14M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3',
  grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
  magnet:'M5 3h4v8a3 3 0 0 0 6 0V3h4v8a7 7 0 0 1-14 0V3m0 5h4m6 0h4'
};
function actionIcon(el,name,label){
  const icon=svg('svg',{class:'gs-tool-icon',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.7,
    'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'});
  icon.append(svg('path',{d:glyphs[name]}));
  el.classList.add('gs-tool-action');el.replaceChildren(icon);
  if(label!==undefined)el.append(tag('span','gs-tool-label',label));
}
const modes={path:'✒ Үзэг',ellipse:'+ Зууван',triangle:'+ Гурвалжин',select:'Сонгох',pan:'Зөөж харах',node:'+ Орой',edge:'+ Ирмэг',connector:'+ Дүрс холбох',line:'+ Шугам',rect:'+ Тэгш өнцөгт',text:'+ Текст',brace:'+ Хаалт',...dataModes};
const toolShortcuts={select:'V',pan:'H',path:'P',text:'T'};
const help={path:'Дарж булан цэг, чирж муруй цэг тавина. Эхний цэг дээр дарж битүүлнэ, эсвэл чирж муруйлган битүүлнэ. Enter: дуусгах. Esc: цуцлах.',
  ellipse:'Зуувангийн хүрээг нэг булангаас нөгөө хүртэл чирнэ.',triangle:'Гурвалжны хүрээг чирж зурна. Цэгүүдийг дараа нь зөөж болно.',pan:'Самбарыг чирж эсвэл сумтай товчоор зөөж харна. + / − томруулж, 0 дарж графыг бүхэлд нь харна.',select:'Чирж байрлуулна. Shift: олон сонгох. Ctrl/⌥: хэмжээг чөлөөтэй, Ctrl+Alt / ⌥⌘: харьцаатай өөрчлөх. Ctrl/⌥ + Shift: графыг бүхэлд нь сонгох. Зай + чирэх: самбар зөөх.',
  node:'Самбар дээр дарж орой нэмнэ. Гараас нэмэх бол самбарт Tab-аар очоод Enter дарна.',
  edge:'Холбох хоёр оройг дарааллаар нь сонгоно уу.',
  connector:'Холбох дүрс эсвэл оройг дарааллаар нь сонгоно уу.',
  line:'Шугамын эхлэлээс төгсгөл хүртэл чирнэ. Тасархай зураасыг Тохиргооноос өөрчилнө.',
  rect:'Тэгш өнцөгтийн нэг булангаас нөгөө хүртэл чирнэ. Булангийн бариулаар хэмжээг өөрчилнө.',
  text:'Текст байрлуулах цэг дээр дарж, бичгээ Тохиргоонд засна.',
  pie:dataHelp,bar:dataHelp,table:dataHelp,
  brace:'Хаалтын нэг үзүүрээс нөгөө хүртэл чирнэ.'};

// Rounded node capsules stay compact with long source labels; full text remains in the inspector.
export function mountGraphStudio(host, original, {onChange, footer, graphLibrary}={}) {
  validate(original);
  let graph=clone(original),mode='select',first=null,drag=null,multi=false;
  const forceRuns=new Map();
  let forceNodes=new Set(),forceFrame=0,selectedShape=null,shapePreview=null,selectedConnector=null,firstConnectorEnd=null;
  let directAnchor=0,pathPointFocused=false,pathPlacement=false,lastPathTap=null;
  const isFixed=id=>graph.nodes.some(n=>n.id===id&&n.fixed===true);
  const isForcePinned=n=>n.fixed===true||!editable('node',n.id);
  let penFrame=0;
  function queuePenPaint(){if(!penFrame)penFrame=requestAnimationFrame(()=>{penFrame=0;drawPenOverlay();});}
  const pen=createPenDraft({paint:queuePenPaint,add:addShape,say});
  // The camera is per mounted workspace; navigation is never an edit, an
  // undo step, a saved coordinate, or a reason to mark an account graph dirty.
  let camera={x:.5,y:.5,z:1},fitted=false,showGrid=true,snap=false;
  const selectedNodes=new Set(),selectedEdges=new Set();
  const selectedShapes=new Set(),selectedConnectors=new Set();
  const sets={node:selectedNodes,edge:selectedEdges,shape:selectedShapes,connector:selectedConnectors};
  const keyOf=s=>s.type==='node'?s.id:s.i;
  let topologyEditors=[],tableSession=null;
  const edgeDrafts=new Map();
  const total=()=>selectedNodes.size+selectedEdges.size+selectedShapes.size+selectedConnectors.size;
  let activeLayer=null,activeFolder=null;
  const openFolders=new Set(),chosenLayers=new Set();
  let lastFolderTap=null;
  function folderOf(o){const [type,i]=graphLayerPlan(graph).resolve(o.type,memberValue(o));return type==='layer'?graph.layers[i].folder:null;}

  function activeLayerRef(){
    if(activeFolder||!activeLayer&&!graph.layers)return null;
    if(activeLayer?.[0]==='layer'&&graph.layers?.[activeLayer[1]])return activeLayer;
    const {stack}=graphLayerPlan(graph,{includeHidden:true});
    return stack.find(ref=>activeLayer&&layerKey(ref)===layerKey(activeLayer))??(graph.layers?stack.at(-1):null)??null;
  }
  function editable(kind,id){
    return !graph.layers?.some(row=>(row.hidden||row.locked)&&row.members.some(([k,v])=>k===kind&&v===id));
  }
  function followObject(kind,id){
    if(!editable(kind,id))return false;
    activeLayer=graphLayerPlan(graph).resolve(kind,id);
    activeFolder=null;chosenLayers.clear();return true;
  }
  function selectedBlankLayer(){
    const ref=activeLayer, row=ref?.[0]==='layer'?graph.layers?.[ref[1]]:null;
    return !activeFolder&&row&&!row.members.length&&isLayerEditable(graph,ref)&&
      (!row.folder||openFolders.has(row.folder))?ref:null;
  }
  function canInsertOnLayer(kind='shape',node){
    const ref=topologyLayerForInsert(kind,node);
    if(ref&&ref[0]==='layer'&&!isLayerEditable(graph,ref)){
      say('Харагдах, түгжээгүй давхарга сонгоно уу.');return false;
    }
    if(!ref&&graphLayerPlan(graph,{all:true}).stack.length>=MAX_DRAWING_LAYERS){
      say('Давхаргын тоо хэтэрсэн.');return false;
    }
    return true;
  }
  function layerTitles(doc=graph){
    const stack=graphLayerPlan(doc,{all:true}).stack;
    const custom=ref=>{
      if(ref[0]!=='layer')return null;
      const row=doc.layers[ref[1]],[[kind,id]=[]]=row.members;
      if(/^Давхарга \d+$/u.test(row.name)||['Үндсэн граф','Оруулсан граф'].includes(row.name)||
         (row.members.length===1&&(kind==='shape'&&row.name===shapeTitle(doc.shapes[id],id)||
          kind==='connector'&&row.name==='Холбоос '+(id+1))))return null;
      return row.name;
    };
    const used=new Set(stack.map(custom).filter(Boolean).map(name=>name.trim().toLowerCase()));
    let number=0;
    const next=()=>{let name;do{name='Layer '+(++number);}while(used.has(name.toLowerCase()));used.add(name.toLowerCase());return name;};
    return {next,titles:new Map(stack.map(ref=>[layerKey(ref),custom(ref)??next()]))};
  }
  function layerName(ref){return layerTitles().titles.get(layerKey(ref))??'Layer 1';}
  function nodeTitle(node,max){
    const name=node.label||node.id,title='Орой · '+short(name,max);
    if(!graph.nodes.some(other=>other.id!==node.id&&(other.label||other.id)===name))return title;
    const ref=graphLayerPlan(graph,{all:true}).resolve('node',node.id);
    return title+' · '+short(layerName(ref),28);
  }
  function materializeStudioLayers(doc){
    const {titles}=layerTitles(doc);
    const mapping=materializeGraphLayers(doc,ref=>titles.get(layerKey(ref)));
    for(const [key,i] of mapping)doc.layers[i].name=titles.get(key);
    return mapping;
  }
  function authorLayers(ref=activeLayerRef()){
    const mapping=materializeStudioLayers(graph);
    activeLayer=ref?['layer',mapping.get(layerKey(ref))]:null;
    return activeLayer&&graph.layers[activeLayer[1]];
  }
  // Standalone objects claim a selected blank layer, if any. Occupied layers
  // accept only more vertices of their own graph or edges of those vertices.
  function topologyLayerForInsert(kind,node){
    if(kind==='edge')return node===null||node===undefined?null:graphLayerPlan(graph).resolve('node',node);
    const blank=selectedBlankLayer();
    if(blank||kind!=='node')return blank;
    const {stack}=graphLayerPlan(graph),current=activeLayerRef();
    const topology=ref=>ref?.[0]==='graph'||ref?.[0]==='group'||
      ref?.[0]==='layer'&&graph.layers[ref[1]].members.some(([k])=>k==='node');
    const canExtend=ref=>topology(ref)&&isLayerEditable(graph,ref)&&
      (ref[0]!=='layer'||!graph.layers[ref[1]].folder||openFolders.has(graph.layers[ref[1]].folder));
    if(!activeFolder&&canExtend(current))return current;
    return !activeLayer&&!activeFolder?stack.find(ref=>ref[0]==='graph')??stack.findLast(canExtend)??null:null;
  }
  function vertexDefaults(ref=topologyLayerForInsert('node')){
    const top=graphLayerTopology(graph,ref),last=top?.nodes.at(-1);
    return {style:last?inheritedVertexStyle(last):{fill:'none',...toolOptions.vertex()},label:nextVertexLabel(top?.nodes??[],(top?.base??1)+(top?.nodes.length??0))};
  }
  function layerForInsert(kind,doc=graph,{node,ref=topologyLayerForInsert(kind,node)}={}){
    const mapping=materializeStudioLayers(doc);
    let i=ref?mapping.get(layerKey(ref)):undefined;
    if(i===undefined){
      i=doc.layers.length;doc.layers.push({name:layerTitles(doc).next(),members:[]});
    }
    if(doc===graph)activeLayer=['layer',i];
    return doc.layers[i];
  }
  function selectLayerFolder(folder){
    if(mode!=='select')choose('select');
    clear();chosenLayers.clear();activeFolder=folder;activeLayer=null;
    for(const i of layerFolderIndices(graph,folder))for(const [type,id] of selectableLayerMembers(graph,['layer',i]))sets[type].add(id);
    renderList();inspect();paint();
  }
  function discloseFolder(folder){
    if(openFolders.delete(folder)){selectLayerFolder(folder);return;}
    openFolders.add(folder);drilledAt=performance.now();inspect();paint();
  }
  function documentLayersForScene(doc,refs,blankRow=null,names=layerTitles(doc)){
    return refs.map((ref,i)=>{
      if(i===0&&blankRow){
        blankRow.members.push(ref);
        return doc.layers.indexOf(blankRow);
      }
      return doc.layers.push({name:names.next(),members:[ref]})-1;
    });
  }
  function interactionGroup(object){
    const folder=folderOf(object);
    if(folder&&openFolders.has(folder))return -1;
    // A graph is a topology layer, not a transform group: a bare vertex drag
    // never carries its other vertices. Explicit ordinary groups still work.
    return groupIndex(graph.groups,object,{ordinaryOnly:true});
  }
  function editFolder(action){
    if(drag)return;
    if(action==='ungroup'&&activeFolder){
      record();ungroupGraphLayers(graph,activeFolder);openFolders.delete(activeFolder);activeFolder=null;clear();
    }else if(action==='group'&&chosenLayers.size>=2){
      const refs=[...chosenLayers].map(k=>graphLayerPlan(graph,{all:true}).stack.find(ref=>layerKey(ref)===k)).filter(Boolean);
      if(refs.length<2)return;
      record();const map=materializeStudioLayers(graph);
      const folder=groupGraphLayers(graph,refs.map(ref=>map.get(layerKey(ref))).filter(Number.isInteger));
      if(folder){openFolders.delete(folder);selectLayerFolder(folder);}
    }else return;
    chosenLayers.clear();renderList();inspect();commit();
  }
  function renameLayerRow(o,value){
    const title=value.trim(),ref=[o.type,o.i];
    if(drag||!title||[...title].length>100)return null;
    if(o.type==='folder'){
      if(!layerFolderIndices(graph,o.i).length)return null;
      if(title===layerFolderName(graph,o.i)||title==='Давхаргын бүлэг '+o.i)return o;
      record();renameLayerFolder(graph,o.i,title);layers.refresh();commit();return o;
    }
    if(title===layerName(ref))return o;
    if(!graphLayerPlan(graph,{all:true}).stack.some(item=>layerKey(item)===layerKey(ref)))return null;
    record();
    const current=activeLayerRef(),mapping=materializeStudioLayers(graph),i=mapping.get(layerKey(ref));
    if(!Number.isInteger(i))return null;
    if(current)activeLayer=['layer',mapping.get(layerKey(current))];
    graph.layers[i].name=title;chosenLayers.clear();inspect();commit();
    return {type:'layer',i};
  }
  function dragLayerRow(source,target,where){
    if(drag)return null;
    if(!graph.layers){
      const {stack}=graphLayerPlan(graph,{all:true});
      const from=stack.findIndex(([type,i])=>type===source.type&&i===source.i);
      if(from<0)return null;
      const next=stack.slice(),[item]=next.splice(from,1);
      const at=target.type==='root'?where==='above'?next.length:0:
        next.findIndex(([type,i])=>type===target.type&&i===target.i);
      if(at<0)return null;
      const insert=at+(target.type!=='root'&&where==='above'?1:0);
      if(insert===from)return null;
      next.splice(insert,0,item);
      record();graph.layerOrder=next;pickLayer(source,false);renderList();inspect();commit();return source;
    }
    const next=clone(graph),mapping=materializeStudioLayers(next);
    const mapped=o=>['folder','root'].includes(o.type)?[o.type,o.i]:['layer',mapping.get(o.type+':'+o.i)];
    const moved=moveGraphLayerRows(next,mapped(source),mapped(target),where);
    if(!moved)return null;
    // Commit only the layer stack; Force and drawable geometry stay separate.
    record();
    const owner=moved[0]==='layer'?next.layers[moved[1]].folder:null;
    if(owner)openFolders.add(owner);
    for(const id of openFolders)if(!layerFolderIndices(next,id).length)openFolders.delete(id);
    if(activeFolder&&!layerFolderIndices(next,activeFolder).length)activeFolder=null;
    // Layer rows are reordered, not their drawable objects or geometry.
    graph.layers=next.layers;delete graph.layerOrder;
    activeLayer=moved[0]==='layer'?moved:null;
    chosenLayers.clear();
    pickLayer({type:moved[0],i:moved[1]},false);
    renderList();inspect();commit();
    return {type:moved[0],i:moved[1]};
  }
  function deleteActiveLayer(ref){
    const current=activeLayerRef();
    if(drag||!ref||!current||layerKey(ref)!==layerKey(current)||!isLayerEditable(graph,ref))return;
    const members=selectableLayerMembers({...graph,shapesOnly:false},ref);
    const title=layerName(ref),count=members.length;
    if(!window.confirm(siteText(`«${title}» давхаргыг устгах уу? Объект: ${count}. Буцаах боломжтой.`,
      `Delete layer “${title}” (${count} ${count===1?'object':'objects'})? You can undo it.`)))return;
    const savedSelection=Object.fromEntries(Object.entries(sets).map(([k,s])=>[k,[...s]]));
    // Keep the previous selection intact if another protected layer uses these objects.
    for(const set of Object.values(sets))set.clear();
    for(const [kind,id] of members)sets[kind].add(id);
    if(!removeSelected(ref[0]==='layer'?ref[1]:null,true)){
      for(const [k,s] of Object.entries(sets)){s.clear();savedSelection[k].forEach(v=>s.add(v));}
    }
  }
  function clearCanvas(){
    if(drag||!drawableRefs(graph).length&&!graph.layers?.length)return;
    if(!window.confirm(document.documentElement.lang==='en'?'Clear all canvas objects and layers? You can undo this.':'Самбарын бүх объект, давхаргыг устгах уу? Буцаах боломжтой.'))return;
    record();const {type,kind,artboard,caption,key}=graph;
    forceNodes.clear();
    graph={type,kind,nodes:[],edges:[],...(artboard?{artboard}:{}),...(caption===undefined?{}:{caption}),...(key===undefined?{}:{key})};
    openFolders.clear();choose('select');clear();activeLayer=null;first=null;firstConnectorEnd=null;
    renderList();inspect();commit();say('Самбар цэвэрлэгдлээ. Буцаах товчоор сэргээж болно.');
  }
  function editLayer(action,value,target){
    const ref=target??activeLayerRef();
    const count=graphLayerPlan(graph,{all:true}).stack.length;
    if(count+(action==='new'?1:0)>MAX_DRAWING_LAYERS){say('Давхаргын тоо хэтэрсэн.');return;}
    if(action==='clear'){clearCanvas();return;}
    if(action==='delete'){deleteActiveLayer(ref);return;}
    if(action!=='new'&&!ref)return;
    if(action==='rename'){
      value=value.trim();
      if(!value||[...value].length>100){say('Давхаргын нэр 1–100 тэмдэгт байна.');return;}
      if(value===layerName(ref)||(ref[0]==='layer'&&value===graph.layers[ref[1]].name))return;
    }
    if(drag)return;
    record();const row=authorLayers(ref);
    if(action==='new'){
      graph.layers.push({name:layerTitles().next(),members:[]});
      activeLayer=['layer',graph.layers.length-1];
    }else if(action==='rename')row.name=value;
    else{
      const key=action==='hide'?'hidden':'locked';if(row[key])delete row[key];else row[key]=true;
    }
    if(action!=='rename'){choose('select');clear();inspectorOverride=true;}
    renderList();inspect();commit();
  }
  let graphDrill=null,graphInsertDialog=null;
  let resizeMode=null,resizeTarget=null,resizeTopology=false;
  const isDrilled=o=>graphDrill?.object.type===o.type&&memberValue(graphDrill.object)===memberValue(o);
  const edgeCurves=createEdgeCurveTools({svg,tag,button,style:(i,create)=>create?edgeStyle(i):graph.edgeStyles?.[i],
    finishForce,snapshot,remember,inspect,commit,paint,say,focus:focusCanvasPlacement});
  const clear=()=>{tableSession=null;activeFolder=null;chosenLayers.clear();pathPointFocused=false;pathPlacement=false;edgeCurves.clear();graphDrill=null;resizeMode=null;resizeTopology=false;Object.values(sets).forEach(set=>set.clear());selectedShape=null;selectedConnector=null;};
  const includes=s=>sets[s.type].has(keyOf(s));
  function toggle(s){const set=sets[s.type],key=keyOf(s);if(set.has(key))set.delete(key);else set.add(key);}
  const pickValue=s=>s.type==='node'?'n'+graph.nodes.findIndex(n=>n.id===s.id):({edge:'e',shape:'s',connector:'c'})[s.type]+s.i;
  function objectTextTargets(object){
    const {type}=object,id=memberValue(object);
    if(!editable(type,id))return [];
    const out=[],add=(kind,item,field,textField,{editLabel,required=false,maxLength=100,text=item?.[textField]??'',autoSize}={})=>{
      if(item)out.push({key:JSON.stringify([kind,id]),item,field,textField,text,kind,editLabel,required,maxLength,autoSize});
    };
    if(type==='node'){
      const n=graph.nodes.find(n=>n.id===id);
      if(!n||graph.artboard&&n.form==='frame')return out;
      add('Оройн утга',n,'labelSize','label',{editLabel:'Оройн текст',maxLength:500,autoSize:vertexLabelSize(n,graph.artboard?.fontSize??(graph.artboard?16:13),n.label)});
      add('Оройн тайлбар',n,'annotationSize','annotation',{editLabel:'Гаднах тэмдэглэгээ',autoSize:vertexNoteMetrics(n,graph.artboard?.fontSize??(graph.artboard?16:14)).size});
    }else if(type==='edge'){
      if(graph.edges[id]){
        const style=graph.edgeStyles?.[id]??{},[from,to]=graph.edges[id].map(key=>graph.nodes.find(n=>n.id===key));
        add('Ирмэгийн жин',style,'labelSize','label',{editLabel:'Жин / ирмэгийн текст',autoSize:edgeWeightMetrics(style,from,to,graph.artboard?.fontSize??(graph.artboard?16:15)).size});
      }
    }else if(type==='connector')add('Холбоосын текст',graph.connectors?.[id],'labelSize','label',{editLabel:'Холбоосын текст',autoSize:12});
    else if(type==='shape'){
      const shape=graph.shapes?.[id];
      if(shape)out.push(...dataTypographyTargets(shape,id,graphFrame()));
      if(shape?.type==='text'||shape?.type==='rect')add('Дүрсний текст',shape,shape.type==='text'?'size':'labelSize','text',{editLabel:'Дүрсний текст',required:shape.type==='text',autoSize:14});
    }
    return out.map(t=>({...t,object}));
  }
  function typographyTargets(includeEmptyNotes=false){
    const objects=[...[...selectedNodes].map(id=>({type:'node',id})), ...[...selectedEdges].map(i=>({type:'edge',i})),
      ...[...new Set([...selectedShapes,selectedShape])].filter(i=>i!==null).map(i=>({type:'shape',i})),
      ...[...new Set([...selectedConnectors,selectedConnector])].filter(i=>i!==null).map(i=>({type:'connector',i}))];
    const single=objects.length===1;
    return objects.flatMap(object=>objectTextTargets(object).filter(t=>t.item?.type!=='table'&&(single||includeEmptyNotes||t.textField!=='annotation'||t.text)).map((t,i)=>({
      ...t,...(single?{}:{editLabel:undefined,position:t.position??(object.type==='node'?object.id:String(object.i+1))})
    })));
  }
  const duplicateLabel=()=>siteText('Энэ графт ижил нэртэй орой байна. Өөр нэр оруулна уу.',
    'Another vertex in this graph has that label. Choose a different label.');
  function writeTypography(target,value,control){
    if(target.object.type==='node'&&target.textField==='label'){
      const conflict=value!==target.text&&conflictingVertexLabel(graph,target.object.id,value);
      const message=conflict?duplicateLabel():'';
      if(control instanceof HTMLInputElement){
        control.setCustomValidity(message);
        control.setAttribute('aria-invalid',String(conflict));
        const error=control.closest('.gs-vertex-field')?.querySelector('[role=alert]');
        if(error){error.textContent=message;error.hidden=!conflict;}
      }
      if(conflict){say(message);return false;}
    }
    if(typeof value!=='string'||[...value].length>target.maxLength||target.required&&!value.trim()||target.text===value)return false;
    record(control);
    const actual=target.object.type==='edge'?{...target,item:edgeStyle(target.object.i)}:target;
    if(!setTypographyText(actual,value))return false;
    if(target.object.type==='node'&&target.textField==='label'&&total()===1&&picker.selectedOptions[0])
      for(const [i,node] of graph.nodes.entries()){
        const option=[...picker.options].find(o=>o.value==='n'+i);
        if(option)option.textContent=nodeTitle(node,32);
      }
    renderList();commit();return true;
  }
  let pendingText=null;
  function previewSize(items,value){
    if(value===null){paint();return;}
    const edits=items.map(t=>[t,typographySize(t)]);
    try{for(const [t] of edits)setTypographySize(t,value);paint();}
    finally{for(const [t,old] of edits)setTypographySize(t,old);}
  }
  const typography=createTypographyControls({tag,button,targets:typographyTargets,
    previewSize,
    cancelEdit(input){
      if(pendingText?.input!==input)return;
      const {original,redo}=pendingText;pendingText=null;
      if(lastField===input&&past.at(-1)===original){
        past.pop();future=redo;lastField=null;
        graph=original.graph;activeLayer=original.activeLayer;forceNodes=original.forceNodes;
        renderList();inspect();commit();
      }
    },
    apply(items,value){
      record();
      for(const target of items)setTypographySize(target.object.type==='edge'?{...target,item:edgeStyle(target.object.i)}:target,value);
      readCoordinates();commit();
    },
    editText(target,value){
      const input=document.activeElement,redo=future;
      if(!input?.matches('[data-typography-text]'))return writeTypography(target,value,'text:'+target.key);
      if(pendingText?.input!==input){
        lastField=null;
        if(!writeTypography(target,value,input))return false;
        pendingText={input,original:past.at(-1),redo};
        input.addEventListener('blur',()=>{if(pendingText?.input===input)pendingText=null;},{once:true});
        return true;
      }
      lastTime=Date.now();return writeTypography(target,value,input);
    },
    editTexts(items,value,control){
      const changes=items.filter(t=>t.text!==value);
      if(!changes.length||changes.some(t=>[...value].length>t.maxLength||t.required&&!value.trim()))return;
      record(control);
      changes.forEach(t=>setTypographyText(t,value));renderList();commit();
    }
  });
  let inlineText=null;
  const canvasTextTarget=(object,key)=>objectTextTargets(object).find(t=>t.key===key);
  // Enter/blur saves an inline edit; Escape leaves the document unchanged.
  function editTextInline(target,anchor){
    if(!target||!anchor?.isConnected)return false;
    inlineText?.blur();
    const box=anchor.getBoundingClientRect(),input=tag('input','gs-inline-text');
    input.type='text';input.value=target.text;input.maxLength=2*target.maxLength;input.dataset.inlineText=target.key;
    input.setAttribute('aria-label',translateUI(target.kind+' · бичвэр',root));
    const width=Math.max(box.width+24,96);
    Object.assign(input.style,{left:Math.max(0,box.left+box.width/2-width/2)+'px',top:Math.max(0,box.top+box.height/2-15)+'px',width:width+'px',height:'30px'});
    if(target.object.type==='node'&&target.textField==='label'){
      input.oninput=()=>input.setCustomValidity(input.value!==target.text&&
        conflictingVertexLabel(graph,target.object.id,input.value)?duplicateLabel():'');
    }
    let closed=false;
    const finish=save=>{
      if(closed)return;closed=true;inlineText=null;input.remove();
      const latest=canvasTextTarget(target.object,target.key);
      if(save&&latest&&writeTypography(latest,input.value,null)){inspect();say('Бичвэрийг өөрчиллөө.');}
    };
    input.onkeydown=e=>{e.stopPropagation();if(e.isComposing)return;if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(e.key==='Enter'&&!input.reportValidity())return;finish(e.key==='Enter');stage.focus({preventScroll:true});}};
    input.onpointerdown=e=>e.stopPropagation();
    input.onblur=()=>finish(true);
    root.append(input);inlineText=input;input.focus();input.select();return true;
  }
  // Canvas presses can repaint the pressed label and capture the pointer, so the
  // browser may not dispatch dblclick; detect two presses on the same text instead.
  let lastTextPress=null;
  const touchRelease=new Map();
  function onCanvasPressUp(press,callback){
    if(press.pointerType==='touch')touchRelease.set(press.pointerId,callback);
    else stage.addEventListener('pointerup',callback,{once:true});
  }
  function textPick(el){
    const at=attr=>el.closest?.('['+attr+']')?.getAttribute(attr)??null;
    if(!el.closest||el.closest('[data-layer-locked],[data-shape-handle]'))return null;
    const make=(object,key,selector)=>canvasTextTarget(object,key)?{object,key,selector}:null;
    const note=at('data-note'),vertex=at('data-node-value'),edge=at('data-edge-label'),connector=at('data-connector'),shape=at('data-shape');
    if(vertex!==null)return make({type:'node',id:vertex},JSON.stringify(['Оройн утга',vertex]),'[data-node-value="'+CSS.escape(vertex)+'"]');
    if(note!==null)return make({type:'node',id:note},JSON.stringify(['Оройн тайлбар',note]),'[data-note="'+CSS.escape(note)+'"]');
    if(edge!==null)return make({type:'edge',i:+edge},JSON.stringify(['Ирмэгийн жин',+edge]),'[data-edge-label="'+edge+'"]');
    if(connector!==null&&el.closest('text,.graph-math-label'))return make({type:'connector',i:+connector},JSON.stringify(['Холбоосын текст',+connector]),'[data-connector="'+connector+'"] text, [data-connector="'+connector+'"] .graph-math-label');
    if(shape===null)return null;
    const object={type:'shape',i:+shape},prefix='[data-shape="'+shape+'"] ';
    for(const [attr,fields] of [['data-cell-text',v=>['cell',+shape,...v.split(',').map(Number)]],['data-cell',v=>['cell',+shape,...v.split(',').map(Number)]],
      ['data-col-label',v=>['column',+shape,+v]],['data-series-label',v=>['series',+shape,+v,'labelSize']],['data-series-value',v=>['series',+shape,+v,'valueSize']]]){
      const value=at(attr);if(value!==null)return make(object,JSON.stringify(fields(value)),prefix+'['+attr+'="'+value+'"]');
    }
    if(el.closest('text,.graph-math-label')||graph.shapes?.[+shape]?.type==='text')
      return make(object,JSON.stringify(['Дүрсний текст',+shape]),prefix+'text, '+prefix+'.graph-math-label');
    return null;
  }
  function textPress(e){
    const prior=lastTextPress;lastTextPress=null;
    if(mode!=='select'||spaceHeld||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||pathPlacement||edgeCurves.armed(edgeCurves.activeId()))return false;
    const pick=textPick(e.target);if(!pick)return false;
    const folder=folderOf(pick.object);if(folder&&!openFolders.has(folder))return false;
    const currentOwner=groupIndex(graph.groups,pick.object);
    if(e.shiftKey&&pick.object.type==='shape'&&graph.shapes?.[pick.object.i]?.type==='table')return false;
    if(e.shiftKey){
      const chosen=typography.checked();
      if(!includes(pick.object)&&!isDrilled(pick.object)&&!(pick.object.type==='shape'&&selectedShape===pick.object.i)&&!(pick.object.type==='connector'&&selectedConnector===pick.object.i)){
        // Promote a singly selected shape or connector before adding another item.
        if(selectedShape!==null){selectedShapes.add(selectedShape);selectedShape=null;}
        if(selectedConnector!==null){selectedConnectors.add(selectedConnector);selectedConnector=null;}
        select(pick.object,true);
      }
      typography.canvasPick(pick.key,chosen,true);return true;
    }
    if(multi&&!prior){lastTextPress={...pick,pointerType:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY};return false;}
    const same=prior&&prior.key===pick.key&&prior.pointerType===e.pointerType&&e.timeStamp-prior.time<=500&&
      Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<=(e.pointerType==='touch'?18:8);
    if(!same){
      lastTextPress={...pick,pointerType:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY};
      if(!multi)onCanvasPressUp(e,up=>{
        if(!multi&&Math.hypot(up.clientX-e.clientX,up.clientY-e.clientY)<6)typography.canvasPick(pick.key,new Set());
      });
      return false;
    }
    if(currentOwner!==-1&&!isDrilled(pick.object))drillMember(currentOwner,pick.object);
    else if(pick.object.type==='shape'&&selectedShape!==pick.object.i)selectShape(pick.object.i);
    else if(pick.object.type==='connector'&&selectedConnector!==pick.object.i)selectConnector(pick.object.i);
    else if(!includes(pick.object)&&pick.object.type!=='shape'&&pick.object.type!=='connector')select(pick.object);
    const target=canvasTextTarget(pick.object,pick.key);
    if(!target)return false;
    lastNodeTap=null;
    typography.canvasPick(pick.key,new Set());
    stage.setPointerCapture(e.pointerId);
    const open=up=>{
      if(up.type!=='pointerup'||Math.hypot(up.clientX-e.clientX,up.clientY-e.clientY)>(e.pointerType==='touch'?18:8))return;
      requestAnimationFrame(()=>{if(!disposed)editTextInline(target,stage.querySelector(pick.selector));});
    };
    onCanvasPressUp(e,open);
    return true;
  }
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
    actionIcon(summary,cls==='gs-view-menu'?'viewOptions':'shapes',label);summary.setAttribute('aria-label',label);node.append(summary,items);popovers.push(node);
    summary.title=label;
    node.addEventListener('toggle',()=>{if(node.open)for(const other of popovers)if(node!==other)other.open=false;});
    node.addEventListener('keydown',e=>{if(e.key==='Escape'&&node.open){e.preventDefault();e.stopPropagation();node.open=false;summary.focus();}});
    return {node,summary,items};
  }
  const dismissPopovers=e=>{for(const item of popovers)if(item.open&&!item.contains(e.target))item.open=false;};
  document.addEventListener('pointerdown',dismissPopovers,true);
  bar.setAttribute('aria-label','Граф зурах хэрэгслүүд');
  const grid=tag('div','gs-main'),drawing=tag('div','gs-drawing'),stage=svg('svg',{class:'gs-canvas',tabindex:'0',role:'group','aria-label':'Графын самбар'});
  const count=tag('span','gs-count'),aside=tag('aside','gs-inspector'),ins=tag('div','gs-ins-body'),picker=tag('select');
  // Render this label in the active language before paint, not in the DOM translation pass.
  count.dataset.siteNoTranslate='';
  picker.setAttribute('aria-label','Засах элемент');
  const layersWindow=tag('section','gs-layers-window'),propertiesWindow=tag('section','gs-properties-window');
  const rail=tag('div','gs-ins-header'),selection=tag('p','gs-selection'),list=tag('fieldset','gs-selection-list');
  selection.setAttribute('aria-live','polite');list.hidden=true;
  const graphLayerControls=tag('div','gs-graph-layer-controls');
  graphLayerControls.hidden=true;
  const inspectorTitle=tag('h2','','Тохиргоо'),inspectorHeader=tag('div','gs-ins-title');
  aside.id='gs-inspector-'+serial;inspectorTitle.id=aside.id+'-title';
  aside.setAttribute('aria-labelledby',inspectorTitle.id);
  let previousSelection=null;
  const boardOptions=button('Самбар',()=>{
    inspectorOverride=true;
    if(previousSelection){
      const saved=previousSelection;previousSelection=null;
      if(saved.valid()){
        selectedShape=saved.shape;selectedConnector=saved.connector;tableSession=saved.table;
        for(const [kind,keys] of saved.members)for(const key of keys)sets[kind].add(key);
        renderList();inspect();paint();
      }else inspect();
    }else{
      const shape=selectedShape,connector=selectedConnector,table=tableSession;
      const members=Object.entries(sets).map(([kind,set])=>[kind,[...set]]);
      const refs=members.flatMap(([kind,keys])=>keys.map(key=>[kind,key]));
      if(shape!==null)refs.push(['shape',shape]);
      if(connector!==null)refs.push(['connector',connector]);
      const lookup=(kind,key)=>kind==='node'?graph.nodes.find(n=>n.id===key):graph[kind+'s']?.[key];
      const objects=refs.map(ref=>lookup(...ref));
      previousSelection={shape,connector,table,members,valid:()=>refs.every((ref,i)=>objects[i]&&objects[i]===lookup(...ref)&&editable(...ref))};
      select(null);
    }
    (smallInspector.matches?inspectorTitle:picker).focus({preventScroll:true});
  },'gs-board-options');
  const closeMobileProperties=button('×',()=>{
    inspectorOverride=false;updateInspector();inspectorToggle.focus({preventScroll:true});
  },'gs-mobile-close-properties');
  closeMobileProperties.setAttribute('aria-label',siteText('Тохиргоог хаах','Close Properties'));
  inspectorHeader.append(inspectorTitle,boardOptions,closeMobileProperties);rail.append(inspectorHeader,picker,selection,graphLayerControls,list);
  const managedWorkspace=!!host.closest('.gs-document,.gs-lesson-dialog');
  const smallInspector=window.matchMedia(managedWorkspace?'(max-width: 700px), (max-width: 1100px) and (max-height: 500px)':'(max-width: 700px)');
  let inspectorOverride=null,objectPickerOpen=false;
  picker.id=aside.id+'-object-picker';
  const pickerButton=button('Засах элемент',()=>{
    objectPickerOpen=!objectPickerOpen;syncObjectPicker();
    (objectPickerOpen?picker:pickerButton).focus({preventScroll:true});
  },'gs-mobile-picker');
  actionIcon(pickerButton,'pickObject');
  pickerButton.setAttribute('aria-label','Засах элемент');pickerButton.title='Засах элемент';
  pickerButton.setAttribute('aria-controls',picker.id);inspectorHeader.append(pickerButton);
  function syncObjectPicker(){
    picker.hidden=smallInspector.matches&&!objectPickerOpen;
    pickerButton.setAttribute('aria-expanded',String(!picker.hidden));
  }
  picker.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!smallInspector.matches||!objectPickerOpen)return;
    event.stopPropagation();objectPickerOpen=false;syncObjectPicker();pickerButton.focus({preventScroll:true});
  });
  syncObjectPicker();
  const inspectorToggle=button('Тохиргоо',()=>{inspectorOverride=aside.hidden;updateInspector();},'gs-inspector-toggle');
  actionIcon(inspectorToggle,'inspector','Тохиргоо');
  inspectorToggle.setAttribute('aria-controls',aside.id);
  inspectorToggle.title='Тохиргооны самбар';inspectorToggle.setAttribute('aria-label',inspectorToggle.title);
  function updateInspector(){
    const autoOpen=!smallInspector.matches||(!managedWorkspace&&(total()>0||selectedShape!==null||selectedConnector!==null||mode==='connector'||multi));
    const show=inspectorOverride??autoOpen;
    aside.hidden=!show;root.toggleAttribute('data-inspector-closed',!show);
    inspectorToggle.setAttribute('aria-expanded',String(show));
  }
  const onInspectorMedia=()=>{
    inspectorOverride=null;syncObjectPicker();updateInspector();
    const appearance=ins.querySelector(':scope > [data-single-group=appearance]');
    const position=ins.querySelector(':scope > [data-single-group=position]');
    if(appearance&&position){
      const first=smallInspector.matches?position:appearance,second=smallInspector.matches?appearance:position;
      if(first.nextElementSibling!==second){
        const focused=first.contains(document.activeElement)?document.activeElement:null;
        second.before(first);focused?.focus({preventScroll:true});
      }
    }
  };
  smallInspector.addEventListener('change',onInspectorMedia);
  const board=tag('div','gs-board'),viewBar=tag('div','gs-viewbar'),world=svg('g',{class:'gs-world'});
  const bounds=svg('g',{class:'gs-coordinate-bounds','aria-hidden':'true'}),figure=svg('g',{class:'gs-figure'});
  const scene=svg('g',{class:'gs-scene'}),defs=svg('defs',{}),gridTiles=[];
  const pathClip=svg('clipPath',{id:'gs-path-board-'+serial}),pathClipRect=svg('rect',{});
  pathClip.append(pathClipRect);defs.append(pathClip);
  for(const [kind,interval] of [['minor',5],['major',25]]){
    const id='gs-board-grid-'+serial+'-'+kind;
    const pattern=svg('pattern',{id,patternUnits:'userSpaceOnUse'});
    const path=svg('path',{class:'gs-board-grid-'+kind,fill:'none','vector-effect':'non-scaling-stroke'});
    const rect=svg('rect',{fill:'url(#'+id+')','pointer-events':'none','aria-hidden':'true','data-board-grid':kind});
    pattern.append(path);defs.append(pattern);gridTiles.push({interval,pattern,path,rect});
  }
  const outline=svg('rect',{class:'gs-coordinate-box'}),axes=[
    svg('text',{'text-anchor':'start'},'0, 0'),svg('text',{'text-anchor':'end'},'100, 0'),
    svg('text',{'text-anchor':'start'},'0, 100'),svg('text',{'text-anchor':'end'},'100, 100')];
  const heightTicks=svg('g',{class:'gs-height-ticks'});
  const penOverlay=svg('g',{class:'gs-pen-overlay','pointer-events':'none'}),transformOverlay=svg('g',{class:'gs-transform-overlay'});
  const heightGrip=svg('g',{class:'gs-canvas-height-grip','data-canvas-height-grip':'',tabindex:'0',role:'slider',
    'aria-orientation':'vertical','aria-valuemin':MIN_CANVAS_HEIGHT,'aria-valuemax':MAX_CANVAS_HEIGHT,'data-site-no-translate':''});
  const heightGripTitle=svg('title',{});
  const heightGuide=svg('path',{class:'gs-canvas-height-guide','aria-hidden':'true',display:'none'});
  heightGrip.append(heightGripTitle,svg('rect',{class:'gs-canvas-height-hit',x:-23,y:-4,width:46,height:27,rx:5}),
    svg('rect',{class:'gs-canvas-height-handle',x:-16,y:1,width:32,height:14,rx:5}),
    svg('path',{class:'gs-canvas-height-glyph',d:'M -6 6 H 6 M -6 10 H 6'}));
  bounds.append(outline,...axes,heightTicks);world.append(bounds,figure,penOverlay,transformOverlay);stage.append(defs,world,heightGuide,heightGrip);viewBar.setAttribute('role','group');viewBar.setAttribute('aria-label','Самбарын харагдац');
  installLayerScrollGuard(aside);
  const stopSliderObserver=installStudioSizeSliders(ins);
  const splitter=tag('div','gs-pane-splitter');splitter.dataset.paneSplitter='';
  propertiesWindow.append(rail,ins);aside.append(layersWindow,splitter,propertiesWindow);drawing.append(stage,count);board.append(drawing,viewBar);grid.append(board,aside);
  const status=tag('p','gs-status');status.setAttribute('role','status');
  const foot=tag('div','gs-foot');foot.append(status);if(footer)foot.append(footer);
  const localNotice=tag('strong','gs-local-notice');
  localNotice.setAttribute('role','alert');
  root.append(bar,grid,foot);
  stage.setAttribute('aria-description','Зай товчийг дарж байгаад самбарыг чирнэ. Хулганы дугуйгаар заагчийн байрлалд томруулж, жижигрүүлнэ.');
  const buttons={};
  const {node:shapeMenu,summary:shapeSummary,items:shapeTools}=disclosure('Дүрс нэмэх','gs-shape-menu');
  shapeTools.classList.add('gs-shape-menu-items');
  const toolSection=title=>{
    const group=tag('div','gs-shape-menu-group');group.setAttribute('role','group');group.setAttribute('aria-label',title);
    group.append(tag('span','gs-shape-menu-heading',title));shapeTools.append(group);return group;
  };
  const vectorTools=toolSection('Вектор хэрэгслүүд'),dataTools=toolSection('Диаграмм ба хүснэгт');
  for(const [id,title] of Object.entries(modes)){
    const isShape=isShapeTool(id);
    buttons[id]=button(title,()=>{choose(id);if(isShape||id==='connector')stage.focus({preventScroll:true});});
    (isShape?(Object.hasOwn(dataModes,id)?dataTools:vectorTools):id==='select'?editTools:id==='pan'?viewTools:drawTools).append(buttons[id]);
    if(!isShape)buttons[id].dataset.modeTool=id;
    if(!isShape){
      actionIcon(buttons[id],id,title);
      buttons[id].setAttribute('aria-label',title);buttons[id].title=title;
    }
  }
  for(const [tool,key] of Object.entries(toolShortcuts)){
    buttons[tool].setAttribute('aria-keyshortcuts',key);
    buttons[tool].title=modes[tool]+' ('+key+')';
  }
  const insert=button('Оруулах',()=>{for(const item of popovers)item.open=false;gallery.show();},'gs-insert-launch');
  actionIcon(insert,'insert','Оруулах');insert.title='Оруулах';
  drawTools.append(shapeMenu,insert);
  const imageFile=tag('input');imageFile.type='file';imageFile.hidden=true;
  imageFile.accept='image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';imageFile.dataset.gsImageFile='';
  imageFile.setAttribute('aria-label','Самбарт оруулах зураг');root.append(imageFile);
  let importPending=false,documentGeneration=0,replaceImage=null;
  imageFile.onchange=async()=>{
    const file=imageFile.files?.[0],original=replaceImage;imageFile.value='';replaceImage=null;
    if(!file||disposed||importPending)return;
    const budget=imageBudget(original?graph.shapes.filter(s=>s!==original):graph.shapes);
    if(budget.count>=MAX_IMAGES||budget.size>=MAX_IMAGE_TOTAL){say(imageErrors.board);return;}
    if(!original&&(graph.shapes?.length??0)>=MAX_SHAPES){say('Нэг самбарт 60 хүртэл дүрс нэмнэ.');return;}
    importPending=true;const downloadingFor=documentGeneration;
    say('Зургийг бэлтгэж байна…');
    try{
      const ready=await prepareRasterImage(file,Math.min(MAX_IMAGE_SRC,MAX_IMAGE_TOTAL-budget.size));
      if(disposed||downloadingFor!==documentGeneration)return;
      if(original){
        if(graph.shapes?.[selectedShape]!==original||!editable('shape',selectedShape))return;
        const candidate={...graph,shapes:graph.shapes.map(s=>s===original?{...s,src:ready.src}:s)};
        validate(candidate);splitGraphForLibrary(candidate);
        record();original.src=ready.src;commit();return;
      }
      const viewport=extents(),f=graphFrame(viewport),center=shapePoint({x:viewport.w/2,y:viewport.h/2});
      const shape={type:'image',...fitImageBox(ready,f,center,{minHeight:minShapeHeight(),viewport,zoom:camera.z}),src:ready.src,lockAspect:true};
      const candidate={...graph,shapes:[...(graph.shapes??[]),shape]};
      validate(candidate);splitGraphForLibrary(candidate);
      addShape(shape);say('Зураг самбарт нэмэгдлээ.');stage.focus({preventScroll:true});
    }catch(error){if(!disposed)say(error.message);}
    finally{importPending=false;}
  };
  const gallery=mountInsertGallery(root,{tag,button,trigger:insert,
    place(kind){if(kind)choose(kind);stage.focus({preventScroll:true});},
    append:appendInsertScene,openGraph:trigger=>openGraphInsert(trigger),
    openImage(){if(importPending)say('Зургийг бэлтгэж байна…');else {replaceImage=null;imageFile.click();}}});

  const multiButton=button('Олон сонгох',()=>{if(!multi&&mode!=='select')choose('select');setMulti(!multi);});
  multiButton.title='Олон сонгох';multiButton.setAttribute('aria-pressed','false');actionIcon(multiButton,'multi','Олон сонгох');editTools.append(multiButton,history);
  function setMulti(value){
    if(value){
      pathPlacement=false;pathPointFocused=false;
      if(selectedShape!==null){selectedShapes.add(selectedShape);selectedShape=null;}
      if(selectedConnector!==null){selectedConnectors.add(selectedConnector);selectedConnector=null;}
    }else if(activeGroup()===-1){
      if(total()===1&&selectedShapes.size)selectedShape=selectedShapes.values().next().value;
      if(total()===1&&selectedConnectors.size)selectedConnector=selectedConnectors.values().next().value;
      selectedShapes.clear();selectedConnectors.clear();
    }
    multi=value;multiButton.setAttribute('aria-pressed',String(value));list.hidden=!value;stage.toggleAttribute('data-multiselect',value);
    if(value)say('Сул зайнаас чирж хүрээн доторх объектуудыг сонгоно. Shift дарвал одоогийн сонголтод нэмнэ.');
    renderList();inspect();paint();}
  const minus=button('−',()=>zoom(1/1.25)),scale=button('100%',resetView),plus=button('+',()=>zoom(1.25)),fitButton=button('',fit),widthButton=button('',resetView);
  const title=(el,t)=>{el.title=t;el.setAttribute('aria-label',t);};
  title(minus,'Жижигрүүлэх');title(plus,'Томруулах');title(scale,'Харагдацыг 100% болгох');widthButton.hidden=true;
  const gridButton=button('',()=>{showGrid=!showGrid;if(!showGrid)snap=false;renderCamera();});
  gridButton.dataset.showCanvasGrid='';
  const snapButton=button('',()=>{snap=!snap;if(snap)showGrid=true;renderCamera();});
  stage.dataset.spacePan='false';
  viewBar.title='Координатын хүрээ: 0–100 · Зай + чирэх: самбар зөөх · Хулганы дугуй: заагч дээр томруулах / жижигрүүлэх';
  const viewIcons=[
    [fitButton,'fitCanvas',['Самбарыг бүхэлд нь багтаах','Fit the entire canvas']],
    [widthButton,'fitWidth',['Самбарыг өргөнөөр багтаах','Fit canvas width']],
    [gridButton,'grid',['Тор харуулах','Show grid'],['5 нэгж тутмын координатын тор','Coordinate grid at 5-unit intervals']],
    [snapButton,'magnet',['Торонд тааруулах','Snap to grid'],['Шинэ болон чирсэн оройг хамгийн ойрын торны цэгт байрлуулах','Snap new or dragged vertices to the nearest grid point']]
  ];
  for(const [el,icon] of viewIcons){
    actionIcon(el,icon);el.dataset.viewIcon=icon;el.dataset.siteNoTranslate='';
  }
  function labelViewIcons(){
    for(const [el,,name,hint=name] of viewIcons){
      el.setAttribute('aria-label',siteText(...name));el.title=siteText(...hint);
    }
  }
  labelViewIcons();
  const penControls=tag('div','gs-view-group gs-pen-controls'),endPen=button('Зам дуусгах',()=>pen.finish()),closePen=button('Зам битүүлэх',()=>pen.finish(true));
  const cancelPen=button('Зам цуцлах',()=>{choose('select');stage.focus();});
  for(const [el,id] of [[endPen,'finish'],[closePen,'close'],[cancelPen,'cancel']])el.dataset.penAction=id;
  penControls.hidden=true;penControls.append(endPen,closePen,cancelPen);
  const toolOptions=mountToolOptions(viewBar,{tag,button,modes,penControls,selectAll:selectAllInLayer,
    clearSelection(){if(multi)setMulti(false);select(null);stage.focus({preventScroll:true});}});
  const zoomTools=tag('div','gs-view-group'),gridTools=tag('div','gs-view-group');
  zoomTools.append(minus,scale,plus,fitButton,widthButton);gridTools.append(gridButton,snapButton);viewBar.append(zoomTools,gridTools);
  const back=button('↶',()=>travel(false)),forward=button('↷',()=>travel(true));
  back.setAttribute('aria-label','Буцаах');forward.setAttribute('aria-label','Сэргээх');
  back.setAttribute('aria-keyshortcuts',studioAria('Z'));
  forward.setAttribute('aria-keyshortcuts',studioAria('Shift+Z')+' '+studioAria('Y').split(' ')[0]);
  back.title='Буцаах (Ctrl+Z / ⌥Z)';forward.title='Сэргээх (Ctrl+Shift+Z / ⌥⇧Z)';
  const fullscreen=button('Бүтэн дэлгэц',()=>setFullscreen(!root.hasAttribute('data-fullscreen')),'gs-fullscreen');
  fullscreen.title='Графын засварлагчийг бүтэн дэлгэцээр харах';
  history.append(back,forward);
  actionIcon(fullscreen,'fullscreen','Бүтэн дэлгэц');
  fullscreen.setAttribute('aria-label','Бүтэн дэлгэц');
  fullscreen.setAttribute('aria-pressed','false');
  gridTools.append(inspectorToggle,fullscreen);
  // Keep the real canvas controls (state, handlers and shortcuts) instead of
  // hiding them on phones or adding an independent set of mobile toggles.
  const mobileView=managedWorkspace?disclosure('Харагдац','gs-view-menu'):null;
  if(mobileView){
    mobileView.node.hidden=true;gridTools.prepend(mobileView.node);
    mobileView.items.classList.add('gs-view-menu-controls');
    mobileView.summary.dataset.siteNoTranslate='';
    function labelMenu(){
      const label=siteText('Самбарын харагдац','Canvas view');
      mobileView.summary.setAttribute('aria-label',label);mobileView.summary.title=label;
    }
    labelMenu();window.addEventListener('erdene:site-language',labelMenu);
    mobileView.cleanup=()=>window.removeEventListener('erdene:site-language',labelMenu);
  }
  function placeViewControls(){
    if(!mobileView)return;
    if(smallInspector.matches){
      mobileView.node.hidden=false;
      mobileView.items.append(minus,scale,plus,fitButton,widthButton,gridButton,snapButton);
    }else{
      mobileView.node.hidden=true;mobileView.node.open=false;
      zoomTools.append(minus,scale,plus,fitButton,widthButton);
      gridTools.prepend(gridButton,snapButton);
    }
  }
  placeViewControls();smallInspector.addEventListener('change',placeViewControls);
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
    if(event.target?.dataset?.inlineText!==undefined&&event.key!=='Tab')return; // The inline text editor owns Enter/Escape.
    if(event.key==='Escape'&&event.target?.matches?.('[data-topology-list=edges][aria-invalid=true]'))return;
    if(event.isComposing||graphInsertDialog?.open||root.querySelector('dialog[open]'))return;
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
    if(pathPlacement){event.preventDefault();event.stopPropagation();setPathPlacement(false);return;}
    if(drag?.kind==='pathHandle'){event.preventDefault();event.stopPropagation();done({pointerId:drag.ptr,type:'cancel'});return;}
    if(mode==='path'&&pen.count()){event.preventDefault();event.stopPropagation();if(!cancelPenDrag())choose('select');stage.focus();return;}
    if(drag?.kind==='marquee'){event.preventDefault();event.stopPropagation();cancelMarquee();return;}
    if(drag?.kind==='objectResize'||drag?.kind==='edgeCurve'||drag?.kind==='canvasHeight'){event.preventDefault();event.stopPropagation();done({pointerId:drag.ptr,type:'cancel'});return;}
    const opened=popovers.find(el=>el.open);
    if(opened){event.preventDefault();event.stopPropagation();opened.open=false;opened.querySelector('summary').focus();return;}
    // Exit the expanded view before Escape can reset graph selection or
    // cancel the surrounding tutorial dialog.
    event.preventDefault();event.stopPropagation();setFullscreen(false);
  }
  function say(s){status.textContent=s;}
  function choose(m){edgeCurves.clear();const toggleEndpoints=mode==='connector'||m==='connector';pen.reset();directAnchor=0;lastPathTap=null;pathPointFocused=false;pathPlacement=false;if(m==='edge'||m==='node'||m==='connector'||isShapeTool(m))finishForce();mode=m;toolOptions.update(mode,!!graph.artboard);first=null;firstConnectorEnd=null;for(const item of popovers)item.open=false;shapeSummary.dataset.drawing=String(isShapeTool(m));if(m!=='select'&&multi)setMulti(false);for(const [k,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(k===m));stage.dataset.mode=m;say(help[m]);if(toggleEndpoints)inspect();else updateInspector();paint();}
  function snapshot(){
    const table=tableSession&&selectedShape===tableSession.index?
      structuredClone({...tableSession,refresh:undefined}):null;
    return {graph:clone(graph),activeLayer,forceNodes:new Set(forceNodes),table};
  }
  function remember(field=null,previous=null){
    const now=Date.now();if(!field||field!==lastField||now-lastTime>1200){past.push(previous??snapshot());if(past.length>40)past.shift();}
    lastTime=now;lastField=field;future=[];updateHistory();
  }
  function record(field=null){finishForce();remember(field);}
  function updateHistory(){if(mode==='path'&&(pen.count()||pen.hasRedo())){back.disabled=!pen.count();forward.disabled=!pen.hasRedo();return;}back.disabled=!past.length&&![...forceRuns.values()].some(run=>run.independent);forward.disabled=!future.length;}
  function syncTopologyLists(){
    topologyEditors=topologyEditors.filter(t=>t.editor.isConnected);
    for(const {editor,kind,ref} of topologyEditors){
      if(editor===document.activeElement||editor.hasAttribute('aria-invalid'))continue;
      const latest=graphLayerTopology(graph,ref),value=latest&&(kind==='vertices'?latest.nodeText:latest.edgeText);
      if(typeof value==='string'&&editor.value!==value)editor.value=value;
    }
  }
  function commit(){updateHistory();syncTopologyLists();layers.refresh();typography.refresh();paint();onChange?.(clone(graph));}
  const heightUnits=()=>graph.artboard?canvasGeometrySpan(graph.artboard):undefined;
  const yUnits=()=>graphHeightUnits(graph);
  const minShapeHeight=()=>normalizedHeightMinimum(graph.artboard?.heightUnits,graph.artboard?.contentScale);
  const yLabel=n=>displayHeight(n,yUnits());
  const readY=n=>fromHeightUnits(n,yUnits());
  const boundAxis=(axis,n)=>axis==='y'?storedY(n,yUnits()):bounded(n);
  function travel(isForward){
    if(mode==='path'&&(pen.count()||pen.hasRedo())){pen.back(isForward);return;}
    finishForce();
    const src=isForward?future:past,dst=isForward?past:future;if(!src.length)return;
    dst.push(snapshot());const state=src.pop(),was=heightUnits(),view=heightView();documentGeneration++;graph=state.graph;activeLayer=state.activeLayer;forceNodes=state.forceNodes;
    for(const id of openFolders)if(!layerFolderIndices(graph,id).length)openFolders.delete(id);
    if(was!==heightUnits())view();
    lastField=null;clear();
    if(state.table&&graph.shapes?.[state.table.index]?.type==='table'&&editable('shape',state.table.index)){
      selectedShape=state.table.index;tableSession=state.table;
    }
    first=null;firstConnectorEnd=null;renderList();inspect();commit();say(isForward?'Өөрчлөлтийг сэргээлээ.':'Өмнөх төлөвт буцаалаа.');
  }
  function extents(){return {w:stage.clientWidth||640,h:stage.clientHeight||460};}
  // Padding keeps a node at 0 or 100 fully visible without changing its
  // saved coordinate. Camera centering is still relative to the screen.
  function graphFrame({w,h}=extents()){
    const x=Math.min(64,w*.2),y=Math.min(39,h*.2);
    const padded={x,y,w:w-2*x,h:h-2*y};
    return graph.artboard?artboardFrame(graph.artboard,padded,{widthFirst:heightUnits()!==undefined}):padded;
  }
  function toGraph(x,y){
    const {w,h}=extents(),f=graphFrame({w,h}),{z}=camera;
    return {x:(camera.x*w+(x-w/2)/z-f.x)/f.w,y:(camera.y*h+(y-h/2)/z-f.y)/f.h};
  }
  function renderCamera(){
    const {w,h}=extents(),f=graphFrame({w,h}),{x,y,z}=camera,tx=w*(.5-x*z),ty=h*(.5-y*z);
    world.setAttribute('transform',`translate(${tx} ${ty}) scale(${z})`);
    // Keep the grid in display units so 5 Y units are not 5% of a tall board.
    drawing.dataset.grid=String(showGrid);
    for(const {interval,pattern,path,rect} of gridTiles){
      const width=f.w*interval/100,height=f.h*interval/yUnits();
      pattern.setAttribute('width',width);pattern.setAttribute('height',height);
      pattern.setAttribute('x',f.x);pattern.setAttribute('y',f.y);
      path.setAttribute('d',`M 0 ${height} V 0 H ${width}`);
      for(const [key,value] of Object.entries({x:f.x,y:f.y,width:f.w,height:f.h}))rect.setAttribute(key,value);
    }
    scale.textContent=Math.round(100*z)+'%';minus.disabled=z<=minZoom(f,h)+1e-8;plus.disabled=z>=2.5;
    paintHeightGrip(f,tx,ty,z);
    gridButton.setAttribute('aria-pressed',String(showGrid));snapButton.setAttribute('aria-pressed',String(snap));
  }
  // Only the guide moves during a drag. The stored figure is changed once,
  // using the same fitting and validation as the height field.
  function paintHeightGrip(f,tx,ty,z){
    const from=heightUnits(),active=drag?.kind==='canvasHeight'?drag:null;
    const visible=from!==undefined&&from>0;
    heightGrip.setAttribute('display',visible?'inline':'none');
    heightGuide.setAttribute('display',active?'inline':'none');
    if(!visible)return;
    const target=active?.target??from,top=ty+z*f.y,left=tx+z*f.x,right=left+z*f.w;
    const bottom=top+z*f.h*target/from;
    heightGrip.setAttribute('transform',`translate(${(left+right)/2} ${bottom})`);
    heightGrip.setAttribute('aria-valuenow',Math.max(MIN_CANVAS_HEIGHT,Math.min(MAX_CANVAS_HEIGHT,target)));
    const label=siteText('Самбарын өндөр','Canvas height');
    heightGrip.setAttribute('aria-label',label);
    heightGrip.setAttribute('aria-valuetext',Math.round(target*100)/100+' '+siteText('нэгж','units'));
    heightGripTitle.textContent=siteText('Чирж самбарын өндрийг өөрчлөх','Drag to resize canvas height');
    if(active)heightGuide.setAttribute('d',`M ${left} ${top} V ${bottom} H ${right} V ${top}`);
  }
  const heightLimit=value=>Math.max(MIN_CANVAS_HEIGHT,Math.min(MAX_CANVAS_HEIGHT,value));
  function updateHeightDrag(d,position){
    const dy=position.y-d.p.y;
    if(!d.moved&&Math.abs(dy)<2)return;
    d.moved=true;
    // Relative movement preserves the exact original height for a drag
    // which returns to its starting point, including fractional heights.
    const delta=Math.round(dy/d.pixelsPerUnit*100)/100;
    d.target=delta?heightLimit(Math.round((d.start+delta)*1e6)/1e6):d.start;
  }
  function setCanvasHeight(height){
    return applyCanvasBoard({...graph.artboard,heightUnits:height},null,true);
  }
  heightGrip.addEventListener('keydown',e=>{
    if(e.defaultPrevented||drag||e.altKey||e.ctrlKey||e.metaKey)return;
    const from=heightUnits(),step=e.shiftKey?10:1;
    if(from===undefined)return;
    const target={ArrowUp:from+step,ArrowRight:from+step,ArrowDown:from-step,ArrowLeft:from-step,
      PageUp:from+10,PageDown:from-10,Home:MIN_CANVAS_HEIGHT,End:MAX_CANVAS_HEIGHT}[e.key];
    if(target===undefined)return;
    e.preventDefault();e.stopPropagation();
    if(target!==from)setCanvasHeight(heightLimit(target));
  });
  function minZoom(f,h){return heightUnits()===undefined?.5:Math.min(.5,Math.max(.01,(h-72)/Math.max(1,f.h)));}
  function resetView(){fitted=false;camera={x:.5,y:.5,z:1};renderCamera();}
  // A newly opened/imported unit canvas should not hide its bottom edge
  // behind a shorter desktop viewport. Width-fit remains an explicit action.
  function openCamera(){
    const {w,h}=extents(),f=graphFrame({w,h});
    return graph.artboard&&h>72&&f.h>h-72?{x:(f.x+f.w/2)/w,y:(f.y+f.h/2)/h,z:(h-72)/f.h}:{x:.5,y:.5,z:1};
  }
  function openView(){fitted=false;camera=openCamera();renderCamera();}
  function fitCamera(){
    const {w,h}=extents(),f=graphFrame({w,h});
    return {x:(f.x+f.w/2)/w,y:(f.y+f.h/2)/h,z:Math.max(.01,Math.min(2.5,(w-42)/Math.max(1,f.w),(h-72)/Math.max(1,f.h)))};
  }
  // A canvas-height change keeps a hand-set zoom; a fitted view is refitted.
  function heightView(){
    const same=c=>Math.abs(c.z-camera.z)<1e-6&&Math.abs(c.x-camera.x)<1e-6&&Math.abs(c.y-camera.y)<1e-6;
    const refit=fitted?fit:same(openCamera())?openView:null,kept=camera;
    return ()=>{
      if(refit){refit();return;}
      const {w,h}=extents(),f=graphFrame({w,h}),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
      // Keep the view centred over the board so a shorter canvas never leaves it blank.
      camera={x:clamp(kept.x,f.x/w,(f.x+f.w)/w),y:clamp(kept.y,f.y/h,(f.y+f.h)/h),z:Math.max(minZoom(f,h),Math.min(2.5,kept.z))};renderCamera();
    };
  }
  function zoom(factor,anchor,destination=anchor){
    const {w,h}=extents(),{x,y,z}=camera,nz=Math.max(minZoom(graphFrame({w,h}),h),Math.min(2.5,z*factor));
    const a=anchor||{x:w/2,y:h/2},b=destination||a;
    fitted=false;camera={x:x+(a.x/w-.5)/z-(b.x/w-.5)/nz,y:y+(a.y/h-.5)/z-(b.y/h-.5)/nz,z:nz};
    renderCamera();
  }
  function fit(){fitted=true;camera=fitCamera();renderCamera();}
  const snapTo=(v,axis='x',delta=false)=>{
    if(!snap||!delta&&axis==='y'&&heightUnits()!==undefined&&(v===0||v===100))return v;
    const factor=axis==='y'?yUnits()/100:1;
    return Math.round(v*factor/5)*5/factor;
  };
  const forceKey=scope=>scope.nodes[0].id;
  const forceEnabled=scope=>scope.nodes.some(n=>forceNodes.has(n.id));
  function forceScopes(ids){
    if(!ids)return [graphLayerTopology(graph,activeLayerRef())].filter(Boolean);
    const {resolve}=graphLayerPlan(graph,{all:true}),refs=new Map();
    for(const id of ids){const ref=resolve('node',id);refs.set(layerKey(ref),ref);}
    return [...refs.values()].map(ref=>graphLayerTopology(graph,ref)).filter(Boolean);
  }
  const movedNodeIds=group=>group.map(([node])=>node.id);
  const positionOf=n=>graphPoint(n,graph.nodes.indexOf(n),graph.nodes.length);
  function forcePoint(n,i){
    for(const run of forceRuns.values()){
      const j=run.index.get(n.id);
      if(j!==undefined)return run.preview[j];
    }
    return graphPoint(n,i,graph.nodes.length);
  }
  function setForceMode(scope,enabled){
    finishForce(true,[forceKey(scope)]);
    for(const {id} of scope.nodes)if(enabled)forceNodes.add(id);else forceNodes.delete(id);
    if(enabled)startForce(true,false,[scope.nodes[0].id]);
    inspect();paint();
    ins.querySelector('[data-layer-force]')?.focus({preventScroll:true});
    say(enabled?'Энэ графт Force асаалаа. Зөвхөн өөрийн орой, ирмэг нь байрлалд нөлөөлнө.':
      'Force унтарлаа. Одоогийн байрлалыг хэвээр үлдээлээ.');
  }
  function finishForce(notify=true,keys=[...forceRuns.keys()]){
    const updates=[];
    for(const key of keys){
      const run=forceRuns.get(key);if(!run)continue;
      forceRuns.delete(key);
      const changed=[];
      for(const n of graph.nodes){
        const j=run.index.get(n.id);
        if(j===undefined||isForcePinned(n))continue;
        const old=positionOf(n),at=run.preview[j],x=bounded(at.x),y=boundAxis('y',at.y);
        if(Math.hypot(at.x-old.x,at.y-old.y)>.005&&(x!==old.x||y!==old.y))changed.push([n,x,y]);
      }
      if(changed.length&&run.independent)remember();
      changed.forEach(([n,x,y])=>Object.assign(n,{x,y}));
      updates.push(...changed);
    }
    if(!forceRuns.size){cancelAnimationFrame(forceFrame);forceFrame=0;delete root.dataset.forceRunning;}
    if(notify&&updates.length)commit();else{updateHistory();if(notify&&keys.length)paint();}
  }
  function startForce(independent=false,live=false,ids){
    if(graph.shapesOnly||!forceNodes.size)return;
    const {w,h}=graphFrame();
    for(const scope of forceScopes(ids)){
      if(!forceEnabled(scope))continue;
      // A new vertex joins its active layer's mode. The union of two graph
      // layers remains enabled if either constituent graph was enabled.
      for(const {id} of scope.nodes)forceNodes.add(id);
      const key=forceKey(scope);
      if(forceRuns.has(key)||scope.nodes.length<2||scope.nodes.every(isForcePinned))continue;
      const sim=createLayerForceLayout(graph,scope,w,h,{geometric:independent&&!live&&
        scope.nodes.length<=MAX_GRAPH_NODES&&!scope.nodes.some(isForcePinned)});
      const index=new Map(scope.nodes.map((n,i)=>[n.id,i]));
      forceRuns.set(key,{sim,index,preview:sim.read(),independent,live,steps:0,last:0,tail:0});
    }
    if(forceRuns.size){root.dataset.forceRunning='true';updateHistory();if(!forceFrame)forceFrame=requestAnimationFrame(tickForce);}
  }
  function updateHeldForce(group){
    for(const run of forceRuns.values())if(run.live)for(const [node] of group){
      const j=run.index.get(node.id);if(j!==undefined)run.preview[j]=positionOf(node);
    }
  }
  function tickForce(now){
    forceFrame=0;if(!forceRuns.size||disposed)return;
    const finished=[];let changed=false;
    for(const [key,run] of forceRuns){
      if(now-run.last<26)continue;
      run.last=now;
      if(run.steps<72||run.live){
        const pinned=new Map(),held=run.live?drag?.group:undefined;
        for(const n of graph.nodes)if(run.index.has(n.id)&&(isForcePinned(n)||held?.some(([v])=>v===n)))pinned.set(n.id,positionOf(n));
        const heat=run.live?.82:Math.max(.40,1-run.steps/110);
        run.sim.step(pinned,heat);run.sim.step(pinned,heat);run.steps+=2;
        run.preview=run.sim.read();
      }else{
        if(!run.tail){
          run.origin=run.preview;
          const aim=run.sim.settledTarget();
          if(aim.some((p,i)=>Math.hypot(p.x-run.origin[i].x,p.y-run.origin[i].y)>.01))run.target=aim;
        }
        if(!run.target||run.tail===7){finished.push(key);continue;}
        const t=++run.tail/7,p=t*t*(3-2*t);
        run.preview=run.origin.map(({x,y},i)=>({x:x+(run.target[i].x-x)*p,y:y+(run.target[i].y-y)*p}));
      }
      changed=true;
    }
    if(finished.length)finishForce(true,finished);else if(changed)paint();
    if(forceRuns.size&&!forceFrame)forceFrame=requestAnimationFrame(tickForce);
  }
  function toggleFixed(ids){
    const nodes=graph.nodes.filter(n=>ids.includes(n.id)&&editable('node',n.id));
    if(!nodes.length)return;
    record();const next=!nodes.every(n=>n.fixed===true);
    nodes.forEach(n=>{if(next){Object.assign(n,graphPoint(n,graph.nodes.indexOf(n),graph.nodes.length));n.fixed=true;}else delete n.fixed;});
    inspect();commit();startForce(false,false,ids);
    say(next?'Оройн байрлалыг түгжлээ. Давхар товшиж хөвүүлнэ.':'Оройн байрлалыг хөвүүллээ.');
  }
  function pathAspect(){const {w,h}=graphFrame();return w/h;}
  function objectResizeMode(){
    if(mode!=='select')return null;
    const shape=selectedShape===null?null:graph.shapes?.[selectedShape];
    return resizeMode??(shape?.type==='image'?(shape.lockAspect===false?'free':'aspect'):null);
  }
  function resizeVertexMetrics(n,g,legacy){
    const m={size:[g.size,8,200]};
    if(n.strokeWidth!==undefined)m.strokeWidth=[n.strokeWidth,0,12];
    if(g.form==='rect'||g.form==='frame')m.height=[2*g.ry,8,320];
    if(g.form==='rect')m.radius=[legacy?18:n.radius??0,0,100];
    if(n.labelSize!==undefined)m.labelSize=[n.labelSize,8,96];
    if(n.annotation){
      if(n.annotationSize!==undefined)m.annotationSize=[n.annotationSize,8,96];
      if(n.annotationDx!==undefined)m.annotationDx=[n.annotationDx,0,100];
      if(n.annotationDy!==undefined)m.annotationDy=[n.annotationDy,0,100];
    }
    return m;
  }
  function resizeEdgeMetrics(s){
    const width=s.width??1.6,art=graph.artboard;
    const props={width:[width,1,12],arrowSize:[s.arrowSize??(art?Math.max(8,2.8*width):9),4,36]};
    if(s.label){
      if(s.labelSize!==undefined)props.labelSize=[s.labelSize,8,96];
      if(s.labelDx!==undefined)props.labelDx=[s.labelDx,0,100];
      if(s.labelDy!==undefined)props.labelDy=[s.labelDy,0,100];
    }
    return props;
  }
  function selectGraphLayer(object,verticesOnly){
    const plan=graphLayerPlan(graph),ref=plan.resolve(object.type,memberValue(object));
    const refs=selectableLayerMembers(graph,ref);
    const nodes=new Set(refs.filter(([kind])=>kind==='node').map(([,id])=>id));
    if(!nodes.size)return false;
    clear();activeLayer=ref;
    for(const id of nodes)selectedNodes.add(id);
    if(!verticesOnly)graph.edges.forEach((ends,i)=>{
      if(ends.every(id=>nodes.has(id))&&editable('edge',i))selectedEdges.add(i);
    });
    inspect();paint();return true;
  }
  function selectedResizeGeometry(f=graphFrame(),scaleArtwork=false){
    const indices=selectedShape===null?[...selectedShapes]:[selectedShape];
    const shapes=indices.map(i=>[i,graph.shapes[i]]);
    const pointScale=f.scale??1;
    const nodes=graph.shapesOnly?[]:graph.nodes.flatMap((n,i)=>{
      if(!selectedNodes.has(n.id))return [];
      const at=forcePoint(n,i),legacy=!graph.artboard&&!hasResponsiveNodeGeometry(n);
      const g=legacy?{size:Math.max(36,Math.min(160,7.2*[...short(n.label,14)].length+20)),ry:18,form:'rect'}:nodeGeometry(n);
      return [{id:n.id,node:n,...at,width:g.size,height:g.ry*2,form:g.form,legacy,scaleFields:scaleArtwork?resizeVertexMetrics(n,g,legacy):undefined,
        rx:g.size*pointScale*50/f.w,ry:g.ry*pointScale*100/f.h}];
    });
    const textBounds=[];
    if(scaleArtwork)for(const [i,s] of shapes)if(s.type==='text'){
      const b=scene.querySelector('g[data-shape="'+i+'"]')?.getBBox();
      const rw=Math.max((b?.width??0)/2,(s.size??14)*pointScale/2),rh=Math.max((b?.height??0)/2,(s.size??14)*pointScale/2);
      textBounds.push({x:s.x-rw*100/f.w,y:s.y-rh*100/f.h},{x:s.x+rw*100/f.w,y:s.y+rh*100/f.h});
    }
    // A target length belongs to a whole topology, not to a vertex or an
    // edge. Scale it only when every vertex in its own layer is scaling.
    const selectedIds=new Set(nodes.map(n=>n.id)),forceLengths=[];
    if(scaleArtwork&&selectedIds.size){
      const plan=graphLayerPlan(graph,{all:true});
      const incomplete=new Set(graph.nodes.filter(n=>!selectedIds.has(n.id)).map(n=>layerKey(plan.resolve('node',n.id))));
      const included=new Set(nodes.map(n=>layerKey(plan.resolve('node',n.id))));
      for(const [i,layer] of (graph.layers??[]).entries()){
        const key=layerKey(['layer',i]);
        if(Number.isFinite(layer.forceLength)&&included.has(key)&&!incomplete.has(key))forceLengths.push([i,layer.forceLength]);
      }
    }
    const limits=scaleArtwork?scaleLimits([
      ...forceLengths.map(([,length])=>[length,1,100]),
      ...nodes.flatMap(n=>Object.values(n.scaleFields)),...shapes.flatMap(([,s])=>s.type==='image'?[]:[[s.visualScale??1,.01,100]]),
      ...[...selectedEdges].flatMap(i=>Object.values(resizeEdgeMetrics(graph.edgeStyles?.[i]??{})))
    ]):[0,Infinity];
    const target=makeResizeTarget({shapes,nodes,minHeight:minShapeHeight(),minWidth:graph.artboard?.contentScale??1,aspect:f.w/f.h,
      topology:resizeTopology,scaleArtwork,textBounds,limits});
    return target&&{...target,forceLengths};
  }
  function resizeHint(active){
    return active==='aspect'?'Булангаас чирж харьцааг хадгалан хэмжээг өөрчилнө.':
      'Тал эсвэл булангаас чирж хэмжээг чөлөөтэй өөрчилнө.';
  }
  function activateResize(active){
    resizeMode=active;inspect();paint();
    say(resizeTarget?resizeHint(objectResizeMode()):
      'Дан бичвэрийн үсгийн хэмжээ болон холбоосын үзүүрийг энд өөрчлөхгүй.');
  }
  function updateObjectResize(d,p){
    const q=toGraph(p.x,p.y),dx=(q.x-d.origin.x)*100,dy=(q.y-d.origin.y)*100;
    if(!d.started&&Math.hypot(p.x-d.p.x,p.y-d.p.y)<3)return;
    d.started=true;
    const patch=resizeFromDelta(d.target,d.handle,snapTo(dx,'x',true),snapTo(dy,'y',true),d.aspect);
    const curves=[];
    // Only a resized whole selection (including both vertices) scales an edge.
    // Endpoints remain attached when just one vertex is moved or resized.
    if(!d.target.singleNode)for(const i of selectedEdges){
      const s=d.previous.graph.edgeStyles?.[i],ends=graph.edges[i];
      if(s?.curve&&ends?.every(id=>selectedNodes.has(id))){
        const c=scaleEdgeCurve(s.curve,patch.scaleX,patch.scaleY);if(!validEdgeCurve(c))return;
        curves.push([i,c]);
      }
    }
    graph.edgeStyles=structuredClone(d.previous.graph.edgeStyles??[]);
    if(!Object.hasOwn(d.previous.graph,'edgeStyles'))delete graph.edgeStyles;
    for(const [i,c] of curves)edgeStyle(i).curve=c;
    if(d.target.scaleArtwork&&patch.changed)for(const i of selectedEdges){
      const writes=resizeEdgeMetrics(d.previous.graph.edgeStyles?.[i]??{});
      for(const [key,[v]] of Object.entries(writes))edgeStyle(i)[key]=v*patch.scaleX;
    }
    for(const [i,length] of d.target.forceLengths){
      graph.layers[i].forceLength=patch.changed?Math.min(100,Math.max(1,length*patch.scaleX)):length;
    }
    d.changed=patch.changed;
    for(const [i,shape] of patch.shapes)graph.shapes[i]=shape;
    const nodes=new Map(patch.nodes);
    graph.nodes=graph.nodes.map(n=>nodes.get(n.id)??n);
  }
  function shapePoint(p,control=false){
    const q=toGraph(p.x,p.y);
    const x=snapTo(q.x*100),y=snapTo(q.y*100,'y');
    return control?{x,y}:{x:bounded(x),y:boundAxis('y',y)};
  }
  function addShape(shape){
    if(!canInsertOnLayer())return;
    if((graph.shapes?.length??0)>=MAX_SHAPES){say('Нэг самбарт '+MAX_SHAPES+' хүртэл дүрс нэмнэ.');return;}
    shape=toolOptions.shape(shape,mode);
    record();const owner=layerForInsert('shape');graph.shapes??=[];graph.shapes.push(shape);
    owner?.members.push(['shape',graph.shapes.length-1]);
    choose('select');selectShape(graph.shapes.length-1);commit();
    say(shape.type==='path'&&shape.closed?
      'Зам битүүрлээ. Эхний тулгуур цэгийн бариулыг нэмж эсвэл чирж засаж болно.':
      'Дүрс нэмэгдлээ. Хэмжээ, өнгө, бичгийг Тохиргооноос өөрчилж болно.');
  }
  function appendInsertScene(preset,category){
    if(!canInsertOnLayer())throw Error(status.textContent);
    const f=graphFrame(),view=extents(),center=shapePoint({x:view.w/2,y:view.h/2});
    const dims={diagrams:[80,64],charts:[55,58],table:[48,46],shapes:[28,35],icons:[28,35]};
    let [w,h]=dims[category];
    if(category==='table'){
      // Give large tables as much space as possible without leaving the board.
      w=Math.min(100,Math.max(w,preset.shapes[0].rows[0].length*6));
      h=Math.min(100,Math.max(h,preset.shapes[0].rows.length*5.4));
    }
    if(heightUnits()!==undefined){
      h=readY(h);
      // Fit the complete preset onto short boards. A table can use all the
      // available width for its columns; scale other preset scenes uniformly.
      if(h>100){if(category!=='table')w*=100/h;h=100;}
    }
    if(category==='icons'||category==='shapes'){
      const size=Math.min(f.w*w,f.h*h);
      w=size/f.w;h=size/f.h;
    }
    const clamp=(n,max)=>Math.max(0,Math.min(max,n));
    const taken=[...(graph.shapes??[]).map(objectBox),...graph.nodes.map((n,i)=>{const p=graphPoint(n,i,graph.nodes.length);return {x:p.x-4,y:p.y-4,w:8,h:8};})];
    const spot=freePlacement(taken,{x:clamp(center.x-w/2,100-w),y:clamp(center.y-h/2,100-h),w,h});
    const scene=placeInsertScene(preset,spot);
    const first=graph.shapes?.length??0,base=graph.connectors?.length??0,count=scene.shapes.length+scene.connectors.length;
    if(first+scene.shapes.length>MAX_SHAPES)throw Error('Нэг самбарт 60 хүртэл дүрс нэмж болно.');
    if(base+scene.connectors.length>MAX_CONNECTORS)throw Error('Нэг самбарт 100 хүртэл холбоос нэмж болно.');
    const grouped=count>1,refs=[...scene.shapes.map((_,i)=>['shape',first+i]),...scene.connectors.map((_,i)=>['connector',base+i])];
    const blank=selectedBlankLayer();
    if(graphLayerPlan(graph,{all:true}).stack.length+count-Number(!!blank)>MAX_DRAWING_LAYERS)throw Error('Давхаргын тоо хэтэрсэн.');
    const candidate={...graph,shapes:[...(graph.shapes??[]),...scene.shapes]};
    if(scene.connectors.length)candidate.connectors=[...(graph.connectors??[]),...scene.connectors.map(c=>({...c,from:c.from+first,to:c.to+first}))];
    validate(candidate);choose('select');record();
    const mapping=materializeStudioLayers(graph),slot=blank?graph.layers[mapping.get(layerKey(blank))]:null;
    const rows=documentLayersForScene(graph,refs,slot);
    // record() finishes a possible live layout, so retain its settled vertex
    // data and edit only decoration fields, not an earlier graph snapshot.
    graph={...graph,shapes:candidate.shapes};
    if(candidate.connectors)graph.connectors=candidate.connectors;
    if(grouped){
      const folder=groupGraphLayers(graph,rows);
      if(folder){openFolders.delete(folder);selectLayerFolder(folder);}
    }else selectShape(first);
    commit();say('Самбарт засварлах боломжтой объект нэмлээ.');
  }
  function selectShape(i,anchor=0,pointFocused=false){
    if(!followObject('shape',i))return;
    clear();directAnchor=anchor;pathPointFocused=pointFocused;selectedShape=i;if(multi)setMulti(false);inspect();paint();
  }
  // Explicit placement moves focus from the inspector to the drawing, in
  // particular when the mobile properties panel is below the viewport.
  // Merely selecting a layer/property never scrolls the canvas into view.
  function focusCanvasPlacement(){
    stage.focus({preventScroll:true});
    const r=stage.getBoundingClientRect();
    if(r.top<0||r.bottom>window.innerHeight)
      stage.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  }
  function setPathPlacement(enabled){
    pathPlacement=enabled&&mode==='select'&&graph.shapes?.[selectedShape]?.type==='path';
    inspect();paint();if(pathPlacement){focusCanvasPlacement();say('Замын дагуу шинэ цэг тавих газраа товшино уу.');}
  }
  function insertPathAnchor(pointer,pointerType='mouse'){
    const i=selectedShape,s=graph.shapes?.[i];if(s?.type!=='path')return false;
    if(s.points.length>=MAX_PATH_POINTS){say('Нэг замд 128 хүртэл цэг нэмнэ.');return false;}
    const q=toGraph(pointer.x,pointer.y),aspect=pathAspect(),screenPerY=graphFrame().h*camera.z/100;
    const hit=nearestPathSegment(s,q.x*100,q.y*100,aspect);
    const radius=pointerType==='touch'?16:11;
    if(!hit||hit.distance*screenPerY>radius)return false;
    if(s.points.some(a=>Math.hypot((a.x-hit.point.x)*aspect,a.y-hit.point.y)*screenPerY<6)){
      return false;
    }
    const next=splitPathSegment(s,hit.index,hit.t);if(next===s)return false;
    record();graph.shapes[i]=next;directAnchor=hit.index+1;pathPointFocused=true;pathPlacement=false;
    inspect();commit();say('Замд бариултай цэг нэмлээ.');return true;
  }
  function deleteFocusedPathPoint(){
    const i=selectedShape,s=graph.shapes?.[i];
    if(!pathPointFocused||s?.type!=='path')return false;
    const next=removePathPoint(s,directAnchor);
    if(next===s){say('Зам дор хаяж хоёр цэгтэй байна.');return true;}
    record();graph.shapes[i]=next;directAnchor=Math.min(directAnchor,next.points.length-1);
    inspect();commit();say('Замын цэгийг хаслаа.');return true;
  }
  function defaultShape(type,start){
    const dy=readY(14),end={x:start.x+20<=100?start.x+20:start.x-20,y:start.y+dy<=100?start.y+dy:start.y-dy};
    if(type in dataModes){
      const w=type==='table'?40:42,h=readY(type==='bar'?32:30);
      // Click/keyboard inserts a usable object even at the artboard boundaries.
      start={x:Math.min(start.x,100-w),y:Math.min(start.y,100-h)};
      return newShape(type,start,{x:start.x+w,y:start.y+h},minShapeHeight());
    }
    if(type==='line'||type==='brace')end.y=start.y;
    return newShape(type,start,end,minShapeHeight());
  }
  function removeShape(){
    if(selectedShape===null||!canDeleteEndpoints(new Set(),new Set([selectedShape])))return;
    record();const before=graph,shapes=new Set([selectedShape]),nodes=new Set(),edges=new Set(),connectors=new Set();
    graph=removeDecorationSelection(before,shapes,connectors,remapConnectors);
    remapDeletedGraphGroups(before,graph,{nodes,edges,shapes,connectors});
    pruneVacantGraphLayers(before,graph);activeLayer=null;clear();renderList();inspect();commit();say('Дүрс устгалаа.');
  }
  function moveLayer(direction){
    if(selectedShape===null)return;
    if(!graph.layers){stepLayer({type:'shape',i:selectedShape},direction);return;}
    const neighbor=adjacentLayerShape(selectedShape,direction);
    if(neighbor===undefined)return;
    const i=selectedShape,j=neighbor;
    record();
    [graph.shapes[i],graph.shapes[j]]=[graph.shapes[j],graph.shapes[i]];
    const map=n=>n===i?j:n===j?i:n;
    remapConnectors(graph,map);remapGraphGroups(graph,{shape:map});
    selectShape(j);renderList();commit();
  }
  function adjacentLayerShape(i,direction){
    const {resolve}=graphLayerPlan(graph),key=layerKey(resolve('shape',i));
    const other=graph.shapes.map((_,n)=>n).filter(n=>layerKey(resolve('shape',n))===key);
    return other[other.indexOf(i)+direction];
  }
  function stepLayer(o,dir,{keepSelection=false}={}){
    if(graph.layers){
      const {stack,resolve}=graphLayerPlan(graph,{all:true});
      const ref=['folder','layer','shape','connector','group','graph'].includes(o.type)?[o.type,o.i]:resolve(o.type,memberValue(o));
      const row=ref[0]==='layer'?graph.layers[ref[1]]:null;
      const asBlock=([kind,i])=>kind==='folder'?'folder:'+i:kind==='layer'&&graph.layers[i].folder?'folder:'+graph.layers[i].folder:layerKey([kind,i]);
      const blocks=new Map();
      for(const item of stack){const key=asBlock(item);if(!blocks.has(key))blocks.set(key,[]);blocks.get(key).push(item);}
      const keys=[...blocks.keys()],i=keys.indexOf(asBlock(ref)),j=i+dir;
      if(i<0||j<0||j>=keys.length)return o;
      record();const map=materializeStudioLayers(graph),rows=graph.layers;
      [keys[i],keys[j]]=[keys[j],keys[i]];
      graph.layers=keys.flatMap(key=>blocks.get(key).map(item=>rows[map.get(layerKey(item))]).filter(Boolean));
      const moved=row??rows[map.get(layerKey(ref))];
      activeLayer=moved?['layer',graph.layers.indexOf(moved)]:null;
      chosenLayers.clear();renderList();inspect();commit();
      return ref[0]==='folder'?o:moved&&row?.folder?{type:'folder',i:row.folder}:{type:'layer',i:activeLayer?.[1]};
    }
    const order=shiftedGraphLayers(graph,[o.type,o.i],dir);
    if(!order)return o;
    const neighbor=graphLayerPlan(graph).stack.findIndex(([type,i])=>type===o.type&&i===o.i)+dir;
    const oldNeighbor=graphLayerPlan(graph).stack[neighbor];
    let moved=o;
    record();
    if(!graph.layerOrder&&oldNeighbor?.[0]===o.type&&oldNeighbor[1]===o.i+dir&&['shape','connector'].includes(o.type)){
      // Keep legacy same-kind documents byte-compatible while layering
      // across kinds uses stable graphical references, not array mutation.
      const j=oldNeighbor[1],items=o.type==='shape'?graph.shapes:graph.connectors;
      [items[o.i],items[j]]=[items[j],items[o.i]];
      const map=n=>n===o.i?j:n===j?o.i:n;
      if(o.type==='shape')remapConnectors(graph,map);
      remapGraphGroups(graph,{[o.type]:map});moved={...o,i:j};
    }else graph.layerOrder=order;
    if(!keepSelection)pickLayer(moved,false);
    renderList();inspect();commit();return moved;
  }
  function selectConnector(i){if(!followObject('connector',i))return;clear();selectedConnector=i;if(multi)setMulti(false);inspect();paint();}
  function removeConnector(){
    if(selectedConnector===null)return;
    // Goes through the shared deletion transaction so our connector layer
    // disappears and returns together with its object in Undo.
    const i=selectedConnector;
    selectedConnectors.add(i);
    removeSelected();
  }
  function connectObjects(end){
    const kind=value=>isVertexEndpoint(value)?'node':'shape';
    if(!editable(kind(end),end)||!canInsertOnLayer())return;
    if(firstConnectorEnd===null){firstConnectorEnd=end;say('Төгсгөлийн дүрс эсвэл оройг сонгоно уу.');paint();return;}
    if(firstConnectorEnd===end){say('Өөр дүрс эсвэл орой сонгоно уу.');return;}
    if(isVertexEndpoint(firstConnectorEnd)&&isVertexEndpoint(end)){say('Хоёр оройг холбохдоо «+ Ирмэг» хэрэгслийг ашиглана уу.');return;}
    if(!editable(kind(firstConnectorEnd),firstConnectorEnd))return;
    if((graph.connectors?.length??0)>=MAX_CONNECTORS){say('Нэг самбарт 100 хүртэл холбоос нэмж болно.');return;}
    const from=firstConnectorEnd,plan=graphLayerPlan(graph,{all:true}),a=plan.resolve(kind(from),from),b=plan.resolve(kind(end),end);
    const grouping=layerKey(a)!==layerKey(b);
    record();
    const map=materializeStudioLayers(graph),i=graph.connectors?.length??0;
    const owner=layerForInsert('connector'),j=graph.layers.indexOf(owner);
    owner.members.push(['connector',i]);
    graph.connectors??=[];graph.connectors.push({from,to:end,direction:toolOptions.connectorDirection()});
    const folder=grouping?groupGraphLayers(graph,[map.get(layerKey(a)),map.get(layerKey(b)),j].filter(Number.isInteger)):null;
    choose('select');
    if(folder){openFolders.delete(folder);selectLayerFolder(folder);}
    else selectConnector(i);
    commit();say(folder?'Холбосон объектуудын давхаргыг нэг бүлэгт орууллаа.':'Холбоос нэмэгдлээ.');
  }
  const endpointTitle=end=>isVertexEndpoint(end)?'Орой · '+short(graph.nodes.find(n=>n.id===end)?.label??end,40):shapeTitle(graph.shapes[end],end);
  const connectorTitle=(c,i)=>'Холбоос '+(i+1)+' · '+endpointTitle(c.from)+' '+edgeModes[c.direction??'none'].symbol+' '+endpointTitle(c.to);
  function visibleMembers(i){
    const refs=(groupRefs(graph.groups?.[i])??[]).filter(ref=>editable(...ref));
    return (graph.shapesOnly?refs.filter(([type,id])=>{
      if(type==='shape')return true;
      if(type!=='connector')return false;
      return connectorVisible(graph,graph.connectors[id]);
    }):refs).map(([kind,ref])=>groupMember(kind,ref));
  }
  function activeGroup(){
    if(activeFolder||graphDrill||!graph.groups?.length)return -1;
    const all=(row,i)=>{const objects=visibleMembers(i);return objects.length>0&&total()===objects.length&&objects.every(includes);};
    const typed=graph.groups.findIndex((row,i)=>isGraphObject(row)&&all(row,i));
    return typed===-1?graph.groups.findIndex(all):typed;
  }
  const groupTitle=i=>{
    const row=graph.groups?.[i];
    return isGraphObject(row)?(row.name?'Граф · '+row.name:'Граф '+(i+1)):'Бүлэг '+(i+1);
  };
  function displayMember(o){
    if(o.type==='node')return graph.nodes.find(n=>n.id===o.id).label;
    if(o.type==='edge')return edgeName(o.i);
    if(o.type==='connector')return connectorTitle(graph.connectors[o.i],o.i);
    return shapeTitle(graph.shapes[o.i],o.i);
  }
  let drilledAt=-Infinity;
  function drillMember(index,object){
    drilledAt=performance.now();
    if(!followObject(object.type,memberValue(object)))return;
    if(multi)setMulti(false);
    if(object.type==='shape')selectShape(object.i);
    else if(object.type==='connector')selectConnector(object.i);
    else{clear();sets[object.type].add(keyOf(object));}
    graphDrill={index,object};inspect();paint();
    ins.querySelector('[data-graph-object-back]')?.focus({preventScroll:true});
  }
  function returnToGroup(){
    const {index,object}=graphDrill;
    chooseGroup(index);
    const member=[...ins.querySelectorAll('[data-graph-member]')].find(el=>
      el.dataset.graphMember===object.type&&el.dataset.memberId===String(memberValue(object)));
    if(member){member.closest('details').open=true;member.focus();}
  }
  function addGroupPart(index,kind,value){
    const owning=groupRefs(graph.groups[index])?.find(([type])=>type==='node');
    if(!canInsertOnLayer(owning?'edge':'shape',owning?.[1]))return;
    finishForce();
    const fields={node:'nodes',edge:'edges',shape:'shapes',connector:'connectors'},field=fields[kind];
    const row=graph.groups[index],items=graph[field]??[],ref=kind==='node'?value.id:items.length;
    const members=[...groupRefs(row),[kind,ref]];
    let nextItems=items;
    if(kind==='node'){
      // Adding a vertex changes the implicit radial layout's denominator.
      nextItems=items.map((n,i)=>({...graphPoint(n,i,items.length),...n}));
    }
    const next={...graph,[field]:[...nextItems,value],groups:graph.groups.map((g,i)=>
      i===index?(isGraphObject(g)?{...g,members}:members):g)};
    if(kind==='edge'&&owning){
      const owner=graphLayerPlan(graph,{all:true}).resolve('node',owning[1]);
      const direction=graphLayerEdgeDefault(graph,graphLayerTopology(graph,owner));
      if(direction){next.edgeStyles=[...(graph.edgeStyles??[])];while(next.edgeStyles.length<ref)next.edgeStyles.push({});next.edgeStyles.push({direction});}
    }
    try{validate(next);}catch(error){say(error.message);return;}
    record();const layer=owning&&(kind==='node'||kind==='edge')?layerForInsert('edge',graph,{node:owning[1]}):layerForInsert(kind);
    graph[field]=next[field];graph.groups=next.groups;if(next.edgeStyles!==graph.edgeStyles)graph.edgeStyles=next.edgeStyles;layer?.members.push([kind,ref]);
    renderList();drillMember(index,groupMember(kind,ref));commit();
  }
  function addGroupNode(index){
    const id=nextGraphNodeId(graph.nodes);
    if(id===null){say('Дараагийн оройн дугаар 50 тэмдэгтээс хэтэрсэн тул нэмэх боломжгүй.');return;}
    const anchor=visibleMembers(index).filter(o=>o.type==='node').at(-1);
    const i=graph.nodes.findIndex(n=>n.id===anchor.id),p=graphPoint(graph.nodes[i],i,graph.nodes.length);
    const {style,label}=vertexDefaults(graphLayerPlan(graph,{all:true}).resolve('node',anchor.id));
    addGroupPart(index,'node',{id,label,x:bounded(p.x+(p.x<88?9:-9)),y:boundAxis('y',p.y+(p.y<88?7:-7)),...style});
  }
  function setGroupSelection(i,additive=false){
    const objects=visibleMembers(i);if(!objects.length)return;
    const plan=graphLayerPlan(graph),current=activeLayerRef();
    if(!current||!objects.some(o=>layerKey(plan.resolve(o.type,memberValue(o)))===layerKey(current)))
      followObject(objects[0].type,memberValue(objects[0]));
    if(!additive)clear();
    else if(selectedShape!==null||selectedConnector!==null){
      if(selectedShape!==null)selectedShapes.add(selectedShape);
      if(selectedConnector!==null)selectedConnectors.add(selectedConnector);
      selectedShape=null;selectedConnector=null;
    }
    graphDrill=null;
    const remove=additive&&objects.every(includes);
    for(const o of objects){const set=sets[o.type],key=keyOf(o);if(remove)set.delete(key);else set.add(key);}
  }
  function chooseGroup(i,additive=false){
    setGroupSelection(i,additive);inspect();paint();
  }
  function makeGroup(){
    if(total()<2||activeGroup()!==-1)return;
    const refs=Object.entries(sets).flatMap(([type,values])=>[...values].map(value=>[type,value]));
    const merging=new Set(refs.map(([type,ref])=>groupIndex(graph.groups,groupMember(type,ref),{ordinaryOnly:true})).filter(i=>i!==-1));
    if([...merging].some(i=>visibleMembers(i).length!==groupRefs(graph.groups[i]).length)){
      say('Бүлэглэхийн өмнө бүх объектыг харуулна уу.');return;
    }
    if(refs.length>MAX_GROUP_MEMBERS){say('Нэг бүлэгт 120 хүртэл объект оруулна.');return;}
    const next=(graph.groups??[]).filter((_,i)=>!merging.has(i));
    if(next.length>=MAX_GRAPH_GROUPS){say('Нэг самбарт 60 хүртэл бүлэг нэмнэ.');return;}
    record();
    let j=0;const index=new Map();
    (graph.groups??[]).forEach((_,i)=>{if(!merging.has(i))index.set(i,j++);});
    remapGraphLayers(graph,{group:i=>index.get(i)});
    graph.groups=[...next,refs];setGroupSelection(next.length);
    inspect();commit();say('Сонгосон объектуудыг бүлэглэлээ.');
    ins.querySelector('[data-ungroup]')?.focus({preventScroll:true});
  }
  function ungroup(i){
    if(visibleMembers(i).length!==groupRefs(graph.groups[i]).length){say('Бүлгийг задлахаас өмнө бүх объектыг харуулна уу.');return;}
    record();graph.groups.splice(i,1);if(!graph.groups.length)delete graph.groups;
    remapGraphLayers(graph,{group:j=>j===i?undefined:j>i?j-1:j});
    if(!multi)setMulti(true);
    inspect();commit();say('Бүлгийг задаллаа. Объектууд хэвээр байна.');
    ins.querySelector('[data-group-selection]')?.focus({preventScroll:true});
  }
  function ownTopology(){
    const {resolve}=graphLayerPlan(graph);
    return [...graph.nodes.map(n=>groupMember('node',n.id)),...graph.edges.map((_,i)=>groupMember('edge',i))]
      .filter(o=>resolve(o.type,memberValue(o))[0]==='graph');
  }
  let layerControlsSignature='';
  function updateGraphLayerControls(){
    // Inspect the members, not activeGroup(): a selected topology can also
    // match an old selection group, or coexist with other selected objects.
    const stack=graphLayerPlan(graph).stack,rows=[];
    if(mode==='select'&&!graphDrill&&total()>0)stack.forEach(([type,i],rank)=>{
      const members=type==='graph'?ownTopology():type==='group'?visibleMembers(i):[];
      // All vertices imply the whole topology even if a marquee misses a
      // curved edge or weight label. In shapes-only mode use visible members.
      const vertices=members.filter(item=>item.type==='node');
      const required=vertices.length?vertices:members;
      if(required.length&&required.every(includes)){
        rows.push({type,i,title:layerName([type,i]),
          back:rank>0,front:rank+1<stack.length});
      }
    });
    // Keep buttons under the pointer even when two selected graph layers swap.
    rows.sort((a,b)=>a.type===b.type?a.i-b.i:a.type==='graph'?-1:1);
    const signature=JSON.stringify(rows);
    if(signature===layerControlsSignature)return;
    layerControlsSignature=signature;
    graphLayerControls.hidden=!rows.length;
    graphLayerControls.replaceChildren(...rows.map(({type,i,title,back,front})=>{
      const row=tag('div','gs-graph-layer-actions'),actions=tag('div','gs-tools');
      row.dataset.graphLayerKey=type+':'+i;
      row.setAttribute('role','group');row.setAttribute('aria-label',title);
      for(const [dir,label,enabled] of [[-1,'Давхарга ↓',back],[1,'Давхарга ↑',front]]){
        const arrow=button(label,()=>stepLayer({type,i},dir,{keepSelection:true}));
        arrow.dataset.layerShift=String(dir);arrow.disabled=!enabled;actions.append(arrow);
      }
      row.append(tag('span','gs-graph-layer-name',title),actions);
      return row;
    }));
  }
  function pickLayer(o,additive=multi,event){
    if(o.type==='folder'){selectLayerFolder(o.i);return;}
    if(event&&(event.shiftKey||primaryPointer(event))){
      const current=activeLayerRef(),key=layerKey([o.type,o.i]);
      if(!chosenLayers.size&&current)chosenLayers.add(layerKey(current));
      if(chosenLayers.has(key))chosenLayers.delete(key);else chosenLayers.add(key);
      layers.refresh();return;
    }
    activeFolder=null;chosenLayers.clear();
    activeLayer=[o.type,o.i];
    if(o.type==='layer'){
      if(mode!=='select')choose('select');clear();
      const members=selectableLayerMembers(graph,activeLayer);
      for(const [kind,id] of members)sets[kind].add(id);
      // Reuse the single-object Properties editor when the layer contains one item.
      if(members.length===1&&members[0][0]==='shape')selectShape(members[0][1]);
      else if(members.length===1&&members[0][0]==='connector')selectConnector(members[0][1]);
      else{renderList();inspect();paint();}
      return;
    }
    if(mode!=='select')choose('select');
    if(o.type==='graph'){
      const objects=ownTopology();if(!additive)clear();
      for(const item of objects)sets[item.type].add(keyOf(item));
      inspect();paint();return;
    }
    if(o.type==='group'){chooseGroup(o.i,additive);return;}
    const g=interactionGroup(o);if(g!==-1){chooseGroup(g,additive);return;}
    if(additive)select(o,true);
    else if(o.type==='shape')selectShape(o.i);else selectConnector(o.i);
  }
  const layers=createLayers(layersWindow,{
    graph:()=>graph,layerTitles:()=>layerTitles().titles,active:activeLayerRef,selectAll:selectAllInLayer,editLayer,
    groupAction(run){
      const g=activeGroup();if(g===-1&&total()<2)return null;
      if(run){if(g===-1)makeGroup();else ungroup(g);}
      return g===-1?'group':'ungroup';
    },
    visibleGroup:i=>visibleMembers(i).length>0,groupTitle,compactRows:!!host.closest('.gs-page,.gs-lesson-dialog'),
    activeFolder:()=>activeFolder,openFolders,chosenLayers,discloseFolder,editFolder,
    selected(o){
      if(o.type==='folder')return activeFolder===o.i;
      if(o.type==='layer')return activeLayerRef()?.[0]==='layer'&&activeLayerRef()[1]===o.i;
      if(o.type==='graph'){
        const objects=ownTopology();return !!objects.length&&objects.length===total()&&objects.every(includes);
      }
      return o.type==='group'?activeGroup()===o.i:includes(o)||(o.type==='shape'&&selectedShape===o.i)||(o.type==='connector'&&selectedConnector===o.i);
    },
    pick:pickLayer,renameRow:renameLayerRow,moveRow:dragLayerRow
  });
  // Keep Layers and Properties usable together. Panel navigation only changes
  // disclosure, scroll and focus, never the document or its selection.
  const layerPanel=layersWindow.querySelector('.gs-layers'),layerSummary=layerPanel.querySelector('summary');
  layerSummary.id=aside.id+'-layers-title';layersWindow.setAttribute('aria-labelledby',layerSummary.id);
  layersWindow.id=aside.id+'-layer-pane';
  propertiesWindow.id=aside.id+'-properties';propertiesWindow.setAttribute('aria-labelledby',inspectorTitle.id);
  const dockHandle=button('',null,'gs-layer-dock-handle');
  dockHandle.append(svg('svg',{width:12,height:12,viewBox:'0 0 16 16','aria-hidden':'true'}));
  for(const x of [5,11])for(const y of [3,8,13])dockHandle.firstChild.append(svg('circle',{cx:x,cy:y,r:1.15,fill:'currentColor'}));
  const dockBar=tag('div','gs-layer-dock-bar');dockBar.append(dockHandle);layersWindow.prepend(dockBar);
  const stopLayerDock=installLayerDock(grid,aside,layersWindow,dockHandle);
  const stopPaneSplitter=installPaneSplitter(aside,layersWindow,propertiesWindow,splitter);
  layerPanel.open=!smallInspector.matches;
  const panelLinks=tag('div','gs-view-group gs-panel-links');
  const showLayers=button('Давхарга',()=>focusPanel('layers'));
  const showProperties=button('Шинж чанар',()=>focusPanel('properties'));
  layerPanel.id=aside.id+'-layers';
  showLayers.setAttribute('aria-controls',layerPanel.id);
  showProperties.setAttribute('aria-controls',propertiesWindow.id);
  panelLinks.append(showLayers,showProperties);toolOptions.bar.after(panelLinks);
  inspectorTitle.tabIndex=-1;
  const panelHint='Самбар хооронд шилжих (F6 / Shift+F6 эсвэл Alt / ⌥ + [ / ])';
  for(const control of [showLayers,showProperties,layerSummary]){
    control.title=panelHint;
    control.setAttribute('aria-keyshortcuts','F6 Shift+F6 Alt+[ Alt+]');
  }
  function focusPanel(target){
    if(target==='tools'){buttons.select.focus();return;}
    if(target==='canvas'){stage.focus();return;}
    inspectorOverride=true;updateInspector();
    if(target==='layers'){
      layerPanel.open=true;layers.refresh();layerSummary.focus();
    }else{
      inspectorTitle.focus();
      inspectorTitle.scrollIntoView({block:'nearest'});
    }
  }
  const quickLayers=button('Давхарга',()=>{
    if(layerPanel.open){layerPanel.open=false;quickLayers.focus({preventScroll:true});}
    else focusPanel('layers');
  },'gs-mobile-layers');
  actionIcon(quickLayers,'layers');
  quickLayers.setAttribute('aria-label','Давхарга');quickLayers.title='Давхарга';
  quickLayers.setAttribute('aria-controls',layerPanel.id);
  function syncQuickLayers(){quickLayers.setAttribute('aria-expanded',String(layerPanel.open));}
  layerPanel.addEventListener('toggle',syncQuickLayers);syncQuickLayers();inspectorHeader.append(quickLayers);
  const panelOrder=['tools','canvas','layers','properties'];
  root.addEventListener('keydown',e=>{
    const offset=panelKeyStep(e);
    if(!offset||drag||root.querySelector('dialog[open]'))return;
    const current=bar.contains(e.target)||toolOptions.bar.contains(e.target)?'tools':layersWindow.contains(e.target)?'layers':
      aside.contains(e.target)?'properties':'canvas';
    e.preventDefault();
    focusPanel(panelOrder[(panelOrder.indexOf(current)+offset+panelOrder.length)%panelOrder.length]);
  });
  function setShapesOnly(value){
    if(graph.shapesOnly===value)return;
    record();
    if(value){
      graph.shapesOnly=true;
      selectedNodes.clear();selectedEdges.clear();
      if(isVertexEndpoint(firstConnectorEnd))firstConnectorEnd=null;
      if(selectedConnector!==null&&!connectorVisible(graph,graph.connectors[selectedConnector]))selectedConnector=null;
      for(const i of selectedConnectors)if(!connectorVisible(graph,graph.connectors[i]))selectedConnectors.delete(i);
      if(mode==='node'||mode==='edge')choose('select');
    }else delete graph.shapesOnly;
    renderList();inspect();commit();
    say(value?'Зөвхөн дүрс харагдана. Орой, ирмэг хадгалагдсан хэвээр.':'Орой, ирмэг дахин харагдана.');
  }
  function addAtView(x,y){
    if(x<-.008||y<-.008||x>1.008||y>1.008){say(heightUnits()===undefined?'Хүрээ дотор дарж орой нэмнэ үү (X, Y: 0–100).':'Орой нэмэхийн тулд самбарын хүрээ дотор дарна уу.');return;}
    newNode(snapTo(bounded(x*100)),snapTo(boundAxis('y',y*100),'y'));
  }
  function newNode(x,y) {
    if(!canInsertOnLayer('node'))return;
    if(graph.nodes.length>=maxGraphNodes(graph)){say(graph.artboard?'Самбарт 64 хүртэл орой нэмж болно.':'Нэг графд 32 хүртэл орой нэмж болно.');return;}
    const id=nextGraphNodeId(graph.nodes);
    if(id===null){say('Дараагийн оройн дугаар 50 тэмдэгтээс хэтэрсэн тул нэмэх боломжгүй.');return;}
    record();if(hasNeutralDrawingPlaceholder(graph)){graph.nodes=[];delete graph.shapesOnly;}
    const {style,label}=vertexDefaults(),owner=layerForInsert('node');
    graph.nodes.push({id,label,x:bounded(x),y:boundAxis('y',y),...style});
    if(owner.indexBase===undefined)owner.indexBase=owner.members.some(([kind])=>kind==='node')?
      graphLayerTopology(graph,activeLayer)?.base??1:1;
    owner.members.push(['node',id]);
    if(graph.shapesOnly&&graph.nodes.length===1)delete graph.shapesOnly;
    select({type:'node',id});renderList();commit();startForce(false);say('Орой '+id+' нэмэгдлээ.');
  }
  function connect(id) {
    if(!editable('node',id))return;
    if(first===null){finishForce();first=id;say('Эхний орой: '+id+'. Одоо төгсгөлийн оройг сонгоно уу.');paint();return;}
    if(!canInsertOnLayer('edge',first))return;
    if(graph.edges.length>=100){first=null;paint();say('Нэг графд 100 хүртэл ирмэг нэмж болно.');return;}
    const {resolve}=graphLayerPlan(graph,{all:true}),from=first,refs=[resolve('node',from),resolve('node',id)];
    const initial=graphLayerTopology(graph,refs[0]),crosses=layerKey(refs[0])!==layerKey(refs[1]),base=initial?.base??1;
    if(crosses&&!refs.every(ref=>isLayerEditable(graph,ref)))return;
    // Joining layers renumbers numeric labels. Reject collisions between
    // custom labels before touching either layer or recording undo history.
    if(crosses&&graphLayerTopology(graph,refs[1]).nodes.some(n=>
      !numericVertexLabel(n.label)&&hasVertexLabel(initial.nodes.filter(v=>!numericVertexLabel(v.label)),n.label))){
      first=null;paint();say(duplicateLabel());return;
    }
    const inheritedEdgeDirection=graphLayerEdgeDefault(graph,initial);
    record();
    const mapping=materializeStudioLayers(graph),rows=refs.map(ref=>mapping.get(layerKey(ref)));
    const layerIndex=mergeTopologyLayers(graph,rows[0],rows[1]);
    if(layerIndex===null)return;
    const layer=graph.layers[layerIndex];first=null;
    activeLayer=['layer',layerIndex];
    const i=graph.edges.length;graph.edges.push([from,id]);layer.members.push(['edge',i]);
    const direction=toolOptions.edgeDirection()||inheritedEdgeDirection;if(direction)edgeStyle(i).direction=direction;
    if(crosses){
      setGraphLayerIndex(graph,layerIndex,base);setKey(layer,'forceLength',initial?.forceLength);
      // Join the old compound graph records as well, if they belong solely
      // to the merged layer. Generic selection groups are untouched.
      const nodes=new Set(layer.members.filter(([k])=>k==='node').map(([,v])=>v));
      const parts=(graph.groups??[]).filter(g=>isGraphObject(g)&&g.members.some(([k,v])=>k==='node'&&nodes.has(v)));
      if(parts.length&&parts.every(g=>g.members.every(([k,v])=>k!=='node'||nodes.has(v)))){
        const members=new Map(layer.members.map(ref=>[layerKey(ref),ref]));
        for(const part of parts)for(const ref of part.members)members.set(layerKey(ref),ref);
        graph.groups=(graph.groups??[]).filter(row=>!parts.includes(row));
        graph.groups.push({kind:'graph',name:layer.name,members:[...members.values()]});
      }
    }else{
      const owning=groupIndex(graph.groups,{type:'node',id:from});
      if(owning!==-1&&isGraphObject(graph.groups[owning])&&groupIndex(graph.groups,{type:'node',id})===owning)
        graph.groups[owning].members.push(['edge',i]);
    }
    select({type:'edge',i});renderList();commit();startForce(false);
    const label=from+' '+edgeMode(graph,i).symbol+' '+id;
    say(crosses?siteText(`Графын хоёр давхаргыг нэгтгэж, ${label} ирмэг нэмлээ.`,`Merged two graph layers and added ${label}.`):
      siteText(`${label} ирмэг нэмэгдлээ.`,`Added edge ${label}.`));
  }
  function canDeleteEndpoints(nodes,shapes){
    if(!graph.layers)return true;
    const removed=end=>typeof end==='string'?nodes.has(end):shapes.has(end);
    if(graph.edges.some((e,i)=>e.some(removed)&&!editable('edge',i))||
       graph.connectors?.some((c,i)=>(removed(c.from)||removed(c.to))&&!editable('connector',i))){
      say('Устгахын тулд холбогдсон давхаргыг харуулж, түгжээг тайлна уу.');return false;
    }
    return true;
  }
  function removeSelected(removeLayerIndex=null,allowEmpty=false,fromTopology=null){
    if(!total()&&!allowEmpty)return false;
    finishForce();
    const compacted=selectedNodes.size>0,affected=new Set();
    if(forceNodes.size){
      const touched=[...selectedNodes,...[...selectedEdges].flatMap(i=>graph.edges[i])];
      for(const scope of forceScopes(touched))for(const {id} of scope.nodes)affected.add(id);
    }
    const hasDecorations=!!(selectedShapes.size||selectedConnectors.size);
    if(!canDeleteEndpoints(selectedNodes,selectedShapes))return false;
    const decorated=removeDecorationSelection(graph,selectedShapes,selectedConnectors,remapConnectors);
    let next=removeGraphItems(decorated,selectedNodes,selectedEdges,{compactIds:!fromTopology});
    if(next===graph&&!allowEmpty)return false;
    // Numeric ID compaction would change labels/endpoints on protected layers.
    if(compacted&&graph.layers){
      const changed=new Set(graph.nodes.filter(n=>!selectedNodes.has(n.id)).flatMap((n,i)=>
        next.nodes[i].id===n.id?[]:[n.id]));
      if([...changed].some(id=>!editable('node',id))||
         graph.edges.some((e,i)=>e.some(id=>changed.has(id))&&!editable('edge',i))||
         graph.connectors?.some((c,i)=>(changed.has(c.from)||changed.has(c.to))&&!editable('connector',i))){
        say('Устгахын тулд холбогдсон давхаргыг харуулж, түгжээг тайлна уу.');return;
      }
    }
    record();
    if(next===graph)next=clone(next);
    remapDeletedGraphGroups(graph,next,{nodes:selectedNodes,edges:selectedEdges,shapes:selectedShapes,connectors:selectedConnectors});
    pruneVacantGraphLayers(graph,next,removeLayerIndex);
    if(compacted&&!fromTopology&&next.layers)for(const [i,row] of next.layers.entries())if(row.indexBase!==undefined)setGraphLayerIndex(next,i,row.indexBase);
    const remaining=graph.nodes.filter(n=>!selectedNodes.has(n.id));
    forceNodes=new Set(remaining.flatMap(({id},i)=>forceNodes.has(id)?[next.nodes[i].id]:[]));
    const affectedIds=remaining.flatMap(({id},i)=>affected.has(id)?[next.nodes[i].id]:[]);
    let survivor=null;
    if(fromTopology){
      survivor=fromTopology.keep.find(id=>remaining.some(n=>n.id===id));
      if(compacted&&survivor!==undefined){
        // Reindex only this topology; other layers keep their IDs and labels.
        const ref=graphLayerPlan(next,{all:true}).resolve('node',survivor);
        const i=materializeStudioLayers(next).get(layerKey(ref));
        setGraphLayerIndex(next,i,fromTopology.base);
      }
    }
    graph=next;activeLayer=null;first=null;firstConnectorEnd=null;clear();
    if(survivor!=null&&followObject('node',survivor))selectedNodes.add(survivor);
    renderList();inspect();commit();startForce(false,false,affectedIds);
    if(fromTopology){say('Жагсаалтаас сонгосон мөрийг устгалаа. Буцаах боломжтой.');return true;}
    if(allowEmpty){say('Давхаргыг устгалаа. Буцаах товчоор сэргээж болно.');return true;}
    say(compacted&&graph.nodes.length?'Устгалаа. Үлдсэн оройг 1–'+graph.nodes.length+' хүртэл дугаарлалаа.':hasDecorations?'Сонгосон объектуудыг устгалаа.':'Устгалаа. Буцаах товчоор сэргээж болно.');return true;
  }
  function select(s,additive=false){
    const folder=s&&folderOf(s);if(folder&&!openFolders.has(folder)){selectLayerFolder(folder);return;}
    if(s&&!followObject(s.type,memberValue(s)))return;
    const current=s&&isDrilled(s)&&!additive?graphDrill:null;
    const g=s&&!current&&!additive?interactionGroup(s):-1;
    if(g!==-1){chooseGroup(g,additive);return;}
    if(!s||!additive)clear();
    graphDrill=current;
    if(s)toggle(s);
    inspect();paint();
  }
  function renderList(){
    list.replaceChildren(tag('legend','','Элемент сонгох'));
    if(!multi)return;
    const choice=(s,name)=>{
      if(!editable(s.type,memberValue(s)))return;
      const label=tag('label','gs-check'),box=tag('input');
      box.type='checkbox';box.dataset.selectionKey=pickValue(s);box.checked=includes(s);
      box.onchange=()=>select(s,true);label.append(box,tag('span','',name));list.append(label);
    };
    if(!graph.shapesOnly)for(const n of graph.nodes)choice({type:'node',id:n.id},nodeTitle(n,40));
    if(!graph.shapesOnly)graph.edges.forEach((_,i)=>choice({type:'edge',i},'Ирмэг '+(i+1)+' · '+edgeName(i)));
    graph.shapes?.forEach((s,i)=>choice({type:'shape',i},shapeTitle(s,i)));
    graph.connectors?.forEach((c,i)=>{if(connectorVisible(graph,c))choice({type:'connector',i},connectorTitle(c,i));});
  }
  function moveGroup(items,dx,dy){
    if(!items.length)return;
    for(const axis of ['x','y']){
      const values=items.map(([,p])=>p[axis]);
      const shift=Math.max(-Math.min(...values), Math.min(100-Math.max(...values),axis==='x'?dx:dy));
      items.forEach(([n,p])=>n[axis]=boundAxis(axis,p[axis]+shift));
    }
  }
  function groupPoints(){return graph.nodes.flatMap((n,i)=>selectedNodes.has(n.id)?[[n,graphPoint(n,i,graph.nodes.length)]]:[]);}
  function selectAllInLayer(){
    const members=selectableLayerMembers(graph,activeLayerRef());
    if(mode!=='select')choose('select');
    clear();
    for(const [kind,ref] of members)sets[kind].add(ref);
    setMulti(members.length>1);
    say(members.length?selection.textContent:'Энэ давхаргад сонгох объект алга.');
    stage.focus({preventScroll:true});
  }
  // Endpoints are named by the vertex text shown on the canvas, not internal IDs.
  function vertexName(id){const n=graph.nodes.find(v=>v.id===id);return n?short(n.label||id,16):id;}
  function edgeName(i){return graph.edges[i].map(vertexName).join(' '+edgeMode(graph,i).symbol+' ');}
  function edgeStyle(i){graph.edgeStyles??=[];while(graph.edgeStyles.length<=i)graph.edgeStyles.push({});return graph.edgeStyles[i];}
  const groupShapes=()=>[...selectedShapes].map(i=>[i,clone(graph.shapes[i])]);
  function moveSelectedObjects(nodes,shapes,dx,dy){
    for(const [i,next] of moveSelection(nodes,shapes,dx,dy,translateShape,boundAxis))graph.shapes[i]=next;
  }
  let readCoordinates=()=>{};
  function coordinateFields(nodes,parent=ins){
    const height=yUnits(),full=heightUnits()!==undefined;
    const box=tag('div','gs-coordinates'),hint=tag('small','gs-muted',full?'Координат: X 0–100, Y 0–'+height+'.':'Координат: X, Y тус бүр 0–100.');parent.append(box,hint);
    const controls={},display=(axis,n)=>axis==='y'?yLabel(n):bounded(n);
    for(const axis of ['x','y']){
      const title=axis.toUpperCase(),label=tag('label','gs-field',title);
      const value=tag(nodes.length===1?'input':'output');label.append(value);box.append(label);controls[axis]=value;
      if(nodes.length!==1){value.setAttribute('aria-label',title+' хүрээ');continue;}
      const max=axis==='y'?height:100;
      value.type='number';value.min=0;value.max=max;value.step=.01;value.inputMode='decimal';
      value.oninput=()=>{
        const n=nodes[0],old=n[axis],v=value.valueAsNumber;
        if(!value.isConnected||!selectedNodes.has(n.id))return;
        if(!Number.isFinite(v)||v<0||v>max){paint();return;}
        try{n[axis]=boundAxis(axis,axis==='y'?readY(v):v);paint();}
        finally{setKey(n,axis,old);}
      };
      value.onkeydown=e=>{
        if(e.isComposing)return;
        if(e.key==='Escape'){
          e.stopPropagation();e.preventDefault();
          value.value=display(axis,forcePoint(nodes[0],graph.nodes.indexOf(nodes[0]))[axis]);paint();
        }else if(e.key==='Enter')value.blur();
      };
      value.onchange=()=>{
        if(!value.isConnected||!selectedNodes.has(nodes[0].id))return;
        const n=nodes[0],p=forcePoint(n,graph.nodes.indexOf(n)),v=value.valueAsNumber;
        if(!Number.isFinite(v)||v<0||v>max){value.value=display(axis,p[axis]);say(max===100?'Координатыг 0–100 хооронд оруулна уу.':'Y координатыг 0–'+max+' хооронд оруулна уу.');return;}
        const normalized=boundAxis(axis,axis==='y'?readY(v):v);
        if(display(axis,normalized)===display(axis,p[axis])){value.value=display(axis,p[axis]);return;}
        record();n[axis]=normalized;value.value=display(axis,normalized);
        commit();startForce(false);
      };
    }
    readCoordinates=()=>{
      const positions=nodes.map(n=>forcePoint(n,graph.nodes.indexOf(n)));
      for(const axis of ['x','y']){
        const control=controls[axis],vals=positions.map(p=>display(axis,p[axis]));
        if(nodes.length===1){if(document.activeElement!==control)control.value=vals[0];}
        else {const lo=Math.min(...vals),hi=Math.max(...vals);control.value=lo===hi?String(lo):lo+' – '+hi;}
      }
    };
  }
  const expandedInspector=new Set(),closedGroups=new Set();
  const previousVertexPaint=new WeakMap(),knownMultiSections=new Set();
  function appendGraphListEdges(scope,{weights,additions},editor){
    if(!additions.length||drag)return false;
    const maxIndex=Math.max(...additions.flatMap(({u,v})=>[u,v]));
    const missing=Math.max(0,maxIndex-(scope.base+scope.nodes.length-1));
    if(graph.nodes.length+missing>maxGraphNodes(graph)||graph.edges.length+additions.length>100){
      say('Орой эсвэл ирмэгийн тоо самбарын багтаамжаас хэтэрлээ.');return false;
    }
    finishForce();
    const next=clone(graph),map=materializeStudioLayers(next),i=map.get(layerKey(scope.ref));
    if(!Number.isInteger(i)||!isLayerEditable(next,['layer',i]))return false;
    const row=next.layers[i],style=vertexDefaults(scope.ref).style,ordered=scope.nodes.map(n=>n.id);
    row.indexBase=scope.base;
    const owner=groupIndex(next.groups,{type:'node',id:ordered[0]});
    const group=next.groups?.[owner],supports=owner!==-1&&isGraphObject(group)&&
      ordered.every(id=>group.members.some(([kind,v])=>kind==='node'&&v===id));
    const refs=()=>{
      const slots=[];
      for(let y=12;y<=90;y+=13)for(let x=10;x<=90;x+=13)slots.push({x,y});
      const current=next.nodes.map((n,j)=>graphPoint(n,j,next.nodes.length));const ratio=yUnits()/100;
      const distance=q=>current.reduce((min,p)=>Math.min(min,Math.hypot(q.x-p.x,(q.y-p.y)*ratio)),Infinity);
      return slots.reduce((best,q)=>distance(q)>distance(best)?q:best);
    };
    for(let k=0;k<missing;k++){
      const id=nextGraphNodeId(next.nodes);if(id===null)return false;
      next.nodes.push({id,label:nextVertexLabel(next.nodes.filter(n=>ordered.includes(n.id)),scope.base+ordered.length),...refs(),...style});
      ordered.push(id);const member=['node',id];row.members.push(member);if(supports)group.members.push(member);
    }
    const assign=(j,label)=>{
      if(!label&&!next.edgeStyles?.[j]?.label)return;
      next.edgeStyles??=[];while(next.edgeStyles.length<=j)next.edgeStyles.push({});
      if(label)next.edgeStyles[j].label=label;else delete next.edgeStyles[j].label;
    };
    scope.edges.forEach((item,j)=>assign(item.i,weights[j]));
    const direction=graphLayerEdgeDefault(graph,scope);
    for(const {u,v,label} of additions){
      const j=next.edges.length;next.edges.push([ordered[u-scope.base],ordered[v-scope.base]]);
      assign(j,label);
      if(direction){next.edgeStyles??=[];while(next.edgeStyles.length<=j)next.edgeStyles.push({});next.edgeStyles[j].direction=direction;}
      const ref=['edge',j];row.members.push(ref);if(supports)group.members.push(ref);
    }
    try{validate(next);}catch(error){say(error.message);return false;}
    const focused=document.activeElement===editor,{value,selectionStart,selectionEnd,selectionDirection,scrollTop}=editor;
    record();graph=next;activeLayer=['layer',i];renderList();inspect();commit();startForce(false);
    if(focused){
      const box=ins.querySelector('[data-topology-list="edges"]');
      if(box){
        // Match the freshly parsed topology, but keep the user's formatting
        // and its trailing newline so more edges can be entered continuously.
        box.value=value;box.focus({preventScroll:true});
        box.setSelectionRange(selectionStart,selectionEnd,selectionDirection);
        box.scrollTop=scrollTop;
      }
    }
    say('Жагсаалтаас шинэ орой, ирмэг нэмлээ.');return true;
  }
  function deleteGraphListRows(scope,kind,rows,editor){
    if(drag)return false;
    const focused=document.activeElement===editor,activeTop=propertiesWindow.scrollTop,inner=editor.scrollTop;
    const currentRow=editor.value.slice(0,editor.selectionStart).split('\n').filter(s=>s.trim()).length;
    const saved=Object.entries(sets).map(([key,items])=>[key,[...items]]);
    const keep=[...selectedNodes,...scope.nodes.map(n=>n.id)].filter(id=>scope.ids.has(id));
    for(const items of Object.values(sets))items.clear();
    for(const id of rows)sets[kind==='vertices'?'node':'edge'].add(id);
    const deleted=removeSelected(null,false,{keep,base:scope.base});
    if(!deleted){
      for(const [key,items] of saved)for(const id of items)sets[key].add(id);
      return false;
    }
    const box=ins.querySelector('[data-topology-list="'+kind+'"]');
    if(focused&&box){
      box.focus({preventScroll:true});
      const lines=box.value.split('\n'),caret=lines.slice(0,currentRow).reduce((n,line)=>n+line.length+1,0);
      box.setSelectionRange(caret,caret);box.scrollTop=inner;
      propertiesWindow.scrollTop=activeTop;
      box.dataset.documentDeletion='';
    }else if(focused)stage.focus({preventScroll:true});
    return true;
  }
  function inspectedTopology(){
    if((!selectedNodes.size&&!selectedEdges.size)||selectedShape!==null||selectedConnector!==null||activeFolder)return null;
    const scope=graphLayerTopology(graph,activeLayerRef());
    return scope&&(scope.nodes.some(n=>selectedNodes.has(n.id))||scope.edges.some(({i})=>selectedEdges.has(i)))?scope:null;
  }
  function showGraphTopology(scope){
    if(!scope)return;
    const {ref}=scope,canEdit=scope.nodes.every(n=>editable('node',n.id))&&scope.edges.every(({i})=>editable('edge',i));
    const area=tag('div','gs-graph-topology');
    const panel=tag('details','gs-properties gs-topology-panel');
    panel.dataset.graphTopology='';panel.dataset.properties=total()===1?'topology':'graph-layer-topology';
    panel.open=expandedInspector.has(panel.dataset.properties)||(total()!==1&&!propertiesWindow.hasAttribute('data-multi-vertices'));
    const heading=tag('summary','gs-property-summary');
    const tally=tag('span','gs-property-count',scope.nodes.length+' · '+scope.edges.length);
    tally.setAttribute('aria-label',siteText(scope.nodes.length+' орой, '+scope.edges.length+' ирмэг',scope.nodes.length+' vertices and '+scope.edges.length+' edges'));
    heading.append(tag('span','','Графын орой, ирмэг'),tally);
    panel.append(heading,area);
    const forceRow=tag('div','gs-tools gs-layer-force-controls');
    const force=button('Force',()=>{if(!drag)setForceMode(scope,!forceEnabled(scope));});
    force.dataset.layerForce='';force.setAttribute('aria-pressed',String(forceEnabled(scope)));
    force.title='Зөвхөн энэ графт Force ашиглана. Оройг давхар товшиж түгжих эсвэл хөвүүлнэ.';
    force.disabled=!canEdit||!!graph.shapesOnly;forceRow.append(propertyIcon(force,'force','Force'));
    const pinned=scope.nodes.filter(n=>n.fixed&&editable('node',n.id));
    if(pinned.length){
      const release=button('Энэ графын түгжээтэй оройг суллах',()=>{
        if(drag)return;
        record();pinned.forEach(n=>delete n.fixed);inspect();commit();
        startForce(false,false,scope.nodes.map(n=>n.id));
        ins.querySelector('[data-layer-force]')?.focus({preventScroll:true});
      });
      forceRow.append(propertyIcon(release,'unlock'));
    }
    area.append(forceRow);
    const forceLength=tag('input'),lengthName='Force ирмэгийн зорилтот урт (нэгж)';
    forceLength.type='number';forceLength.min='1';forceLength.max='100';forceLength.step='any';
    forceLength.value=scope.forceLength??'';forceLength.dataset.forceEdgeLength='';
    forceLength.placeholder='Автомат';forceLength.disabled=!canEdit;
    forceLength.setAttribute('aria-label',lengthName);
    forceLength.onchange=()=>{
      const value=forceLength.value===''&&!forceLength.validity.badInput?undefined:forceLength.valueAsNumber;
      if(drag||!forceLength.validity.valid||value!==undefined&&!Number.isFinite(value)){
        forceLength.value=scope.forceLength??'';return;
      }
      if(value===scope.forceLength)return;
      record(forceLength);const row=authorLayers(ref);
      if(!row)return;
      setKey(row,'forceLength',value);inspect();commit();startForce(false,false,[scope.nodes[0].id]);
      ins.querySelector('[data-force-edge-length]')?.focus({preventScroll:true});
    };
    const lengthField=tag('label','gs-field',lengthName);lengthField.append(forceLength);area.append(lengthField);
    const wrap=tag('label','gs-field','Оройн дугаарлалт'),base=tag('select');
    base.setAttribute('aria-label','Оройн дугаарлалт');base.dataset.layerIndexBase='';
    base.add(new Option('1-ээс эхлэх','1'));base.add(new Option('0-ээс эхлэх','0'));base.value=String(scope.base);
    base.onchange=()=>{
      const candidate=Number(base.value);if(candidate===scope.base||drag)return;
      record();const target=authorLayers(ref);
      if(!target||!setGraphLayerIndex(graph,activeLayer[1],candidate))return;
      renderList();inspect();commit();ins.querySelector('[data-layer-index-base]')?.focus({preventScroll:true});
    };
    base.disabled=!canEdit;
    wrap.append(base);area.append(wrap);
    const directionLabel='Графын ирмэгүүдийн чиглэл',directionRow=tag('label','gs-field',directionLabel),dir=tag('select');
    dir.dataset.layerDirection='';dir.setAttribute('aria-label',directionLabel);
    const currentDirection=graphLayerDirection(graph,scope);
    if(currentDirection==='mixed'){const mixed=new Option('Холимог','mixed');mixed.disabled=true;dir.add(mixed);}
    dir.add(new Option('Чиглэлгүй граф','undirected'));dir.add(new Option('Чиглэлтэй граф','directed'));
    dir.value=currentDirection;dir.disabled=!canEdit||!scope.edges.length;
    dir.onchange=()=>{
      if(drag||!canEdit||dir.value===currentDirection)return;
      const desired=dir.value;
      record();
      if(!setGraphLayerDirection(graph,scope,desired))return;
      renderList();inspect();commit();ins.querySelector('[data-layer-direction]')?.focus({preventScroll:true});
    };
    directionRow.append(dir);area.append(directionRow);
    for(const [kind,title,value] of [['vertices','Орой (дугаар, утга)',scope.nodeText],['edges','Ирмэг (эхлэл, төгсгөл, жин)',scope.edgeText]]){
      const label=tag('label','gs-field',title),editor=tag('textarea','gs-topology-lines');
      const isNode=kind==='vertices',draftKey=JSON.stringify([documentGeneration,scope.nodes[0].id]);
      const draft=isNode?null:edgeDrafts.get(draftKey);
      const feedback=tag('small','gs-topology-feedback');
      feedback.id='gs-edge-list-validation-'+serial;
      feedback.setAttribute('role','status');
      feedback.setAttribute('data-site-no-translate','');
      feedback.style.color='var(--gs-danger)';
      feedback.hidden=true;
      editor.value=draft?.value??value;editor.rows=Math.max(2,Math.min(6,editor.value.split('\n').length));
      editor.maxLength=13000;editor.readOnly=!canEdit;
      function showEdgeError(error){
        edgeDrafts.set(draftKey,{value:editor.value,error});
        editor.setAttribute('aria-invalid','true');
        editor.setAttribute('aria-describedby',feedback.id);
        const messages={
          indices:['Эхлэл ба төгсгөл нь бүхэл тоон дугаар байх ёстой.','Both endpoints must be integer vertex numbers.'],
          range:[`Оройн дугаар ${scope.base}–${scope.base+maxGraphNodes(graph)-1} хооронд байна.`,`Vertex numbers must be between ${scope.base} and ${scope.base+maxGraphNodes(graph)-1}.`],
          weight:['Жин эсвэл шошго 100 тэмдэгтээс хэтрэхгүй байна.','A weight or label cannot exceed 100 characters.'],
          changed:['Одоо байгаа ирмэгийн дугааруудыг хэвээр үлдээнэ үү.','Keep the endpoint numbers of existing edges.'],
          missing:['Одоо байгаа мөрүүдийг сэргээх эсвэл устгах мөрөө бүтнээр сонгоно уу.','Restore existing rows or select the entire row to delete it.'],
          unavailable:['Энэ ирмэгийг нэмэх боломжгүй. Самбарын багтаамж, давхаргын түгжээг шалгана уу.','Cannot add this edge. Check canvas limits and whether the layer is locked.'],
        };
        const tip=siteText('Жишээ:', 'Example:')+` ${scope.base} ${scope.base+1} 77.`;
        const row=error.row?siteText('Мөр '+error.row+': ', 'Line '+error.row+': '):'';
        const dismiss=siteText('Esc: засварыг цуцлах.', 'Esc: discard this edit.');
        feedback.textContent=row+siteText(...(messages[error.code]??messages.unavailable))+' '+tip+' '+dismiss;
        feedback.hidden=false;
      }
      function clearEdgeError(){
        edgeDrafts.delete(draftKey);
        editor.removeAttribute('aria-invalid');
        editor.removeAttribute('aria-describedby');
        feedback.hidden=true;
      }
      function applyWeights(requestTopology=false){
        if(!editor.isConnected||!canEdit)return;
        const latest=graphLayerTopology(graph,scope.ref);
        const parsed=isNode?null:inspectGraphLayerEdgeEdits(latest,editor.value,maxGraphNodes(graph));
        const weights=isNode?readGraphLayerWeights(latest,editor.value,kind):parsed?.weights;
        if(!weights){
          if(isNode)editor.setAttribute('aria-invalid','true');else showEdgeError(parsed.error);
          return;
        }
        if(isNode)editor.removeAttribute('aria-invalid');else clearEdgeError();
        if(parsed?.additions.length){
          if(requestTopology&&!appendGraphListEdges(latest,parsed,editor))showEdgeError({code:'unavailable'});
          return;
        }
        const entries=isNode?latest.nodes:latest.edges;
        const current=(entry)=>isNode?entry.annotation??(numericVertexLabel(entry.label)?'':entry.label):entry.label??'';
        if(!entries.some((entry,i)=>weights[i]!==current(entry)))return;
        record(editor);
        entries.forEach((entry,i)=>{
          if(weights[i]===current(entry))return;
          if(isNode)setKey(entry,'annotation',weights[i]||(numericVertexLabel(entry.label)?undefined:''));
          else setKey(edgeStyle(entry.i),'label',weights[i]||undefined);
        });
        commit();
      }
      let before='';
      editor.addEventListener('beforeinput',()=>{before=editor.value;});
      editor.addEventListener('input',e=>{
        delete editor.dataset.documentDeletion;
        if(canEdit&&!e.isComposing&&e.inputType?.startsWith('delete')){
          const latest=graphLayerTopology(graph,scope.ref);
          const rows=deletedGraphLayerRows(latest,before,editor.value,editor.selectionStart,kind);
          if(rows&&deleteGraphListRows(latest,kind,rows,editor))return;
        }
        applyWeights(!e.isComposing&&e.inputType==='insertLineBreak');
      });
      editor.addEventListener('keydown',e=>{
        if(e.isComposing)return;
        if(!isNode&&e.key==='Escape'&&editor.hasAttribute('aria-invalid')){
          e.preventDefault();e.stopPropagation();
          editor.value=graphLayerTopology(graph,scope.ref)?.edgeText??value;
          clearEdgeError();return;
        }
        if(!studioCommand(e))return;
        if(e.key==='Enter'){e.preventDefault();applyWeights(true);}
        else if((e.code==='KeyZ'||e.key.toLowerCase()==='z')&&'documentDeletion' in editor.dataset){e.preventDefault();travel(e.shiftKey);}
      });
      editor.addEventListener('blur',()=>{
        if(isNode&&editor.hasAttribute('aria-invalid'))say('Дугаарыг хэвээр үлдээж, мөрийн ард утгаа бичнэ үү.');
        else applyWeights(true);
      });
      editor.spellcheck=false;editor.setAttribute('aria-label',title);editor.dataset.topologyList=kind;
      topologyEditors.push({editor,kind,ref});
      label.append(editor);area.append(label);
      if(!isNode){area.append(feedback);if(draft)showEdgeError(draft.error);}
    }
    ins.append(panel);
  }
  let inspectedSelection=null;
  function applyCanvasBoard(value,control,rebuild){
    const oldHeight=heightUnits(),target=value?canvasGeometrySpan(value):undefined,focusHeight=control?.hasAttribute('data-canvas-height-input');
    const board={...value,...(graph.artboard?.contentScale===undefined?{}:{contentScale:graph.artboard.contentScale})};
    let next={...graph,artboard:board},scaled=false;
    if(target!==oldHeight){
      finishForce();
      const from=canvasGeometrySpan(graph.artboard),to=canvasGeometrySpan(value),f=graphFrame(),b=scene.getBBox();
      const result=fitGraphHeight(graph,board,{position:graphPoint,
        overflows:to<from&&b.height>0&&b.y+b.height>f.y+f.h*to/from+.25});
      if(!result){say('Дүрсүүдийг багтаах хэмжээнд хүртэл жижигрүүлэх боломжгүй байна.');return false;}
      ({document:next,scaled}=result);
    }
    if(JSON.stringify(graph.artboard)===JSON.stringify(next.artboard))return true;
    try{validate(next);}catch(err){say(err.message);return false;}
    record(focusHeight?null:control);
    const hadBoard=!!graph.artboard,view=heightView();
    graph=next;
    if(target!==oldHeight)view();
    if(rebuild)inspect();commit();
    if(rebuild&&focusHeight)ins.querySelector('[data-canvas-height-input]')?.focus();
    if(scaled)say('Дүрс, текст, графын хэмжээг ижил харьцаагаар багасгалаа.');
    else if(!hadBoard)say('Хуучин уян зураглалаас шилжүүллээ. Самбарын харагдах байдлыг шалгана уу.');
    return true;
  }
  function inspect(){
    // Selecting another vertex in the same graph keeps the Properties
    // viewport (and the inner list scroll) instead of blanking both editors.
    const topology=inspectedTopology(),singleVertex=topology&&total()===1&&selectedNodes.size===1;
    const selectionKey=JSON.stringify([documentGeneration,singleVertex?['vertex',topology.nodes[0].id]:
      [activeFolder,selectedShape,selectedConnector,[...selectedNodes].sort(),[...selectedEdges].sort((a,b)=>a-b),
       [...selectedShapes].sort((a,b)=>a-b),[...selectedConnectors].sort((a,b)=>a-b)]]);
    const lists=()=>[...propertiesWindow.querySelectorAll('.gs-typography-list,.gs-graph-member-list,[data-topology-list]')];
    const same=inspectedSelection===selectionKey,top=same?propertiesWindow.scrollTop:0;
    const inside=same?lists().map(el=>el.scrollTop):[];
    // Anchor the graph editors when they meet the top of the viewport; the
    // details above them can grow/shrink depending on the vertex annotation.
    const anchor=()=>propertiesWindow.querySelector('[data-graph-topology]')?.getBoundingClientRect();
    const before=singleVertex&&top>0?anchor():null,viewportTop=propertiesWindow.getBoundingClientRect().top;
    const keepAnchor=before&&before.top<=viewportTop+16&&before.bottom>viewportTop;
    inspectedSelection=selectionKey;
    try{renderInspector(topology);}finally{
      propertiesWindow.scrollTop=top;
      const after=keepAnchor?anchor():null;
      if(after)propertiesWindow.scrollTop+=after.top-before.top;
      for(const [i,el] of lists().entries())if(inside[i]!==undefined)el.scrollTop=inside[i];
    }
  }
  function renderInspector(topology){
    if(graph.shapes?.[selectedShape]?.type!=='table')tableSession=null;
    else if(tableSession?.index!==selectedShape)tableSession={index:selectedShape,start:null,end:null,picking:false,axisSelection:null};
    updateInspector();updateGraphLayerControls();layers.refresh();
    for(const el of ins.querySelectorAll('details[data-properties]')){
      if(el.open)expandedInspector.add(el.dataset.properties);else expandedInspector.delete(el.dataset.properties);
    }
    const selected=total()>0||selectedShape!==null||selectedConnector!==null;
    const objectTitle=selectedShape!==null?{table:'Хүснэгтийн тохиргоо',bar:'Диаграммын тохиргоо',pie:'Диаграммын тохиргоо',image:'Зургийн тохиргоо'}[graph.shapes[selectedShape].type]:null;
    inspectorTitle.textContent=objectTitle??(selected?'Сонголтын тохиргоо':'Самбарын тохиргоо');
    showProperties.textContent=inspectorTitle.textContent;
    if(selected||!previousSelection?.valid())previousSelection=null;
    boardOptions.hidden=!selected&&!previousSelection;
    boardOptions.textContent=previousSelection?siteText('Сонголт руу буцах','Back to selection'):siteText('Самбар','Canvas');
    readCoordinates=()=>{};
    picker.replaceChildren(new Option(mode==='connector'?'Холбоосын үзүүр сонгох':'Ерөнхий тохиргоо',''));
    if(!graph.shapesOnly)graph.nodes.forEach((n,i)=>picker.add(new Option(nodeTitle(n,32),'n'+i)));
    if(mode!=='connector'&&!graph.shapesOnly)graph.edges.forEach((_,i)=>picker.add(new Option('Ирмэг · '+edgeName(i),'e'+i)));
    graph.shapes?.forEach((shape,i)=>picker.add(new Option(shapeTitle(shape,i),'s'+i)));
    if(mode!=='connector')graph.connectors?.forEach((c,i)=>{if(connectorVisible(graph,c))picker.add(new Option(connectorTitle(c,i),'c'+i));});
    if(graph.layers)for(const option of [...picker.options].slice(1)){
      const type=option.value[0],i=+option.value.slice(1);
      option.disabled=type==='n'?!editable('node',graph.nodes[i].id):!editable(({e:'edge',s:'shape',c:'connector'})[type],i);
    }
    const group=activeGroup();
    if(mode!=='connector')graph.groups?.forEach((_,i)=>{if(visibleMembers(i).length)picker.add(new Option(groupTitle(i),'g'+i));});
    const nodes=graph.nodes.filter(n=>selectedNodes.has(n.id)),edges=[...selectedEdges].sort((a,b)=>a-b);
    picker.value=selectedConnector!==null?'c'+selectedConnector:selectedShape!==null?'s'+selectedShape:total()===1?(nodes.length?pickValue({type:'node',id:nodes[0].id}):'e'+edges[0]):'';
    selection.textContent=selectedConnector!==null?connectorTitle(graph.connectors[selectedConnector],selectedConnector):selectedShape!==null?shapeTitle(graph.shapes[selectedShape],selectedShape)+' сонгосон':total()?nodes.length+' орой, '+edges.length+' ирмэг сонгосон':'Сонгосон элемент алга';
    if(selectedShapes.size||selectedConnectors.size){
      selection.textContent=total()+' объект сонгосон';
      picker.value=total()===1?(selectedShapes.size?'s'+[...selectedShapes][0]:'c'+[...selectedConnectors][0]):'';
    }
    if(group!==-1){
      picker.value='g'+group;
      selection.textContent=isGraphObject(graph.groups[group])?groupTitle(group):groupTitle(group)+' · '+total()+' объект сонгосон';
    }
    if(mode==='connector')picker.value='';
    if(mode!=='connector'&&total()>1)picker.options[0].textContent='Олон элемент сонгосон';
    for(const el of list.querySelectorAll('input[data-selection-key]')){
      const key=el.dataset.selectionKey,i=+key.slice(1);
      el.checked=key[0]==='n'?selectedNodes.has(graph.nodes[i]?.id):({e:selectedEdges,s:selectedShapes,c:selectedConnectors})[key[0]].has(i);
    }
    const graphFocus = selected && group===-1 && selectedShape===null && selectedConnector===null && (nodes.length||edges.length);
    const multiVertex = mode==='select'&&graphFocus&&nodes.length>1&&total()===nodes.length;
    propertiesWindow.toggleAttribute('data-multi-vertices',!!multiVertex);
    if(multiVertex){
      picker.options[0].textContent=siteText(nodes.length+' орой сонгосон',nodes.length+' vertices selected');
      selection.textContent=siteText('Ижил шинжийг хамтад нь засна','Edit shared properties together');
    }
    let groupActions=null;
    const flowSelection=total()>1&&!nodes.length&&!edges.length&&selectedShapes.size>1;
    propertiesWindow.toggleAttribute('data-flow-selection',flowSelection);
    const shaped=selectedShape!==null&&graph.shapes[selectedShape];
    aside.dataset.objectFocus=shaped?.type??(graphFocus?'graph':selected?'selection':'board');
    const describeShape=()=>{
      if(shaped?.type==='table'){
        const {rows}=graph.shapes[selectedShape],h=rows.length,w=rows[0].length;
        selection.textContent=siteText(h+' мөр, '+w+' багана',h+' rows, '+w+' columns');
        const address=ins.querySelector('[data-table-selection]')?.textContent;
        if(smallInspector.matches&&tableSession?.start&&address)
          inspectorTitle.textContent=(address.includes(':')?siteText('Муж','Range'):siteText('Нүд','Cell'))+' · '+address.replaceAll(' ','');
      }else if(shaped?.series){
        const n=graph.shapes[selectedShape].series.length;
        selection.textContent=siteText(n+' ангилал · '+2*n+' бичвэр',n+' categories · '+2*n+' texts');
      }
    };
    const singleReference=graphFocus&&total()===1?(nodes.length?'vertex':'edge'):null;
    if(singleReference){
      propertiesWindow.dataset.singleReference=singleReference;
      const title=nodes.length?nodeTitle(nodes[0],32):siteText('Ирмэг','Edge')+' · '+edgeName(edges[0]);
      if(picker.value)picker.selectedOptions[0].textContent=title;
      if(smallInspector.matches)inspectorTitle.textContent=title;
    }else delete propertiesWindow.dataset.singleReference;
    const previousFlowDetails=list.closest('.gs-flow-selection-details');
    ins.replaceChildren(typography.element);typography.refresh();
    if(flowSelection){
      let selectionDetails=previousFlowDetails;
      if(!selectionDetails){
        selectionDetails=tag('details','gs-flow-selection-details');
        selectionDetails.append(tag('summary','',siteText('Объект тус бүрийг сонгох','Select individual objects')));
        selectionDetails.open=multi;
      }
      selectionDetails.append(list);
    }else if(list.parentNode!==rail)rail.append(list);
    // Do not replace typography controls: their focus, check state, input
    // transactions and undo are shared by single and multi-selection.
    const textHeading=typography.element.querySelector(':scope > summary');
    if(textHeading&&singleReference)textHeading.textContent=singleReference==='vertex'?siteText('Бичвэр','Text'):siteText('Ирмэгийн жин','Edge weight');
    const singleGroup=(kind,label)=>{
      const group=tag('details','gs-single-group');
      const key=singleReference+'-'+kind;
      group.open=!closedGroups.has(key);
      group.ontoggle=()=>{if(group.isConnected){if(group.open)closedGroups.delete(key);else closedGroups.add(key);}};
      group.dataset.singleGroup=kind;
      group.append(tag('summary','gs-inspector-group-label',label));ins.append(group);
      return group;
    };
    let resizeRow=null;
    const sizeOptions=mode==='select'&&selectedResizeGeometry();
    if(sizeOptions){
      const row=tag('label','gs-field gs-object-resize-mode','Хэмжээ өөрчлөх хэлбэр'),control=tag('select');
      control.setAttribute('aria-label','Хэмжээ өөрчлөх хэлбэр');
      const isImage=selectedShape!==null&&graph.shapes[selectedShape].type==='image';
      for(const [value,title] of [['',isImage?'Зургийн тохиргоог дагах':'Ердийн сонголт'],['free','Чөлөөтэй (Ctrl / ⌥)'],['aspect','Харьцаатай (Ctrl+Alt / ⌥⌘)']])control.add(new Option(title,value));
      control.value=resizeMode??'';
      control.onchange=()=>{activateResize(control.value||null);ins.querySelector('.gs-object-resize-mode select')?.focus({preventScroll:true});};
      row.append(control);resizeRow=row;
    }
    if(graphDrill){
      const back=button(isGraphObject(graph.groups[graphDrill.index])?'Графын тохиргоо руу буцах':'Бүлгийн тохиргоо руу буцах',returnToGroup);
      back.dataset.graphObjectBack='';ins.append(propertyIcon(back,'back'));
    }
    if(group!==-1){
      const row=graph.groups[group],typed=isGraphObject(row),objects=visibleMembers(group);
      renderGraphObjectProperties(ins,objects,{
        title:groupTitle(group),name:row.name,describe:displayMember,
        changeName:typed?name=>{if(row.name!==name){record();setKey(row,'name',name);inspect();commit();ins.querySelector('.gs-graph-object-properties input')?.focus();}}:null,
        editMember:obj=>drillMember(group,obj),detach:()=>ungroup(group),
        addNode:typed?()=>addGroupNode(group):null,
        duplicateShape:typed?null:i=>addGroupPart(group,'shape',translateShape(clone(graph.shapes[i]),3,readY(3))),
        addPair:(from,to)=>typed?addGroupPart(group,'edge',[from,to]):addGroupPart(group,'connector',{from,to,direction:'forward'})
      });
      showGraphTopology(topology);
    }else if(total()>1){
      const groupControls=tag('div','gs-group-actions'),create=button('Бүлэг болгох',makeGroup);
      create.dataset.groupSelection='';groupControls.append(propertyIcon(create,'group'));
      if(flowSelection){
        create.classList.add('gs-flow-group-button');
        create.append(tag('span','',siteText('Бүлэглэх','Group')));
      }
      if(multiVertex||flowSelection)groupActions=groupControls;
      else ins.append(groupControls);
    }
    const color=(title,value,defaultColor,set,parent=ins,isMixed=false)=>{
      const row=tag('div','gs-color'),lab=tag('label','gs-field',title),swatch=tag('input');
      swatch.type='color';swatch.value=value&&value!=='none'?value:defaultColor;const hex=tag('input');hex.type='text';hex.maxLength=7;hex.value=isMixed?'':swatch.value;hex.placeholder=isMixed?siteText('Холимог','Mixed'):'';hex.setAttribute('aria-label',title+' HEX');
      const apply=v=>{record(hex);set(v);swatch.value=v||defaultColor;hex.value=swatch.value;hex.placeholder='';hex.setCustomValidity('');commit();};
      swatch.oninput=()=>apply(swatch.value);hex.onchange=()=>{if(/^#[a-f\d]{6}$/i.test(hex.value))apply(hex.value);else {hex.value=swatch.value;say('Өнгөө #RRGGBB хэлбэрээр оруулна уу.');}};
      const reset=button('↺',()=>apply(undefined));
      if(singleReference&&parent.classList.contains('gs-single-group')){
        const caption=tag('span','gs-single-paint-caption',title),field=tag('div','gs-single-paint-field');
        swatch.setAttribute('aria-label',title);hex.setAttribute('aria-label',title+' HEX');
        propertyIcon(reset,'reset',title+' анхны өнгө');
        field.append(swatch,hex);row.classList.add('gs-single-paint');
        row.append(caption,field,reset);
      }else{
        if(multiVertex&&parent===ins)propertyIcon(reset,'reset',title+' анхны өнгө');else reset.setAttribute('aria-label',title+' анхны өнгө');
        lab.append(swatch);row.append(lab,hex,reset);
      }
      parent.append(row);return row;
    };
    const more=(key,label='Нарийвчилсан тохиргоо')=>{
      const box=tag('details','gs-properties'),body=tag('div','gs-properties-body');
      box.dataset.properties=key;box.open=expandedInspector.has(key);
      box.append(tag('summary','',label),body);ins.append(box);return body;
    };
    if(selectedShape!==null){
      const i=selectedShape,read=()=>graph.shapes[i];
      readCoordinates=shapeInspector(ins,read(),i,graph.shapes.length,{
        tag,button,color,read,say,canReorder:dir=>graph.layers?adjacentLayerShape(i,dir)!==undefined:!!shiftedGraphLayers(graph,['shape',i],dir),heightUnits:heightUnits(),storedHeightUnits:graph.artboard?.heightUnits??null,pathAspect,anchor:directAnchor,onAnchor(i,refresh){directAnchor=i;pathPointFocused=true;if(refresh)paint();},onPlacePoint:setPathPlacement,placingPoint:pathPlacement,reorder:moveLayer,remove:removeShape,more:()=>more('shape'),
        tableSelection:tableSession,renderTablePresets,typography:typography.element,fontFrame:graphFrame,
        onTableSelection(){describeShape();if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});},
        preview(next){
          if(selectedShape!==i)return;
          const saved=graph.shapes[i];
          try{graph.shapes[i]=next??saved;paint();}finally{graph.shapes[i]=saved;}
        },
        replace(next,input){if(selectedShape!==i||input instanceof Element&&!input.isConnected)return;record(input);graph.shapes[i]=next;describeShape();commit();},
        change(key,value,input){
          if(selectedShape!==i)return;
          const current=read();if(current[key]===value)return;
          record(input);setKey(current,key,value);
          if(key==='lockAspect'){
            resizeMode=null;
            const chooser=ins.querySelector('.gs-object-resize-mode select');if(chooser)chooser.value='';
          }
          if(key==='text'||key==='alt'){picker.selectedOptions[0].textContent=shapeTitle(current,i);selection.textContent=shapeTitle(current,i)+' сонгосон';}
          commit();
        }
      });
      describeShape();
      if(read().type==='image'){
        const swap=button(siteText('Зураг солих','Replace image'),()=>{
          if(!importPending&&selectedShape===i&&editable('shape',i)){replaceImage=read();imageFile.click();}
        });
        const info=rasterSourceInfo(read().src);
        const source=tag('div','gs-image-source');
        source.append(tag('small','gs-muted',info.mime.toUpperCase()+' · '+info.width+' × '+info.height+' px'),swap);
        ins.querySelector('.gs-reference-shape-title')?.after(source);
      }
      if(resizeRow)ins.append(resizeRow);
      return;
    }
    const title=s=>ins.append(tag('h3','',s));
    if(selectedConnector!==null){
      const i=selectedConnector,c=graph.connectors[i];
      const update=(k,v,control)=>{if(c[k]===v)return;record(control);setKey(c,k,v);const name=connectorTitle(c,i);
        picker.selectedOptions[0].textContent=name;selection.textContent=name;commit();};
      title(connectorTitle(c,i));
      const choice=(key,name,values,value)=>{const row=tag('label','gs-field',name),control=tag('select');
        control.setAttribute('aria-label',name);
        for(const [k,text] of values)control.add(new Option(text,k));
        control.value=value;control.onchange=()=>update(key,control.value,control);row.append(control);ins.append(row);};
      for(const key of ['from','to']){
        const name=key==='from'?siteText('Эхлэл','Start'):siteText('Төгсгөл','End');
        const label=tag('label','gs-field',name),control=tag('select');
        control.setAttribute('aria-label',name);
        const other=c[key==='from'?'to':'from'];
        const choices=[...graph.shapes.keys(),...(!isVertexEndpoint(other)&&!graph.shapesOnly?graph.nodes.map(n=>n.id):[])];
        for(const end of choices){
          if(end===other)continue;
          const option=new Option(endpointTitle(end),JSON.stringify(end));
          option.disabled=end!==c[key]&&!editable(isVertexEndpoint(end)?'node':'shape',end);
          control.add(option);
        }
        control.value=JSON.stringify(c[key]);
        control.onchange=()=>{
          if(!control.isConnected||selectedConnector!==i)return;
          const end=JSON.parse(control.value);
          const next={...graph,connectors:graph.connectors.map((item,j)=>j===i?{...c,[key]:end}:item)};
          try{validate(next);}catch(error){control.value=JSON.stringify(c[key]);say(error.message);return;}
          update(key,end,control);inspect();
        };
        label.append(control);ins.append(label);
      }
      choice('direction','Ирмэгийн чиглэл',Object.entries(edgeModes).map(([k,v])=>[k,v.label]),c.direction??'none');
      choice('dash','Зураасны хэлбэр',[['solid','Үргэлжилсэн'],['dash','Тасархай'],['dot','Цэгэн']],c.dash??'solid');
      color('Ирмэгийн өнгө',c.stroke,'#91a8be',v=>setKey(c,'stroke',v));
      artboardEdgeControls(more('connector'),c.width,c.arrowhead,(key,value,control)=>update(key,value,control),c.arrowSize);
      if(resizeRow)ins.append(resizeRow);
      ins.append(propertyIcon(button('Холбоос устгах',removeConnector,'gs-danger'),'trash'));return;
    }
    if(!total()){
    const shapesLabel=tag('label','gs-switch'),only=tag('input');only.type='checkbox';only.checked=!!graph.shapesOnly;
    only.onchange=()=>{setShapesOnly(only.checked);ins.querySelector('[data-shapes-only]')?.focus();};only.dataset.shapesOnly='';
    shapesLabel.append(only,tag('span','','Зөвхөн дүрс харуулах'));ins.append(shapesLabel);
      artboardControls(ins,graph.artboard?{...graph.artboard}:null,applyCanvasBoard,shapesLabel);
    }
    if(!total()){ins.prepend(tag('p','gs-muted','Самбар дээрх элемент эсвэл жагсаалтаас сонгож засна.'));if(group===-1)showGraphTopology(topology);return;}
    if(nodes.length){
      const n=nodes[0];
      if(!graphFocus)title(nodes.length===1?nodeTitle(n,32):nodes.length+' оройн тохиргоо');
      const paintLabel=siteText('Дүрс ба өнгө','Shape and color');
      const paintParent=singleReference==='vertex'?singleGroup('appearance',paintLabel):ins;
      const paintTitle=tag('h4','gs-inspector-group-label',paintLabel);
      if(paintParent===ins)ins.append(paintTitle);
      const paintStart=paintParent.children.length;
      const frameMode=!!graph.artboard&&nodes.every(n=>n.form==='frame');
      {
        const ids=nodes.map(n=>n.id),pressed=nodes.every(n=>n.fixed===true);
        const pin=button(pressed?'Хөвүүлэх':'Түгжих',()=>{
          toggleFixed(ids);ins.querySelector('[data-force-pin]')?.focus({preventScroll:true});
        });pin.dataset.forcePin='';pin.setAttribute('aria-pressed',String(pressed));
        propertyIcon(pin,pressed?'unlock':'lock');paintParent.append(pin);
      }
      const strokeRow=color('Оройн хүрээний өнгө',shared(nodes,'stroke'),multiVertex?'#152132':'#e9f0f6',v=>nodes.forEach(item=>setKey(item,'stroke',v)),paintParent,differ(nodes,'stroke'));
      const paintToggle=(row,kind,title)=>{
        const fill=kind==='fill',label=tag('label','gs-check'),toggle=tag('input');
        toggle.type='checkbox';toggle.dataset.vertexPaint=kind;
        const valid=n=>fill?n.fill!=='none':n.strokeWidth!==0;
        toggle.checked=nodes.every(valid);toggle.indeterminate=!toggle.checked&&nodes.some(valid);
        label.append(toggle,tag('span','',title));
        if(row.classList.contains('gs-single-paint'))row.firstElementChild.replaceWith(label);
        else{
          const field=tag('div','gs-vertex-paint-field');field.append(...[...row.children].slice(0,2));
          row.prepend(field);row.prepend(label);row.classList.add('gs-vertex-paint');
        }
        toggle.onchange=()=>{
          record();const enabled=toggle.checked;
          for(const n of nodes){
            const old=previousVertexPaint.get(n)??{};
            if(!enabled&&valid(n)){old[kind]=fill?n.fill:n.strokeWidth;previousVertexPaint.set(n,old);setKey(n,fill?'fill':'strokeWidth',fill?'none':0);}
            else if(enabled&&!valid(n)){setKey(n,fill?'fill':'strokeWidth',old[kind]);delete old[kind];}
          }
          inspect();ins.querySelector('[data-vertex-paint="'+kind+'"]')?.focus({preventScroll:true});commit();
        };
      };
      if(multiVertex||singleReference==='vertex')paintToggle(strokeRow,'stroke',siteText('Хүрээ','Stroke'));
      if(!frameMode){
        const fillRow=color('Оройн дүүргэлтийн өнгө',shared(nodes,'fill')??shared(nodes,'color'),'#e9f0f6',
          v=>nodes.forEach(item=>{setKey(item,'fill',v??'none');delete item.color;}),paintParent,differ(nodes,'fill')||differ(nodes,'color'));
        if(multiVertex||singleReference==='vertex')paintToggle(fillRow,'fill',siteText('Дүүргэлт','Fill'));
        const box=tag('label','gs-switch'),unfilled=tag('input');unfilled.type='checkbox';unfilled.checked=nodes.every(item=>item.fill==='none');
        unfilled.indeterminate=!unfilled.checked&&nodes.some(item=>item.fill==='none');
        unfilled.dataset.vertexNoFill='';unfilled.onchange=()=>{
          record();nodes.forEach(item=>item.fill=unfilled.checked?'none':item.color??'#e9f0f6');inspect();commit();
        };
        box.append(unfilled,tag('span','','Дүүргэлтгүй'));paintParent.append(box);
      }
      const fieldsStart=paintParent.children.length;
      artboardNodeControls(paintParent,{form:shared(nodes,'form'),size:shared(nodes,'size'),height:shared(nodes,'height'),radius:shared(nodes,'radius'),strokeWidth:shared(nodes,'strokeWidth')},
        (key,value,control)=>{
          record(control);
          nodes.forEach(n=>{
            const g=nodeGeometry(n),legacy=!graph.artboard&&!hasResponsiveNodeGeometry(n);
            const labelMetrics={width:legacy?Math.max(36,Math.min(160,7.2*[...short(n.label,14)].length+20)):g.size,
              height:legacy?36:g.ry*2,labelSize:n.labelSize};
            setKey(n,key,value);
            if(key==='form'){if(value!=='frame'&&value!=='rect')delete n.height;if(value!=='rect')delete n.radius;}
            if(key==='size'||key==='height')resizeExplicitVertexLabel(n,labelMetrics);
          });
          if(key==='form')inspect();
          commit();
          if(key==='form')ins.querySelector('[data-artboard-form]')?.focus();
        },!!graph.artboard,key=>differ(nodes,key),siteText('Холимог','Mixed'));
      const formFields=[...paintParent.children].slice(fieldsStart);
      const additionalFields=formFields.filter(row=>row.querySelector('[data-node-detail]'));
      const firstPaint=paintParent.children[paintStart];
      const formField=formFields.find(row=>row.querySelector('[data-artboard-form]'));
      for(const field of formFields)if(!additionalFields.includes(field)&&(paintParent===ins||field===formField))paintParent.insertBefore(field,firstPaint);
      const positionLabel=siteText('Байрлал','Position');
      const positionParent=singleReference==='vertex'?singleGroup('position',positionLabel):ins;
      const positionTitle=tag('h4','gs-inspector-group-label',positionLabel);
      if(positionParent===ins)ins.append(positionTitle);
      // Keep the phone's visual and keyboard navigation order the same.
      if(singleReference==='vertex'&&smallInspector.matches)paintParent.before(positionParent);
      coordinateFields(nodes,positionParent);
      const extra=more('node');
      if(singleReference==='vertex'&&resizeRow){extra.append(resizeRow);resizeRow=null;}

      if(multiVertex){
        const positionStart=[...ins.children].indexOf(positionTitle);
        const paintControls=[...ins.children].slice(paintStart,positionStart).filter(e=>!additionalFields.includes(e));
        const tidy=paintControls.filter(el=>el.classList.contains('gs-vertex-paint')||el.querySelector('[data-artboard-form]'));
        const shape=more('multiShape',siteText('Дүрс ба өнгө','Shape and color'));
        if(!knownMultiSections.has('shape'))shape.parentElement.open=true;
        shape.parentElement.ontoggle=()=>knownMultiSections.add('shape');
        shape.parentElement.classList.add('gs-reference-section');shape.append(...tidy);
        paintTitle.replaceWith(shape.parentElement);
        const position=more('multiPosition',siteText('Байрлал','Position'));
        position.parentElement.classList.add('gs-reference-section');
        if(!knownMultiSections.has('position'))position.parentElement.open=true;
        position.parentElement.ontoggle=()=>knownMultiSections.add('position');
        position.append(...[...ins.children].slice([...ins.children].indexOf(positionTitle)+1,[...ins.children].indexOf(extra.parentElement)));
        positionTitle.replaceWith(position.parentElement);
        extra.append(...paintControls.filter(e=>!tidy.includes(e)));
        if(groupActions)extra.append(groupActions);
      }
      if(paintParent!==ins){
        extra.append(...formFields.filter(row=>row!==formField));
        const fill=paintParent.querySelector('[data-vertex-no-fill]')?.closest('label');
        if(fill)extra.append(fill);
        for(const [i,lab] of [...paintParent.querySelectorAll('.gs-color > .gs-field')].entries()){
          const name=lab.firstChild.textContent;
          lab.querySelector('input').setAttribute('aria-label',name);
          lab.firstChild.textContent=i===0?siteText('Хүрээ','Stroke'):siteText('Дүүргэлт','Fill');
        }
      }else extra.append(...additionalFields);
      if(!frameMode){
        color('Текстийн өнгө',shared(nodes,'textColor'),'#152132',v=>nodes.forEach(item=>setKey(item,'textColor',v)),extra);
        color('Тэмдэглэгээний өнгө',shared(nodes,'annotationColor'),'#9fcad8',v=>nodes.forEach(item=>setKey(item,'annotationColor',v)),extra);
      }
    }
    if(edges.length){
      const styles=edges.map(i=>graph.edgeStyles?.[i]||{});
      if(!graphFocus)title(edges.length===1?edgeName(edges[0]):edges.length+' ирмэгийн тохиргоо');
      const arrowLabel=siteText('Чиглэл ба сум','Direction and arrows');
      const arrowParent=singleReference==='edge'?singleGroup('arrows',arrowLabel):ins;
      if(arrowParent===ins)ins.append(tag('h4','gs-inspector-group-label',arrowLabel));
      const dirLabel=tag('label','gs-field','Ирмэгийн чиглэл'),dir=tag('select');
      const mixed=new Option('Өөр өөр чиглэлтэй','mixed');mixed.disabled=true;
      dir.add(mixed);dir.add(new Option('Графын үндсэн тохиргоо',''));for(const [k,{label}] of Object.entries(edgeModes))dir.add(new Option(label,k));
      dir.value=styles.every(it=>it.direction===styles[0].direction)?styles[0].direction??'':'mixed';
      dir.onchange=()=>{record();edges.forEach(i=>setKey(edgeStyle(i),'direction',dir.value||undefined));renderList();inspect();commit();ins.querySelector('[data-edge-dir]')?.focus();};
      dir.setAttribute('aria-label','Ирмэгийн чиглэл');dir.dataset.edgeDir='';dirLabel.append(dir);arrowParent.append(dirLabel);
      const strokes=singleReference==='edge'?singleGroup('stroke',siteText('Зураас','Stroke')):ins;
      color('Ирмэгийн өнгө',shared(styles,'color'),'#91a8be',v=>edges.forEach(i=>setKey(edgeStyle(i),'color',v)),strokes,differ(styles,'color'));
      const thickness=singleReference==='edge'?more('edge-size',siteText('Зузаан ба сумны хэмжээ','Stroke width and arrow size')):null;
      const extra=more('edge');
      if(singleReference==='edge')typography.moveAdvanced(extra);
      artboardEdgeControls(arrowParent,shared(styles,'width'),shared(styles,'arrowhead'),(key,value,control)=>{
        record(control);edges.forEach(i=>setKey(edgeStyle(i),key,value));commit();
      },shared(styles,'arrowSize'),thickness??extra,key=>differ(styles,key),siteText('Холимог','Mixed'));
      const directed=edges.every(i=>edgeMode(graph,i)!==edgeModes.none);
      const arrow=dirLabel.nextElementSibling?.querySelector('select');
      if(arrow)arrow.disabled=!directed;
      const reverse=button(siteText('Чиглэл урвуулах','Reverse direction'),()=>{
        record();
        for(const i of edges)edgeStyle(i).direction=edgeMode(graph,i).start?'forward':'reverse';
        renderList();inspect();commit();
      });
      reverse.disabled=!directed||edges.some(i=>edgeMode(graph,i)===edgeModes.both);
      extra.append(reverse);
      if(mode==='select'&&total()===1&&!multi)edgeCurves.inspector(extra,edges[0],styles[0].curve);
    }
    if(resizeRow&&flowSelection){
      const size=tag('section','gs-flow-size'),heading=tag('h4','gs-inspector-group-label',siteText('Сонголтын хэмжээ','Selection size'));
      size.append(heading,resizeRow);ins.append(size);
    }else if(resizeRow)ins.append(resizeRow);
    if(flowSelection){
      if(groupActions)ins.append(groupActions);
      const detail=list.closest('.gs-flow-selection-details');
      detail.hidden=!multi;ins.append(detail);
    }
    if(group===-1)showGraphTopology(topology);
    const remove=button(total()>1||selectedShapes.size||selectedConnectors.size?'Сонгосныг устгах':nodes.length?'Орой устгах':'Ирмэг устгах',removeSelected,'gs-danger');
    remove.disabled=nodes.length===graph.nodes.length;ins.append(propertyIcon(remove,'trash'));
  }
  function differ(objs,key){return objs.some(x=>x[key]!==objs[0][key]);}
  function shared(objs,key){return differ(objs,key)?undefined:objs[0][key];}
  function setKey(obj,key,value){if(value===undefined)delete obj[key];else obj[key]=value;}
  picker.onchange=()=>{
    if(smallInspector.matches){objectPickerOpen=false;syncObjectPicker();pickerButton.focus({preventScroll:true});}
    const v=picker.value,type=v[0],i=+v.slice(1);
    if(mode==='connector'){
      if(type==='s'||type==='n')connectObjects(type==='s'?i:graph.nodes[i].id);
      if(mode==='connector')picker.value='';
      return;
    }
    if(v[0]==='g'){chooseGroup(i,multi);return;}
    if(v[0]==='s'||v[0]==='c'){
      const o={type:v[0]==='s'?'shape':'connector',i};
      if(multi||groupIndex(graph.groups,o)!==-1)select(o,multi);
      else if(o.type==='shape')selectShape(i);else selectConnector(i);
      return;
    }
    select(v?(v[0]==='n'?{type:'node',id:graph.nodes[i].id}:{type:'edge',i}):null,multi);
  };
  let frameWidth=0,frameHeight=0,frameAspect=null,frameUnits;
  function drawPenOverlay(f){
    if(disposed)return;
    const sketch=mode==='path'&&pen.preview();endPen.disabled=closePen.disabled=pen.count()<2;
    if(sketch)penOverlay.replaceChildren(drawPenDraft(sketch,f??graphFrame(),camera.z));
    else if(penOverlay.childNodes.length)penOverlay.replaceChildren();
    updateHistory();
  }
  function paint(){
    if(disposed)return;
    const feature=localGraphFeature(graph);
    if(feature&&localNotice.parentNode!==ins)ins.prepend(localNotice);
    if(!feature)localNotice.remove();
    const message=feature?siteText('Энэ файлын зарим тохиргоог дансанд хадгалах боломжгүй. JSON хуулбар татна уу.',
      'This file includes settings the account cannot save. Download a JSON copy.')+' ('+feature+')':'';
    if(localNotice.textContent!==message)localNotice.textContent=message;
    toolOptions.update(mode,!!graph.artboard);
    if(mode==='select')toolOptions.selectionAvailable(selectableLayerMembers(graph,activeLayerRef()).length>0,
      multi||total()>0||selectedShape!==null||selectedConnector!==null);
    stage.toggleAttribute('data-path-placement',pathPlacement);
    const {w,h}=extents(),f=graphFrame({w,h});
    const art=graph.artboard,dimensions=art&&artboardDimensions(art),aspect=art?dimensions.width/dimensions.height:null,k=f.scale??1,units=heightUnits();
    stage.dataset.artboardFont=art?.font??'sans';stage.toggleAttribute('data-artboard',!!art);
    if(units===undefined)delete stage.dataset.canvasHeight;else stage.dataset.canvasHeight=units;
    widthButton.hidden=units===undefined;
    if(w!==frameWidth||h!==frameHeight||aspect!==frameAspect||units!==frameUnits){
      frameWidth=w;frameHeight=h;frameAspect=aspect;frameUnits=units;
      axes[2].textContent='0, '+(Math.round((units??100)*100)/100);axes[3].textContent='100, '+(Math.round((units??100)*100)/100);
      viewBar.title=units===undefined?
        'Координатын хүрээ: 0–100 · Зай + чирэх: самбар зөөх · Хулганы дугуй: заагч дээр томруулах / жижигрүүлэх':
        'Координат: X 0–100, Y 0–'+units+'.';
      for(const [name,value] of Object.entries({x:f.x,y:f.y,width:f.w,height:f.h})){outline.setAttribute(name,value);pathClipRect.setAttribute(name,value);}
      axes.forEach((text,i)=>{text.setAttribute('x',f.x+(i%2)*f.w);text.setAttribute('y',i<2?f.y-23:f.y+f.h+31);});
      heightTicks.replaceChildren();
      if(units!==undefined)for(let value=50;value<units;value+=50){
        const y=f.y+value*f.h/units;
        heightTicks.append(svg('text',{x:f.x-6,y,'text-anchor':'end','dominant-baseline':'central'},String(value)));
      }
    }
    const designFrame=art?{...f,metricsScale:art.contentScale,scaleStrokeWithTransform:true}:f;
    const sourceShapes=graph.shapes||[],previewShapes=art?sourceShapes.map(artboardShapePresentation):sourceShapes;
    const activeResize=objectResizeMode();resizeTarget=activeResize?selectedResizeGeometry(f,activeResize==='aspect'&&resizeMode==='aspect'):null;
    const {layer,handles}=studioShapeLayers(previewShapes,designFrame,resizeTarget?null:selectedShape,shapePreview,camera.z,art?'var(--graph-art-ink)':'var(--gs-shape-stroke)',directAnchor,mode==='select'&&!multi&&selectedShape!==null&&editable('shape',selectedShape));
    for(const item of layer.querySelectorAll('g[data-shape]'))if(sourceShapes[+item.dataset.shape]?.type==='path')item.setAttribute('clip-path','url(#gs-path-board-'+serial+')');
    for(const title of layer.querySelectorAll('[data-shape]>title'))title.textContent=translateUI(title.textContent,root);
    if(mode==='select'&&!multi&&tableSession?.index===selectedShape&&sourceShapes[selectedShape]?.type==='table'){
      highlightTableCells(layer,sourceShapes[selectedShape],selectedShape,tableSession);
    }
    if(resizeTarget&&selectedShape!==null)layer.querySelector('[data-shape="'+selectedShape+'"]')?.classList.add('gs-shape-active');
    transformOverlay.replaceChildren();
    if(resizeTarget)transformOverlay.append(resizeOverlay(resizeTarget,f,camera.z,activeResize==='aspect'));
    drawPenOverlay(f);
    if(selectedShapes.size)for(const g of layer.querySelectorAll('g[data-shape]'))if(selectedShapes.has(+g.dataset.shape))g.classList.add('gs-shape-active','gs-multi-active');
    if(Number.isInteger(firstConnectorEnd))layer.querySelector('[data-shape="'+firstConnectorEnd+'"]')?.classList.add('gs-shape-active');
    const design=art?graph.nodes.map((n,i)=>artboardNodePoint(graph,i,forcePoint(n,i))):[];
    const pts=graph.shapesOnly?[]:graph.nodes.map((n,i)=>{const p=forcePoint(n,i),label=art?n.label:short(n.label,14);
      if(art){const d=design[i];return {...d,x:f.x+k*d.x,y:f.y+k*d.y,rx:d.rx*k,ry:d.ry*k,...(d.corner===undefined?{}:{corner:d.corner*k}),label};}
      const xy={x:f.x+p.x*f.w/100,y:f.y+p.y*f.h/100,label};
      if(hasResponsiveNodeGeometry(n))return {...xy,...nodeGeometry(n),precise:true};
      return {...xy,rx:Math.max(18,Math.min(80,7.2*[...label].length/2+10))};});
    const mixed=graph.connectors?.some(c=>isVertexEndpoint(c.from)||isVertexEndpoint(c.to));
    const nodeBounds=mixed?new Map(pts.map((p,i)=>[graph.nodes[i].id,p.form?p:{...p,ry:18,corner:18,boxed:true}])):undefined;
    const connectors=renderConnectors(graph,designFrame,{selected:selectedConnector,editor:true,ink:'var(--gs-edge-stroke)',nodeBounds,
      resolveColor:art?c=>artboardColor(c,'var(--graph-art-ink)'):undefined});
    if(selectedConnectors.size)for(const g of connectors.children)if(selectedConnectors.has(+g.dataset.connector))g.classList.add('gs-active','gs-multi-active');
    const frameLayer=document.createDocumentFragment(),content=document.createDocumentFragment(),labels=document.createDocumentFragment(),nodeLayer=document.createDocumentFragment(),
      paper=art?svg('rect',{class:'gs-artboard-paper',x:f.x,y:f.y,width:f.w,height:f.h}):document.createDocumentFragment();
    const fontSize=art?(art.fontSize??16)*k:13,
      font=art?.font==='serif'?'"Times New Roman",Georgia,serif':'system-ui,sans-serif',
      artTransform=`translate(${f.x} ${f.y}) scale(${k})`;
    const stylize=(node,size=fontSize)=>{if(art)node.style.font='400 '+size+'px '+font;return node;};
    const tip=(parent,label)=>parent.append(svg('title',{},translateUI(label,root)));
    function textLabel(layer,text,x,y,color,attrs={},override){
      const size=override!==undefined?override*k:art?fontSize:12;
      const t=svg('text',{x:units===undefined?Math.max(7,Math.min(w-7,x)):x,y:units===undefined?Math.max(8,Math.min(h-8,y)):y,class:'gs-label',fill:color,'text-anchor':'middle','dominant-baseline':'central','font-size':size,...attrs},art||text.includes('$')?text:short(text,35));
      stylize(t,size);if(override!==undefined)t.style.fontSize=size+'px';
      const view=enhanceGraphMath(t,text);tip(view,text);layer.append(view);return view;
    }
    edgeCurves.beginFrame();
    const nodesById=new Map(graph.nodes.map(n=>[n.id,n]));
    if(!graph.shapesOnly)(art?artboardRoutes(graph,design):edgeRoutes(graph,pts,f)).forEach((route,i)=>{
      const s=graph.edgeStyles?.[i]||{},active=selectedEdges.has(i);
      if(mode==='select'&&active&&!multi&&total()===1&&!resizeTarget)
        edgeCurves.show(i,route,art?{w:dimensions.width,h:dimensions.height}:f,
          art?{x:f.x,y:f.y}:{x:0,y:0},k,camera.z,handles);
      const g=svg('g',{'data-edge':i,class:'gs-edge'+(active?' gs-active':'')});tip(g,edgeName(i)+(s.label?' : '+s.label:''));
      if(art)g.setAttribute('transform',artTransform);
      const shade=art?artboardColor(s.color,'var(--graph-art-ink)'):s.color||'var(--gs-edge-stroke)',width=s.width??1.6;
      const hit=svg('path',{d:route.d,class:'gs-edge-hit'}),body=svg('path',{d:route.d,class:'gs-edge-line',stroke:shade});
      if(art)hit.setAttribute('vector-effect','non-scaling-stroke');
      if(art||s.width!==undefined)body.style.strokeWidth=active?width+2:width;
      g.append(hit,body);
      const arrow=(tip,angle,side)=>{
        const {x,y}=tip,open=s.arrowhead==='open';
        if(art)g.append(svg('path',{'data-arrow-end':side,d:artboardArrowPath(tip,angle,width,s.arrowhead,s.arrowSize),
          fill:open?'none':shade,stroke:open?shade:'none','stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}));
        else if(s.arrowSize!==undefined||open)g.append(svg('path',{'data-arrow-end':side,d:arrowPath(tip,angle,s.arrowSize??9,s.arrowhead),fill:open?'none':shade,stroke:open?shade:'none','stroke-width':width,'stroke-linecap':'round','pointer-events':'none'}));
        else g.append(svg('path',{'data-arrow-end':side,d:'M 0 0 L -9 -4 L -9 4 Z',transform:`translate(${x} ${y}) rotate(${angle*180/Math.PI})`,fill:shade}));
      };
      const {start,end}=edgeMode(graph,i);
      if(start)arrow(route.startTip,route.startAngle,'start');if(end)arrow(route.tip,route.angle,'end');content.append(g);
      if(s.label&&!s.hideLabel){
        const [from,to]=graph.edges[i].map(id=>nodesById.get(id));
        const {size,dy}=edgeWeightMetrics(s,from,to,art?(art.fontSize??16):15,art?8:9);
        textLabel(labels,s.label,(art?f.x+k*route.x:route.x)+(s.labelDx||0)*k,
          (art?f.y+k*route.y:route.y)+dy*k,art?shade:s.color||'var(--gs-edge-text)',{'data-edge-label':i},size);
      }
    });
    function markFixed(g,p){
        g.setAttribute('data-force-fixed','true');
        const mark=svg('g',{transform:`translate(${p.rx-2} -16)`,'pointer-events':'none','aria-hidden':'true'});
        mark.append(svg('circle',{r:8,fill:'#143226',stroke:'#abf1c8'}),
          svg('path',{d:'M -3 0 H 3 V 4 H -3 Z M -2 0 V -2 A 2 2 0 0 1 2 -2 V 0',stroke:'#d4fce4',fill:'none','stroke-width':1.2}));
        g.append(mark);
    }
    if(!graph.shapesOnly)graph.nodes.forEach((n,i)=>{
      const p=pts[i],active=selectedNodes.has(n.id)||first===n.id||firstConnectorEnd===n.id;
      const g=svg('g',{'data-node':n.id,class:'gs-node'+(active?' gs-active':''),transform:`translate(${p.x} ${p.y})`});tip(g,n.label);
      if(mode==='select'&&!resizeTarget&&!activeFolder&&selectedNodes.has(n.id)&&editable('node',n.id)){
        const r=5/camera.z;
        // A fixed-size resize hit target must not cover the center of small
        // vertices, especially at fit-width on a narrow phone.
        const right=p.x+Math.max(p.rx,r*2.2),bottom=p.y+Math.max(p.ry??18,r*2.2);
        const handle=svg('g',{'data-node-resize':n.id,class:'gs-node-resize','aria-hidden':'true'});
        handle.append(svg('rect',{x:right-2*r,y:bottom-2*r,width:r*4,height:r*4,fill:'transparent'}),
          svg('rect',{x:right-r,y:bottom-r,width:2*r,height:2*r,rx:r*.28,class:'gs-node-resize-mark','vector-effect':'non-scaling-stroke'}));
        tip(handle,'Хэмжээг чирж өөрчилнө');handles.append(handle);
      }
      if(art&&p.form==='frame'){
        g.dataset.nodeForm='frame';
        const bounds={x:-p.rx,y:-p.ry,width:2*p.rx,height:2*p.ry,fill:'none'};
        g.append(svg('rect',{...bounds,class:'gs-artboard-frame-hit','stroke':'transparent','stroke-width':14,
          'vector-effect':'non-scaling-stroke','pointer-events':'stroke'}));
        const body=svg('rect',{...bounds,class:'gs-artboard-node gs-artboard-frame',stroke:artboardColor(n.color,'var(--graph-art-ink)')});
        body.style.setProperty('--gs-artboard-node-line',n.strokeWidth===undefined?Math.max(.4,1.15*k):n.strokeWidth*k);
        if(n.stroke!==undefined)body.style.stroke=artboardColor(n.stroke);
        body.style.setProperty('--gs-frame-color',artboardColor(n.color,'var(--graph-art-ink)'));
        g.append(body);if(n.fixed===true)markFixed(g,p);frameLayer.append(g);return;
      }
      const fill=art?artboardColor(n.fill??n.color,'var(--graph-art-paper)'):n.fill??n.color??'#e9f0f6';
      if(art||p.precise){
        g.dataset.nodeForm=p.form;
        const body=p.boxed?svg('rect',{x:-p.rx,y:-p.ry,width:2*p.rx,height:2*p.ry,...(p.form==='rect'?{rx:p.corner,ry:p.corner}:{}),fill}):svg('circle',{r:p.rx,fill});
        body.classList.add(art?'gs-artboard-node':'gs-responsive-node');body.style.setProperty('--gs-artboard-node-line',n.strokeWidth===undefined?Math.max(.4,1.05*k):n.strokeWidth*k);
        if(n.stroke!==undefined)body.style.stroke=art?artboardColor(n.stroke):n.stroke;
        if(!art&&n.strokeWidth!==undefined)body.style.strokeWidth=n.strokeWidth*k;
        if(fill==='none')body.setAttribute('pointer-events','all');
        g.append(body);
      }else{
        const body=svg('rect',{x:-p.rx,y:-18,width:p.rx*2,height:36,rx:18,fill});
        if(n.stroke!==undefined)body.style.stroke=n.stroke;
        if(n.strokeWidth!==undefined)body.style.strokeWidth=n.strokeWidth;
        if(fill==='none')body.setAttribute('pointer-events','all');
        g.append(body);
      }
      const source=n.label.includes('$')?n.label:p.label, size=vertexLabelSize(n,art?.fontSize??(art?16:13),source)*k;
      const value=stylize(svg('text',{x:0,y:0,'text-anchor':'middle','dominant-baseline':'central','font-size':size,'data-node-value':n.id,
        fill:art?artboardTextColor(n.fill??n.color,n.textColor):n.textColor||(n.fill==='none'?'var(--gs-ink)':'#152132')},source));
      if(n.labelSize!==undefined||n.size!==undefined||n.height!==undefined)value.style.fontSize=size+'px';
      g.append(enhanceGraphMath(value,source));
      if(n.fixed===true)markFixed(g,p);
      nodeLayer.append(g);
      if(n.annotation){
        const {size,dy}=vertexNoteMetrics(n,art?(art.fontSize??16):14);
        textLabel(labels,n.annotation,p.x+(n.annotationDx||0)*k,p.y+dy*k,n.annotationColor||(art?'var(--graph-art-ink)':'var(--gs-edge-text)'),{'data-note':n.id},size);
      }
    });
    if(usesLayerPaint(graph)){
      const indexed=(items,kind,key,id=Number)=>[...items.children].map(el=>[kind,id(el.dataset[key]),el]);
      const items=[...indexed(layer,'shape','shape'),...indexed(frameLayer,'node','node',String),
        ...indexed(connectors,'connector','connector'),...indexed(content,'edge','edge'),...indexed(nodeLayer,'node','node',String),
        ...[...labels.children].map(el=>el.dataset.note!==undefined?['node',el.dataset.note,el]:['edge',+el.dataset.edgeLabel,el])];
      scene.replaceChildren(...paintGraphLayers(graph,items));
    }else scene.replaceChildren(layer,frameLayer,connectors,content,nodeLayer,labels);
    figure.replaceChildren(paper,...gridTiles.map(t=>t.rect),scene,handles);renderCamera();readCoordinates();
    ins.querySelector('[data-force-pin]')?.setAttribute('aria-pressed',String(selectedNodes.size>0&&[...selectedNodes].every(isFixed)));
    buttons.node.disabled=buttons.edge.disabled=!!graph.shapesOnly;
    const vertices=graph.nodes.length,edges=graph.edges.length,shapes=graph.shapes?.length??0;
    const shapesText=shapes+' '+siteText('дүрс',shapes===1?'shape':'shapes');
    const graphText=vertices+' '+siteText('орой',vertices===1?'vertex':'vertices')+' · '+
      edges+' '+siteText('ирмэг',edges===1?'edge':'edges');
    const countText=graph.shapesOnly?shapesText:graphText+(shapes?' · '+shapesText:'');
    if(count.textContent!==countText)count.textContent=countText;
  }
  const xy=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height};};
  function penCloseDistance(q){
    const a=pen.first();if(!a)return Infinity;
    const f=graphFrame();return Math.hypot((q.x-a.x/100)*f.w*camera.z,(q.y-a.y/100)*f.h*camera.z);
  }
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
  let groupEdgeTap=null,suppressEdgeDouble=null,lastNodeTap=null;
  // A click on a toolbar or inspector control interrupts a double tap. The
  // following click on the same vertex is again ordinary selection.
  const interruptNodeTap=e=>{if(e.type==='keydown'||!stage.contains(e.target))lastNodeTap=null;};
  document.addEventListener('pointerdown',interruptNodeTap,true);
  document.addEventListener('keydown',interruptNodeTap,true);
  function nodeTap(d,e){
    if(e.type!=='pointerup'||multi||mode!=='select'||d.selected?.type!=='node'||!editable('node',d.selected.id))return false;
    const id=d.selected.id,prior=d.priorNodeTap,distance=e.pointerType==='touch'?18:8;
    if(prior?.id===id&&prior.pointerType===e.pointerType&&e.timeStamp-prior.time<=500&&
       Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<=distance){
      lastNodeTap=null;
      const obj={type:'node',id},owner=groupIndex(graph.groups,obj);
      const drilled=owner!==-1&&!isDrilled(obj);
      if(drilled)drillMember(owner,obj);
      if(forceNodes.has(id)){toggleFixed([id]);return true;}
      if(drilled)return true;
      const target=canvasTextTarget(obj,JSON.stringify(['Оройн утга',id]));
      requestAnimationFrame(()=>{if(!disposed)editTextInline(target,stage.querySelector(`[data-node="${CSS.escape(id)}"]`));});
      return true;
    }
    lastNodeTap={id,pointerType:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY};return false;
  }
  function beginStagePress(e){
    if((e.button!==0&&e.button!==1)||!e.isPrimary||drag)return;
    if(e.button===0&&!spaceHeld&&heightGrip.contains(e.target)&&heightUnits()!==undefined){
      const p=xy(e),start=heightUnits(),pixelsPerUnit=graphFrame().h*camera.z/start;
      if(!(pixelsPerUnit>0))return;
      drag={kind:'canvasHeight',ptr:e.pointerId,p,start,target:start,pixelsPerUnit,moved:false,generation:documentGeneration};
      heightGrip.focus({preventScroll:true});stage.setAttribute('data-canvas-height-resizing','');
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(beginTableCellPress(e)||textPress(e)){e.preventDefault();return;}const p=xy(e),id=found(e,'data-node'),note=found(e,'data-note'),line=found(e,'data-edge'),edgeLabel=found(e,'data-edge-label');
    const priorGroupTap=groupEdgeTap;groupEdgeTap=null;
    const priorNodeTap=lastNodeTap;lastNodeTap=null;
    if(!spaceHeld)stage.focus({preventScroll:true});
    if(spaceHeld||mode==='pan'||e.button===1){
      drag={kind:'pan',temporary:spaceHeld&&e.button===0,ptr:e.pointerId,p,start:{...camera}};stage.dataset.panning='true';stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(mode==='select'&&e.target.closest('[data-layer-locked]'))return;
    const tableBoundary=found(e,'data-table-boundary');
    if(mode==='select'&&!multi&&!primaryPointer(e)&&e.button===0&&tableBoundary!==null){
      const i=+found(e,'data-shape'),original=graph.shapes[i];
      if(i===selectedShape&&original?.type==='table'&&editable('shape',i)){
        finishForce();
        const axis=found(e,'data-table-axis'),field=axis==='row'?'y':'x';
        const area=(axis==='row'?original.h*original.rows.length/(original.rows.length+(original.colLabels?1:0)):original.w)/100;
        drag={kind:'tableTrack',original,previous:snapshot(),i,axis,field,area,outer:found(e,'data-table-outer-edge'),index:+tableBoundary,ptr:e.pointerId,p,origin:toGraph(p.x,p.y)[field]};
        stage.dataset.tableResizing=axis;stage.setPointerCapture(e.pointerId);e.preventDefault();return;
      }
    }
    if(mode==='select'&&pathPlacement&&!primaryPointer(e)&&!e.shiftKey){
      if(!insertPathAnchor(p,e.pointerType))say('Цэг нэмэхийн тулд замын шугам дээр товшино уу.');
      e.preventDefault();return;
    }
    if(mode==='select'&&edgeCurves.armed(edgeCurves.activeId())&&!primaryPointer(e)&&!e.shiftKey){
      // Labels/handles can sit directly on the path. Project the click onto its
      // centerline rather than relying on the topmost SVG hit element.
      edgeCurves.insert(toGraph(p.x,p.y),true);e.preventDefault();return;
    }
    // Selecting an imported graph captures the first click on the stage for
    // group dragging; the browser no longer targets its dblclick at the edge.
    if(priorGroupTap&&line!==null&&+line===priorGroupTap.i&&mode==='select'&&!multi&&e.button===0&&
       !e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.timeStamp-priorGroupTap.time<500&&
       Math.hypot(e.clientX-priorGroupTap.x,e.clientY-priorGroupTap.y)<7){
      const i=+line,object={type:'edge',i},owner=groupIndex(graph.groups,object);
      if(owner!==-1){
        drillMember(owner,object);stage.focus({preventScroll:true});
        if(edgeCurves.activeId()===i&&edgeCurves.insert(toGraph(p.x,p.y))){
          suppressEdgeDouble={i,time:e.timeStamp};e.preventDefault();return;
        }
      }
    }
    const edgeAnchor=found(e,'data-edge-anchor'),part=found(e,'data-edge-part');
    if(mode==='select'&&e.button===0&&edgeAnchor!==null){
      drag=edgeCurves.startDrag(+edgeAnchor,part,p,e.pointerId,camera.z,secondaryPointer(e),primaryPointer(e));
      if(drag){stage.setPointerCapture(e.pointerId);e.preventDefault();}return;
    }
    const shapeIndex=found(e,'data-shape'),connectorIndex=found(e,'data-connector');
    const handle=found(e,'data-object-resize-handle'),cmd=primaryPointer(e)&&!e.shiftKey;
    if(mode==='select'&&handle!==null&&resizeTarget){
      finishForce();
      const active=cmd?(secondaryPointer(e)?'aspect':'free'):objectResizeMode(),aspect=active==='aspect';
      if(!resizeHandleNames(resizeTarget,aspect).includes(handle)){activateResize(active);return;}
      if(cmd&&active!==resizeMode){resizeMode=active;resizeTarget=selectedResizeGeometry(graphFrame(),aspect);}
      if(!resizeTarget)return;
      drag={kind:'objectResize',target:resizeTarget,aspect,handle,previous:snapshot(),p,origin:toGraph(p.x,p.y),ptr:e.pointerId};
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(mode==='connector'){
      const endpoint=id??note??(shapeIndex===null?null:Number(shapeIndex));
      if(endpoint===null)say('Холбох дүрс эсвэл оройг сонгоно уу.');else connectObjects(endpoint);
      return;
    }
    const resizeId=found(e,'data-node-resize');
    if(mode==='select'&&resizeId!==null){
      const n=graph.nodes.find(node=>node.id===resizeId);if(!n)return;
      finishForce();
      const legacy=!graph.artboard&&!hasResponsiveNodeGeometry(n);
      // Preserve the visible auto-sized pill on its first drag, including long labels.
      const g=legacy?{size:Math.max(36,Math.min(160,7.2*[...short(n.label,14)].length+20)),ry:18,form:'rect'}:nodeGeometry(n);
      const k=(graphFrame().scale??1)*camera.z;
      const layer=layerKey(graphLayerPlan(graph).resolve('node',resizeId));
      const peers=graph.nodes.filter(v=>selectedNodes.has(v.id)&&editable('node',v.id)&&layerKey(graphLayerPlan(graph).resolve('node',v.id))===layer)
        .map(v=>({id:v.id,size:nodeGeometry(v).size,height:nodeGeometry(v).ry*2,labelSize:v.labelSize,box:['rect','frame'].includes(nodeGeometry(v).form)}));
      drag={kind:'nodeResize',id:resizeId,p,ptr:e.pointerId,k,size:g.size,height:g.ry*2,labelSize:n.labelSize,form:g.form,legacy,peers,moved:false};
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(isShapeTool(mode)){
      if((graph.shapes?.length??0)>=MAX_SHAPES){say('Нэг самбарт '+MAX_SHAPES+' хүртэл дүрс нэмнэ.');return;}
      const q=toGraph(p.x,p.y),isPen=mode==='path',distance=isPen?penCloseDistance(q):Infinity;
      if((q.x<0||q.x>1||q.y<0||q.y>1)&&!(isPen&&pen.canClose(distance,e.pointerType))){
        say(heightUnits()===undefined?'Хүрээ дотор зурна уу (X, Y: 0–100).':'Самбарын хүрээ дотор зурна уу.');return;
      }
      const start=shapePoint(p);
      if(isPen){
        if(pen.start(start,p,distance,e.timeStamp,e.pointerType)){
          drag={kind:'penPoint',ptr:e.pointerId,p,start,raw:{x:q.x*100,y:q.y*100},threshold:e.pointerType==='touch'?6:3};
          stage.setPointerCapture(e.pointerId);
        }e.preventDefault();return;
      }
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
    const obj=connectorIndex!==null?{type:'connector',i:Number(connectorIndex)}:
      shapeIndex!==null?{type:'shape',i:Number(shapeIndex)}:s;
    if(mode==='select'&&id!==null&&!secondaryPointer(e)&&primaryPointer(e)&&e.shiftKey&&selectGraphLayer({type:'node',id},true)){
      e.preventDefault();return;
    }
    if(mode==='select'&&primaryPointer(e)&&e.shiftKey&&!secondaryPointer(e)&&obj){
      const [kind,i]=graphLayerPlan(graph).resolve(obj.type,memberValue(obj));
      if(kind==='group'||kind==='graph'||kind==='layer'){
        finishForce();pickLayer({type:kind,i},false);e.preventDefault();return;
      }
    }
    const folder=obj&&folderOf(obj),closedFolder=folder&&!openFolders.has(folder)?folder:null;
    if(closedFolder&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&lastFolderTap?.folder===folder&&
       e.timeStamp-lastFolderTap.time<500&&Math.hypot(e.clientX-lastFolderTap.x,e.clientY-lastFolderTap.y)<9){
      lastFolderTap=null;discloseFolder(folder);e.preventDefault();return;
    }
    lastFolderTap=null;
    const member=obj&&(closedFolder||!isDrilled(obj)&&interactionGroup(obj)!==-1);
    if(mode==='select'&&cmd&&obj&&found(e,'data-shape-handle')===null){
      finishForce();
      if(obj.type==='node'&&selectGraphLayer(obj,false))resizeTopology=true;
      else if(multi)select(obj,true);
      else if(member||obj.type==='node'||obj.type==='edge')select(obj);
      else if(obj.type==='shape')selectShape(obj.i);
      else selectConnector(obj.i);
      activateResize(secondaryPointer(e)?'aspect':'free');e.preventDefault();return;
    }
    if((multi||member)&&mode==='select'){
      const additive=e.shiftKey||primaryPointer(e);
      if(!obj){
        finishForce();const at={x:e.clientX,y:e.clientY};
        drag={kind:'marquee',ptr:e.pointerId,p,at,ui:startMarquee(stage,at),additive};
      }else{
        if(additive){select(obj,true);return;}
        if(!member&&!['shape','node'].includes(obj.type)){select(obj,true);return;}
        finishForce();
        const existing=includes(obj),keepNodes=existing&&obj.type==='node'&&selectedNodes.size>1&&!closedFolder;
        if(!existing||!keepNodes&&!multi&&activeGroup()===-1)select(obj,multi);
        const blocked=closedFolder&&layerFolderIndices(graph,closedFolder).some(i=>graph.layers[i].locked);
        const nodes=blocked?[]:groupPoints(),shapes=blocked?[]:groupShapes();
        if(!closedFolder&&!nodes.length&&!shapes.length){if(existing&&multi)select(obj,true);return;}
        drag={kind:'selectionMove',folder:closedFolder,ptr:e.pointerId,p,at:toGraph(p.x,p.y),group:nodes,shapes,selected:obj,existing:existing&&multi&&!closedFolder,priorNodeTap};
      }
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(connectorIndex!==null){if(!isDrilled(obj))selectConnector(Number(connectorIndex));return;}
    if(shapeIndex!==null&&(!s||found(e,'data-shape-handle')!==null)){
      const i=Number(shapeIndex),handle=found(e,'data-shape-handle');
      const recent=lastPathTap;lastPathTap=null;
      // A redraw can replace the SVG hit target between clicks, so native
      // dblclick alone cannot reliably identify the same selected path.
      if(!handle&&e.pointerType==='mouse'&&!secondaryPointer(e)&&!e.shiftKey&&i===selectedShape&&recent?.i===i&&
        e.timeStamp-recent.time<420&&Math.hypot(p.x-recent.p.x,p.y-recent.p.y)<7&&insertPathAnchor(p)){
        e.preventDefault();return;
      }
      finishForce();const current=isDrilled(obj)?graphDrill:null;
      const pathHandle=graph.shapes[i]?.type==='path'&&!!handle;
      selectShape(i,handle?.includes(':')?Number(handle.split(':')[1]):0,pathHandle);
      if(current){graphDrill=current;inspect();}
      const original=clone(graph.shapes[i]);
      drag={kind:pathHandle?'pathHandle':handle?'shapeResize':'shapeMove',i,handle,p,start:shapePoint(p),original,baseline:original,
        previous:pathHandle?snapshot():null,independent:secondaryPointer(e),paired:primaryPointer(e),ptr:e.pointerId};
      stage.setPointerCapture(e.pointerId);e.preventDefault();return;
    }
    if(!s){if(!multi)select(null);return;}
    if(e.shiftKey||primaryPointer(e)){select(s,true);say(selection.textContent);return;}
    if(pick!==null)finishForce(true,forceScopes([pick]).map(forceKey));
    else if(edgeLabel!==null)finishForce(true,forceScopes(graph.edges[Number(edgeLabel)]).map(forceKey));
    const existing=includes(s);
    // Shift and Ctrl+Shift can select vertices without turning on Multi mode.
    // Keep those vertices through the drag; a plain click still selects one
    // on pointerup if the pointer never crosses the drag threshold.
    const keepNodes=existing&&id!==null&&note===null&&selectedNodes.size>1;
    if(!existing||!keepNodes&&!multi&&total()>1&&(pick!==null||edgeLabel!==null))select(s,multi);
    if(pick===null&&edgeLabel===null){if(existing&&(multi||total()>1))select(s,multi);return;}
    const n=pick===null?null:graph.nodes.find(n=>n.id===pick),style=graph.edgeStyles?.[Number(edgeLabel)]||{};
    const art=graph.artboard, ends=graph.edges[Number(edgeLabel)]?.map(id=>graph.nodes.find(node=>node.id===id))??[];
    const start=note!==null?{x:n.annotationDx||0,y:vertexNoteMetrics(n,art?(art.fontSize??16):14).dy}:n?null:
      {x:style.labelDx||0,y:edgeWeightMetrics(style,ends[0],ends[1],art?(art.fontSize??16):15,art?8:9).dy};
    drag={kind:note!==null?'note':n?'node':'edgeLabel',id:pick,i:Number(edgeLabel),start,p,ptr:e.pointerId,
      selected:s,existing,group:n&&note===null?groupPoints():[],moved:false,priorNodeTap,...graphFrame(p)};
    stage.setPointerCapture(e.pointerId);e.preventDefault();
  }
  function updatePenDrag(d,p){
    // Use pointer-relative deltas for closure: a tap near the first anchor
    // must not reposition it, and grid snapping must not jitter its tangents.
    d.moved=Math.hypot(p.x-d.p.x,p.y-d.p.y)>=d.threshold;
    if(!d.moved&&!d.wasMoved)return;
    if(pen.isClosing()){
      const q=toGraph(p.x,p.y);
      pen.move(d.raw,d.moved?{x:q.x*100,y:q.y*100}:d.raw);
    }else pen.move(d.start,d.moved?shapePoint(p):d.start);
    d.wasMoved=d.moved;
  }
  function cancelPenDrag(){
    if(drag?.kind!=='penPoint')return false;
    const d=drag;drag=null;if(stage.hasPointerCapture(d.ptr))stage.releasePointerCapture(d.ptr);
    pen.up(true,d.moved,d.p,0);return true;
  }
  function updateTableBoundary(d,p){
    const moved=Math.abs((d.field==='x'?p.x:p.y)-(d.field==='x'?d.p.x:d.p.y));
    if(!d.changed&&moved<3)return;
    const delta=toGraph(p.x,p.y)[d.field]-d.origin;
    const next=d.outer?resizeTableOuterEdge(d.original,d.axis,d.outer,delta*100,d.axis==='row'?minShapeHeight():graph.artboard?.contentScale??1)
      :resizeTableBoundary(d.original,d.axis,d.index,delta/d.area);
    graph.shapes[d.i]=next??d.original;d.changed=!!next;
  }
  function highlightTableCells(layer,shape,index,state){
    const range=tableSelectionRange(shape,state);
    if(!range)return;
    const [r,c,h,w]=range,target=layer.querySelector('[data-shape="'+index+'"]');
    if(!target)return;
    const boxes=[];
    for(const cell of target.querySelectorAll('[data-cell]')){
      const [row,col]=cell.getAttribute('data-cell').split(',').map(Number);
      if(row<r||row>=r+h||col<c||col>=c+w)continue;
      cell.setAttribute('data-table-cell-selected','');
      const rect=cell.querySelector('rect');if(!rect)continue;
      const x=+rect.getAttribute('x'),y=+rect.getAttribute('y');
      boxes.push([x,y,x+Number(rect.getAttribute('width')),y+Number(rect.getAttribute('height'))]);
    }
    if(!boxes.length)return;
    const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));
    target.append(svg('rect',{x,y,width:Math.max(...boxes.map(b=>b[2]))-x,height:Math.max(...boxes.map(b=>b[3]))-y,
      'data-table-cell-selection':'','pointer-events':'none','aria-hidden':'true',
      fill:'var(--gs-accent)','fill-opacity':.11,stroke:'var(--gs-accent)','stroke-width':2,'vector-effect':'non-scaling-stroke'}));
  }
  function tableCellAt(target){
    const cell=target?.closest?.('[data-cell]'),parent=cell?.closest('[data-shape]');
    if(!parent)return null;
    const index=+parent.getAttribute('data-shape');
    if(graph.shapes[index]?.type!=='table')return null;
    return {index,point:cell.getAttribute('data-cell').split(',').map(Number)};
  }
  function beginTableCellPress(e){
    if(mode!=='select'||multi||spaceHeld||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||
      pathPlacement||edgeCurves.armed(edgeCurves.activeId())||e.target.closest('[data-layer-locked],[data-table-boundary],[data-shape-handle]'))return false;
    const hit=tableCellAt(e.target);
    if(!hit||!editable('shape',hit.index))return false;
    const obj={type:'shape',i:hit.index},folder=folderOf(obj);
    if(folder&&!openFolders.has(folder)||interactionGroup(obj)!==-1&&!isDrilled(obj))return false;
    // Preserve the existing double-click/tap inline text action.
    if(!e.shiftKey&&textPress(e))return true;
    if(e.shiftKey)lastTextPress=null;
    stage.focus({preventScroll:true});
    if(selectedShape!==hit.index)selectShape(hit.index);
    const state=tableSession;if(!state)return false;
    const before={start:state.start,end:state.end,picking:state.picking,axisSelection:state.axisSelection};
    selectTableCell(state,...hit.point,e.shiftKey);
    state.refresh?.();
    drag={kind:'tableCells',ptr:e.pointerId,index:hit.index,state,before,p:xy(e)};
    stage.setPointerCapture(e.pointerId);
    return true;
  }
  function updateTableCellDrag(d,e){
    const p=xy(e);
    if(Math.hypot(p.x-d.p.x,p.y-d.p.y)>=4)lastTextPress=null;
    const hit=tableCellAt(document.elementFromPoint(e.clientX,e.clientY));
    if(!hit||hit.index!==d.index||d.state.end?.every((v,i)=>v===hit.point[i]))return;
    d.state.end=hit.point;
    // Preview the moving range on canvas; rebuild the inspector only once
    // when released, even for a 600-cell table.
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
  }
  function moveStagePress(e){
    const d=drag;
    if(!d){
      if(mode==='path'&&pen.count()){
        const p=xy(e),q=toGraph(p.x,p.y);
        pen.hover(shapePoint(p),pen.canClose(penCloseDistance(q),e.pointerType));
      }return;
    }
    if(e.pointerId!==d.ptr)return;const p=xy(e),sx=p.x-d.p.x,sy=p.y-d.p.y;
    if(d.kind==='canvasHeight'){updateHeightDrag(d,p);renderCamera();return;}
    if(d.kind==='edgeCurve'){
      edgeCurves.update(d,p,secondaryPointer(e),primaryPointer(e));if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});return;
    }
    if(d.kind==='tableCells'){updateTableCellDrag(d,e);return;}
    if(d.kind==='tableTrack'){
      updateTableBoundary(d,p);if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});return;
    }
    if(d.kind==='penPoint'){updatePenDrag(d,p);return;}
    if(d.kind==='objectResize'){
      updateObjectResize(d,p);if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});return;
    }
    if(d.kind==='pan'){
      fitted=false;camera={...d.start,x:d.start.x-sx/(d.p.w*d.start.z),y:d.start.y-sy/(d.p.h*d.start.z)};renderCamera();return;
    }
    if(d.kind==='marquee'){d.moved||=Math.hypot(e.clientX-d.at.x,e.clientY-d.at.y)>=3;d.ui.move({x:e.clientX,y:e.clientY});return;}
    if(d.kind==='selectionMove'){
      if(!d.group.length&&!d.shapes.length)return;
      const began=!d.moved;
      if(began&&Math.hypot(sx,sy)<3)return;
      if(began){record();d.moved=true;}
      const q=toGraph(p.x,p.y),nx=(q.x-d.at.x)*100,ny=(q.y-d.at.y)*100;
      moveSelectedObjects(d.group,d.shapes,snapTo(nx,'x',true),snapTo(ny,'y',true));
      if(d.group.length&&!d.folder){
        if(began)startForce(false,true,movedNodeIds(d.group));
        updateHeldForce(d.group);
      }
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});return;
    }
    if(d.kind==='nodeResize'){
      if(!d.moved&&Math.hypot(sx,sy)<3)return;
      const n=graph.nodes.find(node=>node.id===d.id);if(!n)return;
      if(!d.moved)d.previous=snapshot();d.moved=true;
      const box=d.form==='rect'||d.form==='frame';
      const bump=(v,di,max)=>Math.min(max,Math.max(8,Math.round((v+2*di/d.k)*10)/10));
      if(d.legacy){n.form='rect';n.radius=18;}
      n.size=bump(d.size,box||Math.abs(sx)>=Math.abs(sy)?sx:sy,200);
      if(box)n.height=bump(d.height,sy,320);
      resizeExplicitVertexLabel(n,{width:d.size,height:d.height,labelSize:d.labelSize});
      for(const item of d.peers)if(item.id!==d.id){
        const v=graph.nodes.find(v=>v.id===item.id);
        v.size=Math.min(200,Math.max(8,item.size*n.size/d.size));
        if(item.box){const ratio=box?n.height/d.height:n.size/d.size;v.height=Math.min(320,Math.max(8,item.height*ratio));}
        resizeExplicitVertexLabel(v,{width:item.size,height:item.height,labelSize:item.labelSize});
      }
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});return;
    }
    if(d.kind==='pathHandle'){
      if(!d.moved&&Math.hypot(sx,sy)<3)return;
      d.moved=true;
      const paired=primaryPointer(e),independent=secondaryPointer(e);
      if(d.independent!==independent||d.paired!==paired){d.baseline=graph.shapes[d.i];d.independent=independent;d.paired=paired;}
      const now=shapePoint(p,/^(in|out):/.test(d.handle));
      graph.shapes[d.i]=resizeShape(d.baseline,d.handle,now.x,now.y,minShapeHeight(),pathAspect(),{independent:d.independent,pairedLength:d.paired});
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
      return;
    }
    if(d.kind==='shapeDraw'||d.kind==='shapeMove'||d.kind==='shapeResize'){
      if(!d.moved&&Math.hypot(sx,sy)<3)return;
      if(!d.moved&&d.kind!=='shapeDraw')record();d.moved=true;
      const now=shapePoint(p);
      if(d.kind==='shapeDraw')shapePreview=toolOptions.shape(newShape(d.tool,d.start,now,minShapeHeight()),d.tool);
      else if(d.kind==='shapeMove')graph.shapes[d.i]=translateShape(d.original,now.x-d.start.x,now.y-d.start.y);
      else graph.shapes[d.i]=resizeShape(d.original,d.handle,now.x,now.y,minShapeHeight(),pathAspect());
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
      return;
    }
    const dx=sx/camera.z,dy=sy/camera.z;
    const began=!d.moved;
    if(began){if(Math.hypot(sx,sy)<3)return;record();d.moved=true;}
    const n=d.id===null?null:graph.nodes.find(n=>n.id===d.id);
    if(d.kind==='node'){
      const [,anchor]=d.group.find(([node])=>node===n);
      moveGroup(d.group,snapTo(anchor.x+dx/d.w*100)-anchor.x,snapTo(anchor.y+dy/d.h*100,'y')-anchor.y);
      if(began)startForce(false,true,movedNodeIds(d.group));
      updateHeldForce(d.group);
    }
    else{const off=v=>Math.round(Math.max(-100,Math.min(100,v)));const obj=d.kind==='note'?n:edgeStyle(d.i),key=d.kind==='note'?'annotation':'label';obj[key+'Dx']=off(d.start.x+dx/(d.scale??1));obj[key+'Dy']=off(d.start.y+dy/(d.scale??1));}
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
  }
  const done=e=>{if(!drag||e.pointerId!==drag.ptr)return;const d=drag;drag=null;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
    if(d.kind==='canvasHeight'){
      stage.removeAttribute('data-canvas-height-resizing');
      if(e.type==='pointerup'&&d.generation===documentGeneration){
        updateHeightDrag(d,xy(e));
        if(d.moved&&d.target!==d.start&&setCanvasHeight(d.target))return;
      }
      renderCamera();return;
    }
    if(d.kind==='tableCells'){
      if(e.type==='pointerup')updateTableCellDrag(d,e);
      else Object.assign(d.state,d.before);
      d.state.refresh?.();return;
    }
    if(d.kind==='tableTrack'){
      delete stage.dataset.tableResizing;
      if(e.type==='pointerup'){
        updateTableBoundary(d,xy(e));
        if(d.changed){remember(null,d.previous);inspect();commit();return;}
      }else graph.shapes[d.i]=d.original;
      paint();return;
    }
    if(d.kind==='edgeCurve'){edgeCurves.end(d,e,e.type==='pointerup'?xy(e):null);return;}
    if(d.kind==='penPoint'){
      const cancelled=e.type!=='pointerup';if(!cancelled)updatePenDrag(d,xy(e));
      pen.up(cancelled,d.moved,d.p,e.timeStamp);return;
    }
    if(d.kind==='pan'){delete stage.dataset.panning;return;}
    if(d.kind==='objectResize'){
      if(e.type==='pointerup'){
        updateObjectResize(d,xy(e));
        if(d.changed){
          remember(null,d.previous);
          inspect();commit();startForce(false);return;
        }
      }else if(d.started)graph=d.previous.graph;
      inspect();paint();return;
    }
    if(d.kind==='marquee'){
      d.ui.end();if(e.type!=='pointerup')return;
      const to={x:e.clientX,y:e.clientY};
      if(!d.additive)clear();
      if(d.moved||Math.hypot(to.x-d.at.x,to.y-d.at.y)>=3){
        for(const o of marqueeObjects(figure,rectangle(d.at,to))){
          if(!editable(o.type,memberValue(o)))continue;
          const folder=folderOf(o),i=interactionGroup(o);
          if(folder&&!openFolders.has(folder)){
            for(const idx of layerFolderIndices(graph,folder))for(const [type,id] of selectableLayerMembers(graph,['layer',idx]))sets[type].add(id);
          }else for(const item of i===-1?[o]:visibleMembers(i))sets[item.type].add(keyOf(item));
        }
      }
      inspect();paint();say(selection.textContent);return;
    }
    if(d.kind==='selectionMove'){
      if(d.folder){
        if(d.moved){finishForce(false);inspect();commit();}
        else if(e.type==='pointerup')lastFolderTap={folder:d.folder,x:e.clientX,y:e.clientY,time:e.timeStamp};
        return;
      }
      if(!d.moved&&!multi&&d.selected?.type==='edge'&&e.type==='pointerup')
        groupEdgeTap={i:d.selected.i,x:e.clientX,y:e.clientY,time:e.timeStamp};
      if(d.moved){finishForce(false);inspect();commit();if(d.group.length)startForce(false,false,movedNodeIds(d.group));}
      else if(nodeTap(d,e))return;
      else if(e.type==='pointerup'&&d.existing)select(d.selected,true);
      return;
    }
    if(d.kind==='shapeDraw'){
      const result=shapePreview;shapePreview=null;
      if(e.type==='pointerup')addShape(result||defaultShape(d.tool,d.start));
      else paint();
      return;
    }
    if(d.kind==='nodeResize'){
      if(d.moved){
        if(e.type==='pointerup'){remember(null,d.previous);inspect();commit();}
        else{graph=d.previous.graph;inspect();paint();}
      }
      return;
    }
    if(d.kind==='pathHandle'){
      if(!d.moved&&e.type==='pointerup'&&d.independent&&secondaryPointer(e)&&!primaryPointer(e)&&!e.shiftKey&&d.handle.startsWith('anchor:')){
        remember(null,d.previous);graph.shapes[d.i]=togglePathHandles(d.original,Number(d.handle.slice('anchor:'.length)));inspect();commit();
      }else if(d.moved){
        if(e.type==='pointerup'){remember(null,d.previous);inspect();commit();}
        else{graph.shapes[d.i]=d.original;inspect();paint();}
      }
      return;
    }
    if(d.kind==='shapeResize'||d.kind==='shapeMove'){
      if(d.moved)commit();
      else if(d.kind==='shapeMove'&&d.original.type==='path'&&e.type==='pointerup'&&e.pointerType==='mouse'){
        lastPathTap={i:d.i,time:e.timeStamp,p:d.p};
      }
      return;
    }
    if(d.moved){
      if(d.kind==='node'){
        finishForce(false);inspect();commit();startForce(false,false,movedNodeIds(d.group));
      }else commit();
    }else if(e.type==='pointerup'){
      if(d.kind==='node'&&nodeTap(d,e))return;
      if(d.existing&&(multi||total()>1))select(d.selected,multi);
    }
  };
  stage.addEventListener('dblclick',e=>{
    const line=found(e,'data-edge');if(e.target.closest('[data-layer-locked]')||line===null||drag||mode!=='select'||spaceHeld||multi||primaryPointer(e)||e.shiftKey)return;
    const i=+line;
    if(suppressEdgeDouble?.i===i&&e.timeStamp-suppressEdgeDouble.time<500){suppressEdgeDouble=null;return;}
    const object={type:'edge',i},owner=groupIndex(graph.groups,object);
    if(edgeCurves.activeId()!==i){if(owner!==-1)drillMember(owner,object);else select(object);}
    const p=xy(e);if(edgeCurves.activeId()===i&&edgeCurves.insert(toGraph(p.x,p.y)))e.preventDefault();
  });
  // Wait for a one-finger tap or drag so a second finger can claim the
  // gesture before the first adds a vertex, picks an endpoint or edits text.
  const touches=new Map();
  let pendingTouch=null,touchGesture=false,pinch=null;
  function touchGeometry(){
    const [a,b]=touches.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))}:null;
  }
  stage.onpointerdown=e=>{
    if(e.pointerType!=='touch'){if(!touches.size)beginStagePress(e);return;}
    if(drag&&!touches.size)return;
    touches.set(e.pointerId,xy(e));
    stage.setPointerCapture(e.pointerId);e.preventDefault();
    if(touches.size===1&&!touchGesture){
      if(heightGrip.contains(e.target))beginStagePress(e);else pendingTouch=e;
      return;
    }
    if(!touchGesture){
      pendingTouch=null;touchGesture=true;
      lastTextPress=null;lastNodeTap=null;lastPathTap=null;lastFolderTap=null;groupEdgeTap=null;
      touchRelease.clear();
      if(drag)done({pointerId:drag.ptr,type:'pointercancel'});
      // done() releases capture for a drag; keep the finger tracked as a
      // gesture input rather than letting it become a new canvas press.
      for(const id of touches.keys())stage.setPointerCapture(id);
    }
    pinch=touchGeometry();
  };
  stage.onpointermove=e=>{
    if(e.pointerType!=='touch'){if(!touches.size)moveStagePress(e);return;}
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,xy(e));
    if(touchGesture){
      const next=touchGeometry();
      if(pinch&&next)zoom(next.span/pinch.span,pinch,next);
      pinch=next;return;
    }
    if(pendingTouch?.pointerId===e.pointerId){
      if(Math.hypot(e.clientX-pendingTouch.clientX,e.clientY-pendingTouch.clientY)<7)return;
      const press=pendingTouch;pendingTouch=null;
      // These tools have tap-only actions. A swipe must not create or connect.
      if(['node','edge','connector','text'].includes(mode))return;
      beginStagePress(press);
    }
    moveStagePress(e);
  };
  function endStagePress(e){
    if(e.pointerType!=='touch'){done(e);return;}
    if(!touches.has(e.pointerId))return;
    // An active capture can be re-established when a second finger arrives.
    if(e.type==='lostpointercapture'&&stage.hasPointerCapture(e.pointerId))return;
    touches.delete(e.pointerId);
    if(touchGesture){
      pinch=touchGeometry();
      if(!touches.size)touchGesture=false;
      return;
    }
    if(pendingTouch?.pointerId===e.pointerId){
      const press=pendingTouch;pendingTouch=null;
      if(e.type==='pointerup')beginStagePress(press);
    }
    done(e);
    const release=touchRelease.get(e.pointerId);
    touchRelease.delete(e.pointerId);
    if(e.type==='pointerup')release?.(e);
  }
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=endStagePress;
  stage.addEventListener('wheel',e=>{
    if(!e.deltaY)return;
    e.preventDefault();if(drag)return; // A concurrent zoom would distort an active drag.
    const units=e.deltaMode===1?16:e.deltaMode===2?extents().h:1;
    zoom(Math.exp(-.0022*Math.max(-160,Math.min(160,e.deltaY*units))),xy(e));
  },{passive:false});
  function cancelMarquee(){const d=drag;drag=null;d.ui.end();if(stage.hasPointerCapture(d.ptr))stage.releasePointerCapture(d.ptr);}
  stage.onkeydown=e=>{
    if(e.key==='Escape'&&drag?.kind==='canvasHeight'){e.preventDefault();e.stopPropagation();done({pointerId:drag.ptr,type:'cancel'});return;}
    if(e.defaultPrevented||e.isComposing||e.target!==stage)return;
    if(!drag&&studioCommand(e)&&!e.shiftKey&&physicalKey(e,'KeyA','a')){
      e.preventDefault();
      selectAllInLayer();
      return;
    }
    if(!drag&&mode==='select'&&studioCommand(e)&&physicalKey(e,'KeyG','g')){
      const group=activeGroup();
      if(e.shiftKey&&group!==-1){e.preventDefault();ungroup(group);stage.focus({preventScroll:true});return;}
      if(!e.shiftKey&&group===-1&&total()>1){e.preventDefault();makeGroup();stage.focus({preventScroll:true});return;}
    }
    if(e.key==='Escape'&&pathPlacement){e.preventDefault();setPathPlacement(false);return;}
    if(e.key==='Escape'&&drag?.kind==='edgeCurve'){e.preventDefault();e.stopPropagation();done({pointerId:drag.ptr,type:'cancel'});return;}
    if(!drag&&edgeCurves.armed(edgeCurves.activeId())&&['Enter','Escape'].includes(e.key)){
      e.preventDefault();e.stopPropagation();if(e.key==='Enter')edgeCurves.insert();else{edgeCurves.disarm();inspect();}return;
    }
    if(e.key==='Escape'&&cancelPenDrag()){e.preventDefault();e.stopPropagation();return;}
    if(e.key==='Escape'&&(drag?.kind==='nodeResize'||drag?.kind==='objectResize'||drag?.kind==='pathHandle')){e.preventDefault();e.stopPropagation();done({pointerId:drag.ptr,type:'cancel'});return;}
    if(drag?.kind==='marquee'&&e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelMarquee();return;}
    if(drag||e.ctrlKey||e.metaKey||e.altKey)return;
    if(!e.shiftKey){
      const shortcut=Object.entries(toolShortcuts).find(([,key])=>e.code==='Key'+key||e.key.toUpperCase()===key);
      if(shortcut){
        e.preventDefault();
        if(shortcut[0]!==mode)choose(shortcut[0]);
        return;
      }
    }
    if(['+','=','-','0','1'].includes(e.key)){e.preventDefault();if(e.key==='0')fit();else if(e.key==='1')resetView();else zoom(e.key==='-'?1/1.25:1.25);return;}
    if(e.key==='Escape'){if(mode!=='select'||multi||total()||selectedShape!==null||selectedConnector!==null){e.preventDefault();e.stopPropagation();choose('select');if(multi)setMulti(false);select(null);}return;}
    if(mode==='pan'){
      const pan={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(pan){e.preventDefault();const k=(e.shiftKey ? .25 : .07)/camera.z;fitted=false;camera.x+=pan[0]*k;camera.y+=pan[1]*k;renderCamera();}return;
    }
    if(mode==='path'&&(e.key==='Enter'||e.key==='Backspace'||e.key==='Delete')){
      e.preventDefault();if(e.key==='Enter')pen.finish(e.shiftKey);else pen.back();return;
    }
    if(mode==='node'&&e.key==='Enter'){e.preventDefault();const {w,h}=extents(),q=toGraph(w/2,h/2);addAtView(q.x,q.y);return;}
    if(isShapeTool(mode)&&e.key==='Enter'){e.preventDefault();const {w,h}=extents();addShape(defaultShape(mode,shapePoint({x:w/2,y:h/2})));return;}
    if(mode==='select'&&(e.key==='Delete'||e.key==='Backspace')&&edgeCurves.removePoint()){e.preventDefault();return;}
    if(selectedConnector!==null&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();removeConnector();return;}
    if(selectedShape!==null&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();if(!deleteFocusedPathPoint())removeShape();return;}
    if(mode==='edge'&&e.key==='Enter'&&selectedNodes.size===1){e.preventDefault();connect(selectedNodes.values().next().value);return;}
    if((e.key==='Delete'||e.key==='Backspace')&&total()){e.preventDefault();removeSelected();return;}
    if(activeFolder&&layerFolderIndices(graph,activeFolder).some(i=>graph.layers[i].locked)&&e.key.startsWith('Arrow'))return;
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta&&selectedShapes.size){
      e.preventDefault();record(stage);const k=e.shiftKey?5:1;moveSelectedObjects(groupPoints(),groupShapes(),k*delta[0],readY(k*delta[1]));
      inspect();commit();if(selectedNodes.size&&!activeFolder)startForce(false,false,selectedNodes);return;
    }
    if(delta&&selectedShape!==null){
      e.preventDefault();record(stage);const k=e.shiftKey?5:1;
      graph.shapes[selectedShape]=translateShape(graph.shapes[selectedShape],k*delta[0],readY(k*delta[1]));commit();return;
    }
    if(delta&&selectedNodes.size){
      e.preventDefault();record(stage);const k=e.shiftKey?5:1;
      moveGroup(groupPoints(),k*delta[0],readY(k*delta[1]));
      inspect();commit();if(!activeFolder)startForce(false,false,selectedNodes);}
  };
  function historyKeys(e){
    const direction=canvasHistoryDirection(e);
    if(e.defaultPrevented||host.closest('[hidden]')||!direction||drag||gallery.open||graphInsertDialog?.open)return;
    const target=e.target;
    if(!(target instanceof Element))return;
    const inside=target.closest('.gs-workspace')===root;
    const dialog=root.closest('.gs-dialog[open]');
    const pageFocus=(target===document.body||target===document.documentElement)&&
      document.body.matches('.gs-page')&&!document.querySelector('dialog[open]');
    if(!inside&&target!==dialog&&!pageFocus)return;
    e.preventDefault();travel(direction==='redo');
  }
  document.addEventListener('keydown',historyKeys);
  function insertGraph(source,options){
    finishForce();
    if(!canInsertOnLayer('group'))throw Error(status.textContent);
    const result=composeGraphInsertion(graph,source,{...options,nativeLayer:true});
    const assembled=clone(graph),owner=layerForInsert('group',assembled);
    const existing=new Set(drawableRefs(graph).map(layerKey));
    if(hasNeutralDrawingPlaceholder(graph))existing.delete('node:canvas');
    const appended=drawableRefs(result.document).filter(ref=>!existing.has(layerKey(ref)));
    const decor=appended.filter(([type])=>type!=='node'&&type!=='edge');
    if(assembled.layers.length+decor.length>MAX_DRAWING_LAYERS)throw Error('Давхаргын тоо хэтэрсэн.');
    owner.members.push(...appended.filter(([type])=>type==='node'||type==='edge'));
    owner.indexBase=source.layers?.find(row=>row.members.some(([k])=>k==='node'))?.indexBase??(source.nodes[0]?.label==='0'?0:1);
    const mainIndex=assembled.layers.indexOf(owner);
    documentLayersForScene(assembled,decor);
    result.document.layers=assembled.layers;delete result.document.layerOrder;
    const added=graphLayerTopology(result.document,['layer',mainIndex]);
    if(added?.nodes.some(n=>hasVertexLabel(added.nodes,n.label,n.id)))throw Error(duplicateLabel());
    splitGraphForLibrary(result.document);
    record();graph=result.document;clear();choose('select');pickLayer({type:'layer',i:mainIndex},false);
    renderList();inspect();commit();say('Графыг одоогийн самбарт орууллаа.');
    return mainIndex;
  }
  function openGraphInsert(trigger){
    if(disposed||graphInsertDialog?.open)return;
    finishForce();
    graphInsertDialog=openGraphInsertDialog({within:root,artboard:!!graph.artboard,insert:insertGraph,
      library:graphLibrary,revealRequired:needsTopologyReveal(graph),trigger,onClose:()=>{graphInsertDialog=null;}});
  }
  let initialView=true;
  const observer=new ResizeObserver(()=>{
    if(stage.clientWidth&&stage.clientHeight){
      if(fitted)camera=fitCamera();
      else if(initialView)openView();
      initialView=false;
    }
    paint();
  });
  const repaintForLanguage=()=>{if(!disposed){toolOptions.labelSelection();labelViewIcons();tableSession?.refresh?.();paint();}};
  window.addEventListener('erdene:site-language',repaintForLanguage);
  observer.observe(stage);inspect();choose('select');openView();updateHistory();
  return {insertGraph,openGraphInsert,requiresTopologyReveal:()=>needsTopologyReveal(graph),closeGraphInsert(){graphInsertDialog?.close();},value({finishMotion=true}={}){if(finishMotion)finishForce();validate(graph);return clone(graph);},
    finishMotion:finishForce,replace(doc){validate(doc);documentGeneration++;if(mode==='path')choose('select');record();forceNodes.clear();graph=clone(doc);activeLayer=null;openFolders.clear();clear();first=null;firstConnectorEnd=null;openView();renderList();inspect();commit();say('Граф орууллаа.');},
    message:say,destroy(){disposed=true;gallery.destroy();graphInsertDialog?.close();cancelAnimationFrame(penFrame);cancelAnimationFrame(forceFrame);forceRuns.clear();setFullscreen(false,false);releaseSpace();
      smallInspector.removeEventListener('change',onInspectorMedia);window.removeEventListener('erdene:site-language',repaintForLanguage);
      document.removeEventListener('pointerdown',dismissPopovers,true);
      smallInspector.removeEventListener('change',placeViewControls);mobileView?.cleanup();
      document.removeEventListener('keydown',historyKeys);
      document.removeEventListener('pointerdown',interruptNodeTap,true);document.removeEventListener('keydown',interruptNodeTap,true);
      document.removeEventListener('keydown',spaceDown);document.removeEventListener('keyup',spaceUp);
      window.removeEventListener('blur',releaseSpace);document.removeEventListener('visibilitychange',onVisibility);
      observer.disconnect();stopSliderObserver();stopPaneSplitter();stopLayerDock();cancelAnimationFrame(frame);root.remove();}};
}

export function openTutorialGraph(block, apply, opener, {onChange,restoreFocus=true}={}) {
  validate(block);
  if(!document.querySelector('link[data-graph-studio-css]')){
    const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./graph-studio.css?v=219',import.meta.url).href;css.dataset.graphStudioCss='';document.head.append(css);
  }
  const dialog=tag('dialog','gs-dialog gs-lesson-dialog');dialog.setAttribute('aria-label','Graph Visualizer Studio');
  const head=tag('header','gs-lesson-header'),brand=tag('div','gs-product-brand'),logo=tag('span','gs-product-home','e.');
  logo.setAttribute('aria-hidden','true');brand.append(logo,tag('h2','','Graph Studio'));
  const actions=tag('div','gs-io gs-lesson-actions'),feedback=tag('p','gs-lesson-feedback');feedback.setAttribute('role','alert');feedback.hidden=true;
  let studio;
  function close(){dialog.close();}
  function fail(message){feedback.textContent=message;feedback.hidden=false;}
  const cancel=button('Болих',close),save=button('Хэрэглэх',()=>{
    feedback.hidden=true;
    try{const result=studio.value();if(!opener.isConnected||opener.disabled||!apply(result)){fail('Засвар түгжигдсэн эсвэл хичээл өөрчлөгдсөн байна. Графыг хичээлд оруулаагүй.');return;}close();}
    catch(err){fail(err.message);}
  },'gs-primary');
  actions.append(cancel,save);head.append(brand,actions);dialog.append(head,feedback);document.body.append(dialog);dialog.showModal();
  studio=mountGraphStudio(dialog,block,{onChange});
  dialog.onclose=()=>{studio.destroy();dialog.remove();if(restoreFocus){if(opener.isConnected)opener.focus();else document.querySelector('[data-open-graph-studio]')?.focus();}};
  return dialog;
}
