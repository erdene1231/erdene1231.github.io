// Table designs expand to the existing sparse RGB cellColors map.
// Old files, online graphs, tutorial publication and undo need no schema changes.
const hues=[
 ['slate','#4d5b70','Саарал','Slate'],
 ['blue','#3479c1','Цэнхэр','Blue'],
 ['orange','#b65021','Улбар шар','Orange'],
 ['stone','#716963','Чулуун саарал','Stone'],
 ['amber','#9e680a','Алтан шар','Amber'],
 ['indigo','#515ab3','Хөх ягаан','Indigo'],
 ['green','#3a762a','Ногоон','Green'],
];
const hueGroups=[
 ['light','Цайвар','Light'],['medium','Дунд','Medium'],['dark','Бараан','Dark'],
];
const rgb=(hex,at)=>parseInt(hex.slice(at,at+2),16);
const mix=(a,b,ratio)=>'#'+[1,3,5].map(at=>Math.round(rgb(a,at)*(1-ratio)+rgb(b,at)*ratio).toString(16).padStart(2,'0')).join('');
// Near-black band values identify this palette in the existing color map
// without converting hand-painted pure black (or white) cells.
const inverseMono={id:'inverse-mono',group:'contrast',mn:'Хар ↔ Цагаан',en:'Black ↔ White',colors:['#000001','#000100','#010000']};
export const LESSON_TABLE_DESIGN='information-slate';
export const LESSON_GRID_DESIGN='diagram-blue';
const readerPalettes={
 [LESSON_TABLE_DESIGN]:{
  mn:'Мэдээллийн хүснэгт',en:'Information table',
  // Keep the original saved fill identifiers so existing graphs follow the update.
  stored:['#4a576b','#f5f5f7','#dcdfe3'],
  light:['#f1f4f7','#ffffff','#ffffff'],dark:['#202c3a','#111923','#111923'],
  border:['#dbe2e9','#354455'],
  rowRules:true,
 },
 [LESSON_GRID_DESIGN]:{
  mn:'Хүснэгтэн диаграмм',en:'Grid diagram',
  stored:['#dbe5f1','#f9fbfd','#eef3f9'],
  light:['#e5edf6','#fcfdff','#f2f6fa'],dark:['#25364a','#131e2b','#192738'],
  border:['#bac9d8','#485d73'],
 },
};
export const TABLE_DESIGNS=[...Object.entries(readerPalettes).map(([id,p])=>({
 id,group:'reader',mn:p.mn,en:p.en,colors:p.stored,
})),...hueGroups.flatMap(([group,mn,en])=>hues.map(([key,base,mnHue,enHue])=>{
 const colors=group==='light'?[mix(base,'#ffffff',.72),mix(base,'#ffffff',.97),mix(base,'#ffffff',.90)]:
  group==='medium'?[base,mix(base,'#ffffff',.96),mix(base,'#ffffff',.82)]:
  [mix(base,'#0a1020',.68),mix(base,'#0a1020',.33),mix(base,'#0a1020',.50)];
 return {id:group+'-'+key,group,mn:mn+' · '+mnHue,en:en+' · '+enHue,colors};
})),inverseMono];
export const TABLE_DESIGN_GROUPS=[['reader','Мэдээлэл ба диаграмм','Information and diagrams'],...hueGroups,['contrast','Эсрэг өнгө','Inverted contrast']];
const byId=new Map(TABLE_DESIGNS.map(p=>[p.id,p]));
function bandIndex(id,row,hasHeader){
 if(row<0||(!hasHeader&&row===0&&id!==LESSON_GRID_DESIGN))return 0;
 return 1+((row+(hasHeader||id===LESSON_GRID_DESIGN?0:1))%2);
}
export function tableDesignFill(id,row,hasHeader=false){
 const colors=byId.get(id)?.colors;
 return colors?.[bandIndex(id,row,hasHeader)];
}
export function tableDesignMap(table,id,{preserve=false}={}){
 const colors=preserve?{...table.cellColors}:{};
 if(id===null)return colors;
 if(!byId.has(id))return null;
 const highlighted=new Set(table.cellHighlights);
 // Base paint never takes priority over the visible highlight of a merged cell.
 if(highlighted.size)for(const [r,c,h,w] of table.merges??[]){
  for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++){
   if(highlighted.has(y+','+x))highlighted.add(r+','+c);
  }
 }
 for(let r=0;r<table.rows.length;r++){
  const fill=tableDesignFill(id,r,!!table.colLabels);
  for(let c=0;c<table.rows[r].length;c++){
   const key=r+','+c;
   if(!Object.hasOwn(colors,key)&&!highlighted.has(key))colors[key]=fill;
  }
 }
 return colors;
}
export function applyTableDesign(table,id,options){
 const colors=tableDesignMap(table,id,options);
 if(!colors)return null;
 const next={...table};
 if(Object.keys(colors).length)next.cellColors=colors;else delete next.cellColors;
 return next;
}
export function recognisableTableDesign(table){
 const keys=Object.keys(table.cellColors??{});
 if(!keys.length)return null;
 const row=Number(keys[0].split(',')[0]);
 for(const {id} of TABLE_DESIGNS){
  if(tableDesignFill(id,row,!!table.colLabels)!==table.cellColors[keys[0]])continue;
  const colors=tableDesignMap(table,id),other=Object.keys(colors);
  if(other.length===keys.length&&keys.every(key=>table.cellColors[key]===colors[key]))return id;
 }
 return 'custom';
}
export function tableDesignHeader(table){
 const exact=recognisableTableDesign(table);
 if(exact!==null&&exact!=='custom')return tableDesignFill(exact,-1,true);
 const entries=Object.entries(table.cellColors??{}).map(([key,color])=>[Number(key.split(',')[0]),color]);
 if(entries.length<4)return undefined;
 let picked,count=0,tied=false;
 for(const {id} of TABLE_DESIGNS){
  const n=entries.reduce((hits,[row,color])=>hits+Number(tableDesignFill(id,row,!!table.colLabels)===color),0);
  if(n>count){picked=id;count=n;tied=false;}else if(n===count)tied=true;
 }
 if(!tied&&count/entries.length>=.7)return tableDesignFill(picked,-1,true);
}
const lessonPaintDesign=Symbol('table-theme');
export function displayTableDesign(shape){return shape[lessonPaintDesign]||matchingTableDesign(shape);}
export function lessonTableShape(shape,design=LESSON_GRID_DESIGN){
 if(shape.type!=='table')return shape;
 const previous=matchingTableDesign(shape);
 const id=readerTableDesign(previous,design);
 const cellColors={...shape.cellColors};
 if(previous&&id!==previous){
  for(const [key,raw] of Object.entries(cellColors)){
   const row=Number(key.split(',')[0]),headed=!!shape.colLabels;
   if(raw.toLowerCase()===tableDesignFill(previous,row,headed))cellColors[key]=tableDesignFill(id,row,headed);
  }
 }
 const painted=applyTableDesign({...shape,cellColors},id,{preserve:true});
 // Render-only hint for sparse/merged tables with overrides; JSON transfer
 // keeps exactly the legacy fields and independent literal cell styles.
 painted[lessonPaintDesign]=id;
 return painted;
}
export function lessonTableArtboard(graph,design=LESSON_GRID_DESIGN){
 if(!graph.shapes?.some(s=>s.type==='table'))return graph;
 return {...graph,shapes:graph.shapes.map(s=>lessonTableShape(s,design))};
}

