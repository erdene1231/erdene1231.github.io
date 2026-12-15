import {lessonTableArtboard} from './graph-table-presets.js?v=1';
import {isGraphDiagram,splitGraphForLibrary} from './graph-format.js?v=168';
import {graphMathRuns} from './graph-math-label.js?v=149';
import {validDataShape,validTable} from './graph-data-shapes.js?v=157';
import {validateGridDocument,validateGridPresentation} from './tutorial-grid.js?v=145';
import {markNativeLessonGrid,semanticCellCompatible} from './tutorial-native-grid.js?v=158';
import {graphPopupFallback} from './graph-local-workspace.js?v=153';

const text={
 mn:{button:'Graph Studio-д харах',title:'Тусдаа табд засварлах хуулбар нээнэ. Хичээлийн эх зураг өөрчлөгдөхгүй.',
  opened:'Хуулбарыг тусдаа табд нээлээ.',blocked:'Шинэ таб автоматаар нээгдээгүй.',link:'Хуулбарыг Graph Studio-д нээх',
  invalid:'Энэ диаграммыг алдагдалгүйгээр Graph Studio-д нээх боломжгүй.',storage:'Хуулбарыг энэ хөтөч дээр хадгалж чадсангүй. Хөтчийн хадгалах эрх, сул зайг шалгана уу.'},
 en:{button:'View in Graph Studio',title:'Open an editable copy in a new tab without changing the lesson.',
  opened:'Opened a copy in a new tab.',blocked:'The new tab did not open automatically.',link:'Open the copy in Graph Studio',
  invalid:'This diagram cannot be opened in Graph Studio without losing information.',storage:'Could not save a copy in this browser. Check storage permissions and available space.'}
};

