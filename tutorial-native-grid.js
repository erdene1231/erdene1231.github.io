// Native Studio data is the only source for the cell strings and styles.
// A lesson opts into a compact, accessible table *view* of a single object.
// Any change to the artboard, placement, groups or object stack returns to the
// ordinary vector view rather than hiding edits inside a semantic table.
const kindOK=k=>['array','dp'].includes(k);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isOnly=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).every(k=>keys.includes(k));
const mapEntries=(o,cb)=>Object.entries(o||{}).map(([k,v])=>cb(...k.split(',').map(Number),v));
function geometry(g){
  const a=g?.artboard,s=g?.shapes?.[0];
  if(!a||!s||!g.shapesOnly||g.shapes.length!==1||s.type!=='table'||g.nodes?.length!==1||g.edges?.length!==0||
     g.connectors?.length||g.groups?.length||g.layerOrder?.length||g.highlights?.length||
     !isOnly(a,['width','height'])||
     !isOnly(s,['type','x','y','w','h','rows','merges','cellColors','cellFontSizes','cellHighlights','colLabels','colLabelFontSizes']))return null;
  const result=[a.width,a.height,s.x,s.y,s.w,s.h];return result.every(Number.isFinite)?result:null;
}
// The body validator already allows tutorial-only metadata; graph-format
// intentionally keeps it outside private documents and restores it on insert.
export function markNativeLessonGrid(graph,source){
  const frame=geometry(graph);if(!frame||!kindOK(source.kind))throw Error('Cannot infer a compatible lesson grid.');
  const p=source.gridPresentation, fixedCells=!!p&&(p.fontSizes===undefined||p.colors!==undefined||p.merges!==undefined);
  return {...graph,lessonGrid:{version:1,kind:source.kind,frame,...(fixedCells?{fixedCells:true}:{})}};
}
export function compactNativeLessonGrid(graph){
  const meta=graph?.lessonGrid;if(!isOnly(meta,['version','kind','frame','fixedCells'])||meta.version!==1||!kindOK(meta.kind)||
    (own(meta,'fixedCells')&&typeof meta.fixedCells!=='boolean')||!Array.isArray(meta.frame)||meta.frame.length!==6)return null;
  const geom=geometry(graph);if(!geom||!geom.every((n,i)=>n===meta.frame[i]))return null;
  const s=graph.shapes[0],p={};
  if(meta.fixedCells||s.cellColors&&Object.keys(s.cellColors).length)
    p.colors=mapEntries(s.cellColors,(row,col,color)=>({row,col,color}));
  if(s.merges?.length)p.merges=s.merges.map(([row,col,rowSpan,colSpan])=>({row,col,rowSpan,colSpan}));
  if(s.cellFontSizes&&Object.keys(s.cellFontSizes).length)p.fontSizes=mapEntries(s.cellFontSizes,(row,col,size)=>({row,col,size}));
  return {type:'diagram',kind:meta.kind,rows:s.rows,...(Object.keys(p).length?{gridPresentation:p}:{}),
    ...(s.cellHighlights?.length?{highlights:s.cellHighlights.map(k=>k.replace(',',':'))}:{}),
    ...(s.colLabels?.length?{colLabels:s.colLabels,...(s.colLabelFontSizes?{colLabelFontSizes:s.colLabelFontSizes}:{})}:{})};
}