// Theme applies only at paint time: existing graphs and lesson drafts keep
// their original palette RGB values and never become dirty on a theme switch.
export const TABLE_THEME_PAIRS=Object.freeze(Object.fromEntries(TABLE_DESIGNS.map(design=>{
 const reader=readerPalettes[design.id];
 if(reader)return [design.id,Object.freeze({
  light:Object.freeze(reader.light),dark:Object.freeze(reader.dark),
 })];
 if(design===inverseMono)return [design.id,Object.freeze({
  light:Object.freeze(Array(3).fill('#000000')),dark:Object.freeze(Array(3).fill('#ffffff')),
 })];
 const hue=design.id.slice(design.group.length+1),base=hues.find(([key])=>key===hue)[1];
 const light=design.group==='dark'?[mix(base,'#ffffff',.12),mix(base,'#ffffff',.88),mix(base,'#ffffff',.73)]:design.colors;
 const dark=design.group==='dark'?design.colors:design.group==='medium'?
  [mix(base,'#0a1020',.22),mix(base,'#0a1020',.76),mix(base,'#0a1020',.62)]:
  [mix(base,'#0a1020',.52),mix(base,'#0a1020',.91),mix(base,'#0a1020',.83)];
 return [design.id,Object.freeze({light:Object.freeze(light),dark:Object.freeze(dark)})];
})));

export function tableThemePair(id,row,hasHeader=false) {
 const palette=TABLE_THEME_PAIRS[id];if(!palette)return null;
 const band=bandIndex(id,row,hasHeader);
 return [palette.light[band],palette.dark[band]];
}

export const usesTableRowRules=id=>Object.hasOwn(readerPalettes,id)&&readerPalettes[id].rowRules===true;
export const tableThemeBorder=id=>Object.hasOwn(readerPalettes,id)?readerPalettes[id].border:null;
export function readerTableDesign(previous,fallback){
 // Previous reader defaults are upgraded at display time. Other authored
 // designs keep their own theme pairs, and custom-painted cells stay literal.
 return !previous||previous==='medium-slate'||previous==='light-blue'?fallback:previous;
}

// Recognize historical stored fills, including presets with a few custom-cell
// overrides. A sparse or ambiguous decoration must not recolor a custom table.
export function matchingTableDesign(table) {
 const exact=recognisableTableDesign(table);
 if(exact!=='custom')return exact;
 const entries=Object.entries(table.cellColors??{}).map(([key,color])=>[Number(key.split(',')[0]),color?.toLowerCase()]);
 const covering=(table.rows?.length??0)*(table.rows?.[0]?.length??0);
 let picked=null,count=0,tied=false;
 for(const {id} of TABLE_DESIGNS){
  const n=entries.reduce((hits,[r,color])=>hits+Number(tableDesignFill(id,r,!!table.colLabels)===color),0);
  if(n>count){picked=id;count=n;tied=false;}else if(n===count)tied=true;
 }
 if(tied)return null;
 // A transferred small grid can contain one highlight and one custom color.
 // Only relax the threshold for the two new designs, and only if they win.
 if(Object.hasOwn(readerPalettes,picked)&&count>=2&&count>entries.length/2)return picked;
 return entries.length>=4&&entries.length>=covering*.6&&count/entries.length>=.7?picked:null;
}
export function pairedTablePaint(element,property,pair){
 if(!element||!pair)return;
 element.dataset.tableThemePair='';
 element.style.setProperty('--tt-'+property+'-light',pair[0]);
 element.style.setProperty('--tt-'+property+'-dark',pair[1]);
 element.style.setProperty(property,'var(--tt-'+property+', '+pair[0]+')');
}
