// Edit one row or column while keeping cell formatting attached to its data.
import {TABLE_MAX_COLS,TABLE_MAX_ROWS,tableTrackWeights} from './graph-data-shapes.js?v=157';

export function editTableTrack(table,axis,index,delta){
  const row=axis==='row',size=row?table.rows.length:table.rows[0].length;
  if((!row&&axis!=='column')||!Number.isInteger(index)||index<0||
    (delta!==1&&delta!==-1)||index>size-(delta<0?1:0)||size+delta<1||
    size+delta>(row?TABLE_MAX_ROWS:TABLE_MAX_COLS))return null;

  const splice=(values,blank)=>{
    const copy=[...values];
    if(delta>0)copy.splice(index,0,blank);
    else copy.splice(index,1);
    return copy;
  };
  const rows=row?splice(table.rows,Array(table.rows[0].length).fill('')):table.rows.map(cells=>splice(cells,''));
  const merges=[],track=row?0:1;
  for(const span of table.merges){
    const next=[...span],start=span[track],end=start+span[track+2];
    if(index<start||(delta>0&&index===start))next[track]+=delta;
    else if(index<end)next[track+2]+=delta;
    if(next[2]*next[3]>1)merges.push(next);
  }
  const result={...table,rows,merges};
  const field=row?'rowHeights':'columnWidths';
  if(table[field]){
    const weights=table[field],average=weights.reduce((sum,value)=>sum+value,0)/weights.length;
    result[field]=splice(weights,average);
  }
  const shifted=n=>n<index?n:delta<0&&n===index?null:n+delta;
  const cellKey=key=>{
    const coords=key.split(',').map(Number),position=shifted(coords[track]);
    if(position===null)return null;
    coords[track]=position;return coords.join(',');
  };
  const remap=(map,keyFor)=>Object.fromEntries(Object.entries(map).flatMap(([key,value])=>{
    const next=keyFor(key);return next===null?[]:[[next,value]];
  }));
  if(table.cellFontSizes)result.cellFontSizes=remap(table.cellFontSizes,cellKey);
  if(table.cellAlignments)result.cellAlignments=remap(table.cellAlignments,cellKey);
  if(table.cellColors)result.cellColors=remap(table.cellColors,cellKey);
  if(table.cellHighlights)result.cellHighlights=table.cellHighlights.map(cellKey).filter(k=>k!==null);
  if(!row&&table.colLabels)result.colLabels=splice(table.colLabels,'');
  if(!row&&table.colLabelFontSizes)result.colLabelFontSizes=remap(table.colLabelFontSizes,k=>shifted(Number(k)));
  return result;
}

export function unmergeTableRange(table,[r,c,h,w]){
  const kept=table.merges.filter(([y,x,rows,cols])=>
    y<r||x<c||y+rows>r+h||x+cols>c+w);
  return kept.length===table.merges.length?null:{...table,merges:kept};
}

// Move an internal boundary by a fraction of the track area. The two tracks
// share a fixed total; all other cells, the bounding box and merged ranges
// stay put. Existing tiny tracks are allowed to grow, not forced to jump.
export function resizeTableBoundary(table,axis,i,fraction){
  if(!['row','column'].includes(axis)||!Number.isFinite(fraction)||!Number.isInteger(i))return null;
  const weights=tableTrackWeights(table,axis),n=weights.length;
  if(i<1||i>=n)return null;
  const a=weights[i-1],b=weights[i],min=.12;
  const delta=Math.min(Math.max(0,b-min),Math.max(-Math.max(0,a-min),fraction*n));
  if(Math.abs(delta)<1e-7)return null;
  weights[i-1]=a+delta;weights[i]=b-delta;
  const next={...table,[axis==='row'?'rowHeights':'columnWidths']:weights};
  // The document validator enforces box dimensions against the active board.
  // Here the box is unchanged; validate only the generated weight range.
  return weights.every(v=>v>=.0001&&v<=10000)?next:null;
}

// Move an outer edge without redistributing the distance between the
// existing interior separators. Track weights are proportional to lengths.
export function resizeTableOuterEdge(table,axis,edge,delta,boardMinimum=1){
  if(!['row','column'].includes(axis)||!['start','end'].includes(edge)||!Number.isFinite(delta))return null;
  const row=axis==='row',start=edge==='start',pos=row?'y':'x',size=row?'h':'w',field=row?'rowHeights':'columnWidths';
  const weights=tableTrackWeights(table,axis),n=weights.length,index=start?0:n-1;
  const header=row&&table.colLabels?1:0,ratio=n/(n+header);
  // The legacy column-label band remains a fixed fraction of the table.
  const oldArea=table[size]*ratio,oldLength=weights[index]*oldArea/n;
  const minLength=Math.min(oldLength,.12*oldArea/n);
  const minChange=Math.max(Math.min(0,boardMinimum-table[size]),(minLength-oldLength)/ratio);
  const maxChange=Math.max(0,start?table[pos]:100-table[pos]-table[size]);
  const change=Math.min(maxChange,Math.max(minChange,start?-delta:delta));
  if(Math.abs(change)<1e-7)return null;
  const newArea=oldArea+change*ratio;
  const tracks=weights.map((v,i)=>(v*oldArea+(i===index?change*ratio*n:0))/newArea);
  if(!tracks.every(v=>v>=.0001&&v<=10000))return null;
  return {...table,[pos]:start?table[pos]-change:table[pos],[size]:table[size]+change,[field]:tracks};
}
