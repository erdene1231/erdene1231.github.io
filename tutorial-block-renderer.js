import {LESSON_TABLE_DESIGN,LESSON_GRID_DESIGN,tableDesignFill,matchingTableDesign,tableThemePair,pairedTablePaint,lessonTableArtboard,lessonTableShape,tutorialReaderTableArtboard,tutorialReaderTableShape,authoredTableColorPair} from './graph-table-presets.js?v=2';
import {edgeWeightMetrics,vertexNoteMetrics} from './graph-text-metrics.js?v=1';
import {appendTutorialGraphAction} from './tutorial-graph-studio.js?v=179';
import {usesLayerPaint} from './graph-layer-order.js?v=165';
import {imageDescription} from './graph-raster-image.js?v=156';
import {renderConnectors,isVertexEndpoint,connectorVisible,describeConnector} from './graph-connectors.js?v=164';
import {isDataShape,dataDescription} from './graph-data-shapes.js?v=157';
import {enhanceGraphHtmlMath} from './graph-math-label.js?v=149';
import {styleResponsiveReaderNode} from './graph-node-geometry.js?v=164';
import {renderGraphArtboard} from './graph-artboard.js?v=176';
import {renderSegmentTree} from './tutorial-segment-tree.js?v=128';
import {shapeElement} from './graph-shapes.js?v=165';
import {edgeMode} from './graph-edge-routes.js?v=164';
import {renderQuiz} from './tutorial-quiz.js?v=95';
import {compactNativeLessonGrid} from './tutorial-native-grid.js?v=158';
import {renderGridRows,renderGridHeaders,prepareGridTable,gridTextColor} from './tutorial-grid.js?v=145';
import {positionGraphLabels,positionGraphArrows} from './tutorial-graph.js?v=179';
import {safeLink,validateExtendedBlock} from './tutorial-blocks.js?v=168';
import {tutorialImageUrl} from './tutorial-media.js?v=168';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function visualCaption(b,side){
 const above=side==='above',value=above?b.captionAbove:b.caption;
 return value?.trim()?node(above?'p':'figcaption',value,'lesson-visual-caption lesson-visual-caption-'+side):null;
}
export function appendInline(parent,content){
 for(const run of content||[]){let e=document.createTextNode(run.text);for(const mark of run.marks||[]){const tag={bold:'strong',italic:'em',underline:'u',strike:'s',code:'code'}[mark];if(tag){const wrap=node(tag);wrap.append(e);e=wrap;}}
  const href=run.href&&safeLink(run.href);if(href){const a=node('a');a.href=href;if(!href.startsWith('#')){a.target='_blank';a.rel='noopener noreferrer';}a.append(e);e=a;}parent.append(e);
 }
}
// Older tutorial tables use the same fills as Studio designs, at lowest
// precedence. Work on reader DOM only so authored drafts and rows are intact.
function styleLessonTable(table,block,design){
 const hasHead=!!table.tHead;
 const cellColors=Object.fromEntries((block.gridPresentation?.colors||[]).filter(({row})=>row>=0).map(({row,col,color})=>[row+','+col,color]));
 const existing=matchingTableDesign({rows:block.rows,cellColors,colLabels:hasHead,merges:[],cellHighlights:[]});
 const selected=existing||design;
 table.dataset.lessonTableDesign=selected;
 for(const row of table.rows){
  const r=row.parentElement===table.tHead?-1:row.rowIndex-(table.tHead?.rows.length??0);
  const fill=tableDesignFill(selected,r,hasHead);
  const pair=tableThemePair(selected,r,hasHead);
  for(const cell of row.cells){
   if(cell.classList.contains('highlight'))continue;
   const raw=cellColors[r+','+(cell.dataset.gridCol??cell.cellIndex)]?.toLowerCase();
   if(cell.style.backgroundColor&&(!existing||raw!==fill))continue;
   pairedTablePaint(cell,'background-color',pair);
   pairedTablePaint(cell,'color',pair.map(gridTextColor));
  }
 }
}
// Do not invent fills on the lesson reader. Statements, editor previews,
// and the original Graph Studio data still use their existing behavior.
function styleAuthoredLessonGrid(table,block,studioTable=false){
 table.dataset.tutorialAuthoredCells='';
 table.style.background='transparent';
 for(const section of [table.tHead,...table.tBodies])if(section)section.style.background='transparent';
 const hasHead=!!table.tHead;
 const colors=Object.fromEntries((block.gridPresentation?.colors||[]).map(({row,col,color})=>[row+','+col,color]));
 const design=matchingTableDesign({rows:block.rows,cellColors:Object.fromEntries(Object.entries(colors).filter(([key])=>!key.startsWith('-1,'))),colLabels:hasHead,merges:[],cellHighlights:[]});
 if(design)table.dataset.lessonTableDesign=design;
 for(const row of table.rows){
  row.style.background='transparent';
  const r=row.parentElement===table.tHead?-1:row.rowIndex-(table.tHead?.rows.length??0);
  for(const cell of row.cells){
   const color=colors[r+','+(cell.dataset.gridCol??cell.cellIndex)]?.toLowerCase();
   const preset=tableDesignFill(design,r,hasHead);
   const pair=(color&&color===preset||!color&&studioTable&&r===-1&&design)
    ?tableThemePair(design,r,hasHead):authoredTableColorPair(color);
   if(pair){
    pairedTablePaint(cell,'background-color',pair);
    pairedTablePaint(cell,'color',pair.map(gridTextColor));
   }else if(!cell.classList.contains('highlight'))cell.style.background='transparent';
  }
 }
}
function renderSemanticTable(block,parent,serif=false){
 const wrap=node('div',undefined,'tutorial-table-wrap'),table=node('table');
 if(serif) table.style.fontFamily='"Times New Roman", Georgia, serif';
 renderGridHeaders(table.createTHead(),block);
 const body=table.createTBody();
 if(block.gridPresentation!==undefined){
  prepareGridTable(table,block);
  renderGridRows(body,block);
 }else{
  for(const cells of block.rows){
   const row=body.insertRow();
   for(const cell of cells)row.insertCell().textContent=cell;
  }
 }
 styleLessonTable(table,block,LESSON_TABLE_DESIGN);
 wrap.append(table);parent.append(wrap);
}

