// Edit one row or column while keeping cell formatting attached to its data.
import {TABLE_MAX_COLS,TABLE_MAX_ROWS} from './graph-data-shapes.js?v=156';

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
