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
export const TABLE_DESIGN_GROUPS=[
 ['light','Цайвар','Light'],['medium','Дунд','Medium'],['dark','Бараан','Dark'],
];
const rgb=(hex,at)=>parseInt(hex.slice(at,at+2),16);
const mix=(a,b,ratio)=>'#'+[1,3,5].map(at=>Math.round(rgb(a,at)*(1-ratio)+rgb(b,at)*ratio).toString(16).padStart(2,'0')).join('');
export const TABLE_DESIGNS=TABLE_DESIGN_GROUPS.flatMap(([group,mn,en])=>hues.map(([key,base,mnHue,enHue])=>{
 const colors=group==='light'?[mix(base,'#ffffff',.72),mix(base,'#ffffff',.97),mix(base,'#ffffff',.90)]:
  group==='medium'?[base,mix(base,'#ffffff',.96),mix(base,'#ffffff',.82)]:
  [mix(base,'#0a1020',.68),mix(base,'#0a1020',.33),mix(base,'#0a1020',.50)];
 return {id:group+'-'+key,group,mn:mn+' · '+mnHue,en:en+' · '+enHue,colors};
}));
const byId=new Map(TABLE_DESIGNS.map(p=>[p.id,p]));
export const LESSON_TABLE_DESIGN='medium-slate';
export const LESSON_GRID_DESIGN='light-blue';
export function tableDesignFill(id,row,hasHeader=false){
 const colors=byId.get(id)?.colors;
 return colors?.[row<0||(!hasHeader&&row===0)?0:1+((row+(hasHeader?0:1))%2)];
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
export function lessonTableShape(shape,design=LESSON_GRID_DESIGN){
 if(shape.type!=='table')return shape;
 return applyTableDesign(shape,design,{preserve:true});
}
export function lessonTableArtboard(graph,design=LESSON_GRID_DESIGN){
 if(!graph.shapes?.some(s=>s.type==='table'))return graph;
 return {...graph,shapes:graph.shapes.map(s=>lessonTableShape(s,design))};
}