export function renderExtendedBlock(b,parent,lang='mn',options={}){
 if(!b||typeof b!=='object'){parent.append(node('aside',lang==='en'?'This content needs a review.':'Энэ агуулгын хэсгийг шалгах шаардлагатай.','tutorial-note'));return true;}
 const authored=!!options.readerUi;
 const semantic=b.type==='table'||b.lessonGrid?.kind==='table';
 const transferDesign=semantic?LESSON_TABLE_DESIGN:authored?null:LESSON_GRID_DESIGN;
 if(b.type==='table'){
  renderSemanticTable(b,parent);
  if(!options.draftPreview)appendTutorialGraphAction(parent,b,lang,{tableDesign:transferDesign});
  return true;
 }
 if(!['rich','heading','quote','callout','checklist','divider','image','diagram','problem','tutorial','quiz'].includes(b.type))return false;
 try{validateExtendedBlock(b);}catch{parent.append(node('aside',lang==='en'?'This block needs an editor review.':'Энэ block-ийн тохиргоог editor дээр шалгана уу.','tutorial-note'));return true;}
 if(b.type==='quiz')renderQuiz(b,parent,lang,options.typeset);
 else if(b.type==='rich'){const p=node('p',undefined,'rich-text');appendInline(p,b.content);parent.append(p);}
 else if(b.type==='heading'){// Article title remains the only page-level H1.
  const h=node('h'+Math.max(2,b.level),b.text,'block-heading level-'+b.level);parent.append(h);
 }
 else if(b.type==='quote'){const q=node('blockquote');if(b.content)appendInline(q,b.content);else q.textContent=b.text;parent.append(q);}
 else if(b.type==='callout'){const box=node('aside',undefined,'tutorial-callout tone-'+b.tone);if(b.title)box.append(node('strong',b.title));const p=node('p');if(b.content)appendInline(p,b.content);else p.textContent=b.text;box.append(p);parent.append(box);}
 else if(b.type==='divider')parent.append(node('hr'));
 else if(b.type==='checklist'){const list=node('ul',undefined,'content-checklist');for(const item of b.items){const li=node('li'),input=node('input');input.type='checkbox';input.disabled=true;input.checked=item.checked;li.append(input,node('span',item.text));list.append(li);}parent.append(list);}
 else if(b.type==='image'){
  const figure=node('figure',undefined,'tutorial-image align-'+b.align);figure.style.width=b.width+'%';const img=node('img');img.alt=b.alt;img.loading='lazy';img.decoding='async';const status=node('p',lang==='en'?'Loading image…':'Зургийг ачаалж байна…','muted');figure.append(img,status);const above=visualCaption(b,'above'),below=visualCaption(b,'below');if(above)figure.prepend(above);if(below)figure.append(below);parent.append(figure);
  function showFailure(){status.replaceChildren(node('span',lang==='en'?'Image unavailable. ':'Зураг одоогоор боломжгүй. '));if(!status.isConnected)figure.append(status);const retry=node('button',lang==='en'?'Retry':'Дахин оролдох');retry.type='button';retry.onclick=load;status.append(retry);}
  function load(){if(b.assetPath){img.onload=()=>status.remove();img.onerror=showFailure;img.src=new URL('./'+b.assetPath,import.meta.url).href;return;}status.textContent=lang==='en'?'Loading image…':'Зургийг ачаалж байна…';void tutorialImageUrl(options.client,b.path,options.viewerId,options.adminPreview).then(url=>{if(!figure.isConnected)return;img.onload=()=>status.remove();img.onerror=showFailure;img.src=url;}).catch(showFailure);}load();
 }
 else if(b.type==='tutorial'){const a=node('a',b.label||b.tutorialId,'inline-tutorial-link');a.href='#tutorial/'+b.tutorialId;parent.append(a);}
 else if(b.type==='problem'){if(options.learning?.renderEmbeddedProblem)options.learning.renderEmbeddedProblem(b.problemKey,parent,lang);else parent.append(node('p',(lang==='en'?'Linked problem is unavailable: ':'Холбосон бодлого одоогоор боломжгүй: ')+b.problemKey,'learning-note'));}
 else if(b.type==='diagram'){
  const figure=node('figure',undefined,'tutorial-diagram');figure.setAttribute('aria-label',b.caption||b.kind);const high=new Set(b.highlights||[]);
  if(b.artboard?.font==='serif')figure.style.fontFamily='"Times New Roman", Georgia, serif';
  const compact=compactNativeLessonGrid(b);
  if(compact?.type==='table'){
   const above=visualCaption(b,'above'),below=visualCaption(b,'below'),framed=!!(above||below),target=framed?figure:parent;
   if(above)target.append(above);
   renderSemanticTable(compact,target,b.artboard?.font==='serif');
   if(below)target.append(below);
   if(framed)parent.append(target);
   if(!options.draftPreview)appendTutorialGraphAction(parent,b,lang,{tableDesign:transferDesign});
   return true;
  }
  if(compact){
    // No second drawing: the semantic reader is derived from the editable
    // Studio table. Keep its original intrinsic width + overflow on mobile.
    const wrap=node('div',undefined,'diagram-grid-wrap'),table=node('table',undefined,'diagram-grid');
    prepareGridTable(table,compact);
    if(compact.colLabels){
      const head=table.createTHead(),row=head.insertRow();
      compact.colLabels.forEach((label,i)=>{const th=node('th',label);th.scope='col';
        if(compact.colLabelFontSizes?.[i]!==undefined)th.style.fontSize=compact.colLabelFontSizes[i]+'px';row.append(th);});
    }
    renderGridRows(compact.colLabels?table.createTBody():table,compact);if(authored)styleAuthoredLessonGrid(table,compact,true);else styleLessonTable(table,compact,LESSON_GRID_DESIGN);wrap.append(table);figure.append(wrap);
  }
  else if(b.segmentTree){figure.classList.add('segment-tree-figure');figure.append(renderSegmentTree(b,lang));}
  else if(b.artboard||usesLayerPaint(b)){
    figure.classList.add('tutorial-artboard');
    // An authored paint stack needs one drawing surface; legacy unlayered
    // blocks continue to use the fluid HTML + SVG renderer below.
    const doc=b.artboard?b:{...b,artboard:{width:600,height:320}};
    figure.append(renderGraphArtboard(authored?tutorialReaderTableArtboard(doc):lessonTableArtboard(doc),{lang,label:b.caption}));
  }
  else if(['array','dp'].includes(b.kind)){const wrap=node('div',undefined,'diagram-grid-wrap'),table=node('table',undefined,'diagram-grid');prepareGridTable(table,b);renderGridRows(table,b);if(authored)styleAuthoredLessonGrid(table,b);else styleLessonTable(table,b,LESSON_GRID_DESIGN);wrap.append(table);figure.append(wrap);}
  else {const labels=[],arrows=[],canvas=node('div',undefined,'diagram-graph'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 600 320');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');const positions=new Map(),vertexElements=new Map(),nodesById=new Map(b.nodes.map(n=>[n.id,n])),fullDomain=!!b.shapes?.length||b.nodes.some(n=>[n.x,n.y].some(v=>v<5||v>95)),display=v=>fullDomain?10+v*.8:v;
    if(!b.shapesOnly){b.nodes.forEach((n,i)=>{const angle=2*Math.PI*i/b.nodes.length-Math.PI/2;positions.set(n.id,{x:display(n.x??50+38*Math.cos(angle)),y:display(n.y??50+35*Math.sin(angle))});});for(const[index,[a,z]]of b.edges.entries()){const p=positions.get(a),q=positions.get(z),line=document.createElementNS('http://www.w3.org/2000/svg','line');line.dataset.graphEdge='';line.setAttribute('x1',p.x*6);line.setAttribute('y1',p.y*3.2);line.setAttribute('x2',q.x*6);line.setAttribute('y2',q.y*3.2);const style=b.edgeStyles?.[index]||{};if(style.color)line.style.stroke=style.color;if(style.width!==undefined)line.style.strokeWidth=style.width+'px';const {start,end}=edgeMode(b,index),makeArrow=(side)=>{const open=style.arrowhead==='open',arrow=document.createElementNS(svg.namespaceURI,open?'polyline':'polygon');arrow.classList.add('graph-arrow');arrow.dataset.arrowEnd=side;arrow.style.fill=open?'none':style.color||'var(--muted)';if(open){arrow.style.stroke=style.color||'var(--muted)';arrow.style.strokeWidth=(style.width??1.5)+'px';arrow.style.strokeLinejoin='round';arrow.setAttribute('vector-effect','non-scaling-stroke');}svg.append(arrow);return arrow;};arrows.push({line,startArrow:start?makeArrow('start'):null,arrow:end?makeArrow('end'):null,from:a,to:z,arrowSize:style.arrowSize});svg.append(line);if(style.label){const text=node('span',style.label,'graph-edge-label');const {size,dy}=edgeWeightMetrics(style,nodesById.get(a),nodesById.get(z));text.style.fontSize=size+'px';enhanceGraphHtmlMath(text,style.label);text.style.color=style.color||'var(--ink)';canvas.append(text);labels.push({element:text,x:(p.x+q.x)/2,y:(p.y+q.y)/2,dx:style.labelDx||0,dy});}}canvas.append(svg);for(const n of b.nodes){const p=positions.get(n.id),item=node('span',n.label,'diagram-node'+(high.has(n.id)?' highlight':''));if(n.color)item.style.background=n.color;if(n.textColor)item.style.color=n.textColor;item.dataset.nodeId=n.id;styleResponsiveReaderNode(item,n);enhanceGraphHtmlMath(item,n.label);vertexElements.set(n.id,item);item.style.left=p.x+'%';item.style.top=p.y+'%';canvas.append(item);if(n.annotation){const annotation=node('span',n.annotation,'graph-annotation');const {size,dy}=vertexNoteMetrics(n);annotation.style.fontSize=size+'px';enhanceGraphHtmlMath(annotation,n.annotation);annotation.style.left=p.x+'%';annotation.style.top=p.y+'%';annotation.style.transform='translate(calc(-50% + '+(n.annotationDx||0)+'px),calc(-50% + '+dy+'px))';if(n.annotationColor)annotation.style.color=n.annotationColor;canvas.append(annotation);labels.push({element:annotation,x:p.x,y:p.y,dx:n.annotationDx||0,dy});}}}else canvas.append(svg);figure.append(canvas);const description=node('ul',undefined,'graph-accessible-summary');if(!b.shapesOnly)for(const[i,[a,z]]of b.edges.entries()){const from=b.nodes.find(n=>n.id===a),to=b.nodes.find(n=>n.id===z),label=b.edgeStyles?.[i]?.label;description.append(node('li',from.label+(' '+edgeMode(b,i).symbol+' ')+to.label+(label?' : '+label:'')));}for(const shape of b.shapes||[]){const value=isDataShape(shape.type)?dataDescription(shape):shape.type==='image'?imageDescription(shape,document.documentElement?.lang==='en'):shape.text;if(value)description.append(node('li',value));}
    const shown=(b.connectors??[]).filter(c=>connectorVisible(b,c));
    for(const c of shown)description.append(node('li',describeConnector(b,c,lang)));
    figure.append(description);
    const shapeLayer=b.shapes?.length?document.createElementNS(svg.namespaceURI,'g'):null;
    if(shapeLayer){shapeLayer.setAttribute('class','graph-shape-overlay');svg.prepend(shapeLayer);}
    let previousW=0,previousH=0,previousPorts='';
    const vertexIds=new Set(shown.flatMap(c=>[c.from,c.to]).filter(isVertexEndpoint));
    const connectorLayer=shown.length?document.createElementNS(svg.namespaceURI,'g'):null;
    positionGraphLabels(canvas,labels,()=>{
      if(!b.shapesOnly)positionGraphArrows(canvas,arrows,b,labels,fullDomain ? .8 : 1);
      if(!shapeLayer)return;
      const w=canvas.clientWidth,h=canvas.clientHeight,changed=w!==previousW||h!==previousH;
      const frame={x:w*.1,y:h*.1,w:w*.8,h:h*.8};
      if(changed){
        previousW=w;previousH=h;
        // Preserve native stroke weights/circular corners in non-uniform viewports.
        shapeLayer.setAttribute('transform',`scale(${600/w} ${320/h})`);
        shapeLayer.replaceChildren(...b.shapes.map(shape=>shapeElement(authored?tutorialReaderTableShape(shape):lessonTableShape(shape),frame,'var(--ink)')));
        if(connectorLayer)shapeLayer.append(connectorLayer);
      }
      if(!connectorLayer)return;
      const nodeBounds=new Map();
      // The legacy reader uses HTML nodes, whose width may change after font
      // loading even when the canvas did not resize. Track only linked nodes.
      const box=vertexIds.size?canvas.getBoundingClientRect():null;
      for(const id of vertexIds){
        const n=vertexElements.get(id),r=n?.getBoundingClientRect();if(!r?.width||!r.height)continue;
        const {nodeForm,corner}=n.dataset;
        nodeBounds.set(id,{x:(r.left+r.right)/2-box.left,y:(r.top+r.bottom)/2-box.top,rx:r.width/2,ry:r.height/2,
          boxed:nodeForm!=='circle',corner:nodeForm?+corner||0:Math.min(30,r.width/2,r.height/2)});
      }
      const ports=JSON.stringify([...nodeBounds]);
      if(changed||ports!==previousPorts)connectorLayer.replaceChildren(renderConnectors(b,frame,{ink:'var(--ink)',nodeBounds}));
      previousPorts=ports;
    });}
  const above=visualCaption(b,'above'),below=visualCaption(b,'below');if(above)figure.prepend(above);if(below)figure.append(below);parent.append(figure);
  if(!options.draftPreview)appendTutorialGraphAction(parent,b,lang,{tableDesign:transferDesign});
 }
 return true;
}
