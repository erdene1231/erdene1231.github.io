// Native Studio data is the only source for the cell strings and styles.
// A lesson opts into a compact, accessible table *view* of a single object.
// Any change to the artboard, placement, groups or object stack returns to the
// ordinary vector view rather than hiding edits inside a semantic table.
import {validateGridDocument} from './tutorial-grid.js?v=145';
import {graphMathRuns} from './graph-math-label.js?v=149';
import {TABLE_MAX_ROWS,TABLE_MAX_COLS} from './graph-data-shapes.js?v=156';

const kindOK=k=>['array','dp'].includes(k);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isOnly=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).every(k=>keys.includes(k));
const mapEntries=(o,cb)=>Object.entries(o||{}).map(([k,v])=>cb(...k.split(',').map(Number),v));
function geometry(g){
  const a=g?.artboard,s=g?.shapes?.[0];
  if(!a||!s||!g.shapesOnly||g.shapes.length!==1||s.type!=='table'||g.nodes?.length!==1||g.edges?.length!==0||
     g.connectors?.length||g.groups?.length||g.layerOrder?.length||g.layers?.length||g.highlights?.length||
     !isOnly(a,['width','height','font'])||(own(a,'font')&&a.font!=='serif')||
     !isOnly(s,['type','x','y','w','h','rows','merges','cellColors','cellFontSizes','cellHighlights','colLabels','colLabelFontSizes']))return null;
  const result=[a.width,a.height,s.x,s.y,s.w,s.h];return result.every(Number.isFinite)?result:null;
}
// The body validator already allows tutorial-only metadata; graph-format
// intentionally keeps it outside private documents and restores it on insert.
export function markNativeLessonGrid(graph,source){
  const frame=geometry(graph);
  if(frame&&source.type==='table'){
    // Keep the original optional fields and array order. Cell values, colors
    // and sizes still live only in the native object, including after edits.
    const meta={version:1,kind:'table',frame};
    if(source.gridPresentation!==undefined){
      meta.presentation={};
      for(const [field,entries] of Object.entries(source.gridPresentation)){
        meta.presentation[field]=field==='merges'?true:entries.map(({row,col})=>row+','+col);
      }
    }
    return {...graph,lessonGrid:meta};
  }
  if(!frame||!kindOK(source.kind))throw Error('Cannot infer a compatible lesson grid.');
  const p=source.gridPresentation, fixedCells=!!p&&(p.fontSizes===undefined||p.colors!==undefined||p.merges!==undefined);
  return {...graph,lessonGrid:{version:1,kind:source.kind,frame,...(fixedCells?{fixedCells:true}:{})}};
}
export function compactNativeLessonGrid(graph){
  const meta=graph?.lessonGrid;
  if(meta?.version!==1||!Array.isArray(meta.frame)||meta.frame.length!==6)return null;
  const geom=geometry(graph);if(!geom||!geom.every((n,i)=>n===meta.frame[i]))return null;
  if(meta.kind==='table')return semanticProjection(graph,meta);
  if(!isOnly(meta,['version','kind','frame','fixedCells'])||!kindOK(meta.kind)||
    (own(meta,'fixedCells')&&typeof meta.fixedCells!=='boolean'))return null;
  const s=graph.shapes[0],p={};
  if(meta.fixedCells||s.cellColors&&Object.keys(s.cellColors).length)
    p.colors=mapEntries(s.cellColors,(row,col,color)=>({row,col,color}));
  if(s.merges?.length)p.merges=s.merges.map(([row,col,rowSpan,colSpan])=>({row,col,rowSpan,colSpan}));
  if(s.cellFontSizes&&Object.keys(s.cellFontSizes).length)p.fontSizes=mapEntries(s.cellFontSizes,(row,col,size)=>({row,col,size}));
  return {type:'diagram',kind:meta.kind,rows:s.rows,...(Object.keys(p).length?{gridPresentation:p}:{}),
    ...(s.cellHighlights?.length?{highlights:s.cellHighlights.map(k=>k.replace(',',':'))}:{}),
    ...(s.colLabels?.length?{colLabels:s.colLabels,...(s.colLabelFontSizes?{colLabelFontSizes:s.colLabelFontSizes}:{})}:{})};
}

function validStyleOrder(keys,header){
  const rows=TABLE_MAX_ROWS+(header?1:0);
  if(!Array.isArray(keys)||keys.length>rows*TABLE_MAX_COLS||new Set(keys).size!==keys.length)return false;
  return keys.every(key=>{
    if(typeof key!=='string')return false;
    const [r,c]=key.split(',').map(Number);
    return key===r+','+c&&Number.isInteger(r)&&r>=(header?-1:0)&&r<TABLE_MAX_ROWS&&
      Number.isInteger(c)&&c>=0&&c<TABLE_MAX_COLS;
  });
}

function semanticProjection(graph,meta){
  const s=graph.shapes[0],fields=meta.presentation;
  if(!isOnly(meta,['version','kind','frame','presentation'])||!s.colLabels||
    graph.caption!==undefined||s.cellHighlights?.length)return null;
  if(fields!==undefined&&(!isOnly(fields,['colors','merges','fontSizes'])||Array.isArray(fields)||
    (own(fields,'merges')&&fields.merges!==true)||
    ['colors','fontSizes'].some(k=>own(fields,k)&&!validStyleOrder(fields[k],k==='fontSizes'))))return null;
  const b={type:'table',headers:s.colLabels,rows:s.rows,...(graph.key===undefined?{}:{key:graph.key})},p={};
  const ordered=(map,order,field)=>{
    const keys=new Set([...order,...Object.keys(map)]);
    return [...keys].filter(k=>own(map,k)).map(k=>{
      const [row,col]=k.split(',').map(Number);return {row,col,[field]:map[k]};
    });
  };
  if(fields?.colors||Object.keys(s.cellColors??{}).length)p.colors=ordered(s.cellColors??{},fields?.colors??[],'color');
  if(fields?.merges||s.merges?.length)p.merges=s.merges.map(([row,col,rowSpan,colSpan])=>({row,col,rowSpan,colSpan}));
  const sizes={...s.cellFontSizes};
  for(const [col,size] of Object.entries(s.colLabelFontSizes??{}))sizes['-1,'+col]=size;
  if(fields?.fontSizes||Object.keys(sizes).length)p.fontSizes=ordered(sizes,fields?.fontSizes??[],'size');
  if(fields!==undefined||Object.keys(p).length)b.gridPresentation=p;
  try{validateGridDocument(b);}catch{return null;}
  // A later Studio edit can make the old renderer show content that the
  // native drawing hides. Keep the ordinary vector view for that drawing.
  if(![b.headers,...b.rows].every(row=>row.every(semanticCellCompatible)))return null;
  for(const [r,c,h,w] of s.merges)for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)
    if(s.rows[y][x]!==s.rows[r][c]||s.cellFontSizes?.[y+','+x]!==s.cellFontSizes?.[r+','+c])return null;
  return b;
}

export function semanticCellCompatible(text){
  // Prose MathJax can also process bare environments/references and other
  // delimiters. The Studio typesets complete dollar-delimited runs only.
  if(text.includes('\\(')||text.includes('\\['))return false;
  return !graphMathRuns(text).some(run=>run.text!==undefined&&
    (run.text.includes('$')||/\\(?:begin|end|eqref|ref)\s*\{/.test(run.text)));
}