// Unlike editable graph/tree blocks, legacy array/DP blocks can describe
// colored grids and even interactive segment trees. Never export a stripped
// approximation that silently drops traversal, highlighting or cell content.
export function asTable(block,headerSizes={}){
 if(block?.type!=='diagram'||!['array','dp'].includes(block.kind)||Object.keys(block).some(k=>
   !['type','kind','key','caption','rows','gridPresentation','highlights','colLabels'].includes(k)))return null;
 try{validateGridPresentation(block);}catch{return null;}
 const rows=block.rows,merges=(block.gridPresentation?.merges||[]).map(m=>[m.row,m.col,m.rowSpan,m.colSpan]);
 if(!validTable(rows,merges))return null;
 const cellFontSizes=Object.fromEntries((block.gridPresentation?.fontSizes||[]).map(({row,col,size})=>[row+','+col,size]));
 // The Studio deliberately renders only dollar-delimited TeX. Leave older
 // delimiter styles and ambiguous unmatched dollars in their native reader.
 const all=block.colLabels===undefined?rows:[block.colLabels,...rows];
 if(!all.every(row=>Array.isArray(row)&&row.every(t=>typeof t==='string')))return null;
 const runs=all.map(row=>row.map(val=>graphMathRuns(val)));
 if(all.some((row,r)=>row.some((val,c)=>/\\\(|\\\[/.test(val)||runs[r][c].some(run=>run.text?.includes('$')))))return null;
 // The legacy reader can show each distinct text/size inside a merged
 // region. Studio draws only its origin: decline this conversion if doing
 // so would discard a visible run (including automatic vs explicit sizes).
 for(const [r,c,h,w] of merges)for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)
   if(rows[y][x]!==rows[r][c]||cellFontSizes[y+','+x]!==cellFontSizes[r+','+c])return null;
 const cols=rows[0].length,h=rows.length;
 const cellColors=Object.fromEntries((block.gridPresentation?.colors||[]).map(({row,col,color})=>[row+','+col,color]));
 if(block.highlights!==undefined&&(!Array.isArray(block.highlights)||!block.highlights.every(k=>typeof k==='string'&&k.split(':').length===2&&!k.includes(','))))return null;
 const cellHighlights=(block.highlights||[]).map(k=>k.replace(':',','));
 let cellW=48,cellH=48;
 all.forEach((row,r)=>row.forEach((_,c)=>{
   const size=(block.colLabels&&r===0?headerSizes[c]:cellFontSizes[(r-(block.colLabels?1:0))+','+c])??16,parts=runs[r][c];
   // Bounding auto-sized math uses the rendered glyphs, not the TeX source.
   // Avoid refusing a compact fraction just because its source has many bytes.
   const chars=parts.reduce((n,run)=>n+(run.text!==undefined?[...run.text].length:Math.min(12,[...run.tex].length)),0);
   cellW=Math.max(cellW,(chars+2)*size*.75);
   cellH=Math.max(cellH,size*(parts.some(p=>p.tex!==undefined)?1.9:1.35)+8);
 }));
 const tracks=h+(block.colLabels?1:0);
 // Table labels use full strings, fitting automatic sizes when the artboard is constrained.
 cellW=Math.min(cellW,1576/cols);cellH=Math.min(cellH,1176/tracks);
 const width=Math.ceil(Math.max(240,cols*cellW+24)),height=Math.ceil(Math.max(160,tracks*cellH+24));
 const w=100*cols*cellW/width,hh=100*tracks*cellH/height;
 const shape={type:'table',rows,merges,...(Object.keys(cellFontSizes).length?{cellFontSizes}:{}),
   ...(Object.keys(cellColors).length?{cellColors}:{}),...(cellHighlights.length?{cellHighlights}:{}),
   ...(block.colLabels===undefined?{}:{colLabels:block.colLabels}),...(Object.keys(headerSizes).length?{colLabelFontSizes:headerSizes}:{}),
   x:(100-w)/2,y:(100-hh)/2,w,h:hh};
 if(!validDataShape(shape))return null;
 return {type:'diagram',kind:'graph',nodes:[{id:'1',label:'1',x:50,y:50}],edges:[],shapesOnly:true,artboard:{width,height},
   ...(block.caption===undefined?{}:{caption:block.caption}),...(block.key===undefined?{}:{key:block.key}),shapes:[shape]};
}
export function asSemanticTable(block){
 if(block?.type!=='table'||Object.keys(block).some(k=>!['type','headers','rows','key','gridPresentation'].includes(k)))return null;
 try{validateGridDocument(block);}catch{return null;}
 const grid={...block.gridPresentation},headerSizes={};
 if(grid.fontSizes){
   for(const {row,col,size} of grid.fontSizes)if(row===-1)headerSizes[col]=size;
   grid.fontSizes=grid.fontSizes.filter(({row})=>row>=0);
 }
 if(![block.headers,...block.rows].every(row=>row.every(semanticCellCompatible)))return null;
 const native=asTable({type:'diagram',kind:'dp',rows:block.rows,colLabels:block.headers,gridPresentation:grid,
   ...(block.key===undefined?{}:{key:block.key})},headerSizes);
 if(!native)return null;
 // The workspace and the private library enforce the same UTF-8 payload
 // limit. A table with short individual cells can still exceed that limit.
 try{
   const {document,tutorialFields}=splitGraphForLibrary(native);
   return markNativeLessonGrid({...document,...tutorialFields},block);
 }catch{return null;}
}
export function appendTutorialGraphAction(parent,block,lang,{tableDesign=null}={}){
 const source=isGraphDiagram(block)?block:block?.type==='table'?asSemanticTable(block):asTable(block);
 if(!source)return;
 const words=text[lang]||text.mn,bar=document.createElement('div'),button=document.createElement('button'),status=document.createElement('span');
 const popup=graphPopupFallback(words.link);
 bar.className='tutorial-graph-action';button.type='button';button.className='tutorial-graph-play';
 button.title=words.button;button.setAttribute('aria-label',words.button);button.setAttribute('aria-description',words.title);
 const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent='▶';button.append(icon);
 status.setAttribute('role','status');status.className='muted';bar.append(button,status,popup.element);parent.append(bar);
 button.addEventListener('click',()=>{
  let doc;
  try{
   // Apply the reader's display defaults to the detached copy. If expanding
   // colors would exceed the portable limit, open the unchanged valid graph.
   if(tableDesign){
    try{doc=splitGraphForLibrary(lessonTableArtboard(source,tableDesign)).document;}catch{}
   }
   doc??=splitGraphForLibrary(source).document;
  }catch{popup.clear();status.textContent=words.invalid;return;}
  try{status.textContent=popup.launch(doc)?words.opened:words.blocked;}
  catch{popup.clear();status.textContent=words.storage;}
 });
}
