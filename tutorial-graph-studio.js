import {isGraphDiagram,splitGraphForLibrary} from './graph-format.js?v=146';
import {graphMathRuns} from './graph-math-label.js?v=145';
import {validTable} from './graph-data-shapes.js?v=145';
import {graphPopupFallback} from './graph-local-workspace.js?v=140';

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
function asTable(block){
 if(!['array','dp'].includes(block.kind)||block.segmentTree||block.highlights?.length||block.gridPresentation?.colors?.length)return null;
 const rows=block.rows,merges=(block.gridPresentation?.merges||[]).map(m=>[m.row,m.col,m.rowSpan,m.colSpan]);
 if(!validTable(rows,merges))return null;
 const cellFontSizes=Object.fromEntries((block.gridPresentation?.fontSizes||[]).map(({row,col,size})=>[row+','+col,size]));
 // The Studio deliberately renders only dollar-delimited TeX. Leave older
 // delimiter styles and ambiguous unmatched dollars in their native reader.
 const runs=rows.map(row=>row.map(val=>graphMathRuns(val)));
 if(rows.some((row,r)=>row.some((val,c)=>/\\\(|\\\[/.test(val)||runs[r][c].some(run=>run.text?.includes('$')))))return null;
 // The legacy reader can show each distinct text/size inside a merged
 // region. Studio draws only its origin: decline this conversion if doing
 // so would discard a visible run (including automatic vs explicit sizes).
 for(const [r,c,h,w] of merges)for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)
   if(rows[y][x]!==rows[r][c]||cellFontSizes[y+','+x]!==cellFontSizes[r+','+c])return null;
 const cols=rows[0].length,h=rows.length;
 let cellW=48,cellH=48;
 rows.forEach((row,r)=>row.forEach((_,c)=>{
   const size=cellFontSizes[r+','+c]??16,parts=runs[r][c];
   // Bounding auto-sized math uses the rendered glyphs, not the TeX source.
   // Avoid refusing a compact fraction just because its source has many bytes.
   const chars=parts.reduce((n,run)=>n+(run.text!==undefined?[...run.text].length:Math.min(12,[...run.tex].length)),0);
   cellW=Math.max(cellW,(chars+2)*size*.75);
   cellH=Math.max(cellH,size*(parts.some(p=>p.tex!==undefined)?1.9:1.35)+8);
 }));
 const width=Math.ceil(Math.max(240,cols*cellW+24)),height=Math.ceil(Math.max(160,h*cellH+24));
 if(width>1600||height>1200)return null; // Don't silently abbreviate an oversized legacy table.
 const w=100*cols*cellW/width,hh=100*h*cellH/height;
 return {type:'diagram',kind:'graph',nodes:[{id:'1',label:'1',x:50,y:50}],edges:[],shapesOnly:true,artboard:{width,height},
  ...(block.caption!==undefined?{caption:block.caption}:{}),shapes:[{type:'table',rows,merges,...(Object.keys(cellFontSizes).length?{cellFontSizes}:{}),x:(100-w)/2,y:(100-hh)/2,w,h:hh}]};
}
export function appendTutorialGraphAction(parent,block,lang){
 const source=isGraphDiagram(block)?block:asTable(block);
 if(!source)return;
 const words=text[lang]||text.mn,bar=document.createElement('div'),button=document.createElement('button'),status=document.createElement('span');
 const popup=graphPopupFallback(words.link);
 bar.className='tutorial-graph-action';button.type='button';button.textContent=words.button;button.title=words.title;button.setAttribute('aria-description',words.title);
 status.setAttribute('role','status');status.className='muted';bar.append(button,status,popup.element);parent.append(bar);
 button.addEventListener('click',()=>{
  let doc;
  try{doc=splitGraphForLibrary(source).document;}catch{popup.clear();status.textContent=words.invalid;return;}
  try{status.textContent=popup.launch(doc)?words.opened:words.blocked;}
  catch{popup.clear();status.textContent=words.storage;}
 });
}
