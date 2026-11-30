// Original scene presets. Preview and insertion use the same native numeric
// shapes/connectors, not raster assets, SVG strings or external icon packs.
import {newShape} from './graph-shapes.js?v=142';
import {seedDataShape,sizedTable} from './graph-data-shapes.js?v=134';

const palette={
  blue:'#488ac4',blueFill:'#dbedff',blueInk:'#204362',green:'#349b7e',greenFill:'#d6f6ec',
  greenInk:'#205044',purple:'#9a78bd',purpleFill:'#eee4ff',purpleInk:'#523b70',warm:'#e5a952',warmFill:'#fff0cf',warmInk:'#654924',
};
const shades=[['blue','blueFill','blueInk'],['green','greenFill','greenInk'],['purple','purpleFill','purpleInk'],['warm','warmFill','warmInk']];
const path=(points,closed=false,fill='none',stroke,width=2.4)=>
  ({type:'path',points:points.map(([x,y,ix,iy,ox,oy])=>({x,y,...(ix===undefined?{}:{ix,iy}),...(ox===undefined?{}:{ox,oy})})),closed,fill,width,...(stroke?{stroke}:{})});
const line=(x1,y1,x2,y2,arrow)=>({type:'line',x1,y1,x2,y2,width:2,dash:'solid',...(arrow?{arrow}:{})});
const text=(x,y,word)=>({type:'text',x,y,text:word,size:13});
const rect=(x,y,w,h,word=null,shade=0,radius=13)=>{const [edge,fill,ink]=shades[shade%shades.length];
  return {type:'rect',x,y,w,h,radius,stroke:palette[edge],fill:palette[fill],textColor:palette[ink],width:1.6,...(word?{text:word}:{})};};
const link=(from,to,direction='forward')=>({from,to,direction,width:1.8,arrowSize:9,stroke:palette.blue});
const point=(x,y,r=3)=>{const a=newShape('ellipse',{x:x-r,y:y-r},{x:x+r,y:y+r});return {...a,width:2};};

function stepWords(en){return en?['Start','Step','Finish']:['Эхлэл','Алхам','Төгсөх'];}
function process(en){
  const shapes=stepWords(en).map((word,i)=>rect(4+33*i,35,26,30,word,i));
  return {shapes,connectors:[link(0,1),link(1,2)]};
}
function hierarchy(en){
  const words=en?['Root','Left','Right']:['Үндэс','Зүүн','Баруун'];
  return {shapes:[rect(33,10,34,26,words[0],0),rect(4,64,34,26,words[1],1),rect(62,64,34,26,words[2],2)],connectors:[link(0,1,'none'),link(0,2,'none')]};
}
function branch(en){
  const words=en?['Decision','Yes','No']:['Нөхцөл','Тийм','Үгүй'];
  return {shapes:[path([[50,3],[91,30],[50,57],[9,30]],true,palette.warmFill,palette.warm),
    rect(4,69,34,25,words[1],1),rect(62,69,34,25,words[2],2),{...text(50,30,words[0]),textColor:palette.warmInk}],
    connectors:[link(0,1),link(0,2)]};
}
function cycle(en){
  const words=en?['Plan','Do','Review']:['Төлөвлөх','Хийх','Шалгах'];
  return {shapes:[rect(34,6,32,25,words[0],0),rect(62,66,33,25,words[1],1),rect(5,66,33,25,words[2],2)],
    connectors:[link(0,1),link(1,2),link(2,0)]};
}
function array(){
  const data=seedDataShape('table',{x:7,y:32,w:86,h:36});
  return {shapes:[{...data,rows:[['0','1','2','3','4'],['3','1','4','1','5']]}]};
}
function matrix(){
  const data=seedDataShape('table',{x:18,y:9,w:64,h:82});
  return {shapes:[{...data,rows:[['1','0','0'],['0','1','0'],['0','0','1']]}]};
}
const roundRect=()=>({shapes:[rect(8,12,84,76,null,0,35)]});
const diamond=()=>({shapes:[path([[50,4],[92,50],[50,96],[8,50]],true,palette.blueFill,palette.blue)]});
const hexagon=()=>({shapes:[path([[26,7],[74,7],[95,50],[74,93],[26,93],[5,50]],true,palette.blueFill,palette.blue)]});
const blockArrow=()=>({shapes:[path([[4,30],[57,30],[57,7],[96,50],[57,93],[57,70],[4,70]],true,palette.blueFill,palette.blue)]});
const star=()=>({shapes:[path(Array.from({length:10},(_,i)=>{
  const a=Math.PI*(i/5-.5),r=i%2?20:45;
  return [50+Math.cos(a)*r,50+Math.sin(a)*r];
}),true,palette.warmFill,palette.warm)]});
const callout=en=>({shapes:[path([[5,9],[95,9],[95,68],[48,68],[24,92],[26,68],[5,68]],true,palette.blueFill,palette.blue),
  {...text(50,39,en?'Note':'Тайлбар'),textColor:palette.blueInk}]});

// The open stroke forms start and finish inside their own square so display
// space, theme and line caps remain uniform at thumbnail and artboard scales.
const icons={
  check:()=>[path([[12,50],[39,76],[87,23]],false,'none',undefined,3.8)],
  cross:()=>[path([[22,22],[78,78]],false,'none',undefined,3.5),path([[78,22],[22,78]],false,'none',undefined,3.5)],
  play:()=>[path([[28,13],[87,50],[28,87]],true,palette.blueFill,palette.blue,3.3)],
  flag:()=>[path([[24,89],[24,12],[82,12],[71,28],[82,46],[24,46]],false,'none',undefined,3)],
  lock:()=>[path([[28,44],[28,18,28,33,28,7],[72,18,72,7,72,34],[72,44]],false,'none',undefined,3.2),
    {type:'rect',x:15,y:43,w:70,h:47,radius:16,width:3,fill:'none'},path([[50,60],[50,74]])],
  clock:()=>[{...point(50,50,38),width:3.1},path([[50,27],[50,51],[67,62]],false,'none',undefined,3)],
  bulb:()=>[path([[38,72],[32,54,33,62,26,54],[19,37,19,49,19,22],[50,10,33,10,67,10],[81,37,81,22,81,49],[68,54,74,54,67,62],[62,72]],false,'none',undefined,3.2),
    path([[38,80],[62,80]]),path([[43,90],[57,90]])],
  database:()=>[path([[49,10,28,10,69,10],[88,27,88,17,88,37],[49,44,70,44,28,44],[11,27,11,37,11,17]],true,'none',undefined,3),
    path([[11,28],[11,70,11,62,11,83],[49,89,29,89,70,89],[88,70,88,83,88,62],[88,28]],false,'none',undefined,3),
    path([[11,50],[49,69,29,69,70,69],[88,50]],false,'none',undefined,3)],
  terminal:()=>[{type:'rect',x:7,y:16,w:86,h:68,radius:11,width:3,fill:'none'},
    path([[22,37],[36,49],[22,61]],false,'none',undefined,3),path([[46,63],[72,63]],false,'none',undefined,3)],
  code:()=>[path([[34,27],[10,50],[34,73]],false,'none',undefined,3),path([[66,27],[90,50],[66,73]],false,'none',undefined,3),
    path([[58,20],[42,80]],false,'none',undefined,3)],
  network:()=>[path([[50,27],[50,51],[22,51],[22,72]]),path([[50,51],[79,51],[79,72]]),
    point(50,20,8),point(22,80,8),point(79,80,8)],
  link:()=>[path([[34,44],[56,22,47,28,66,14],[82,20,75,13,88,28],[82,43,89,32,75,48],[67,57]],false,'none',undefined,3.2),
    path([[66,57],[44,79,53,73,34,87],[18,81,25,88,12,73],[18,58,11,69,25,53],[33,44]],false,'none',undefined,3.2),
    path([[39,61],[63,38]],false,'none',undefined,3)],
};

const item=(id,mn,en,how,value,description=null)=>({id,mn,en,how,value,description});
const scene=(id,mn,en,factory,description)=>item(id,mn,en,'scene',factory,description);
const tool=(id,mn,en,mode)=>item(id,mn,en,'mode',mode);
const icon=(id,mn,en)=>scene(id,mn,en,()=>({shapes:icons[id]()}));
const pie=()=>({shapes:[seedDataShape('pie',{x:4,y:4,w:92,h:92})]});
const bars=()=>({shapes:[seedDataShape('bar',{x:4,y:4,w:92,h:92})]});
const table=(en,{rows=3,cols=3}={})=>{
  const s=seedDataShape('table',{x:6,y:7,w:88,h:86});
  return {shapes:[sizedTable({...s,rows:[['']]},rows,cols)]};
};
const graph=item('graph-import','Граф оруулах','Insert graph','graph',null);
export const insertGroups=[
  {id:'shapes',mn:'Дүрс',en:'Shapes',items:[tool('rect','Тэгш өнцөгт','Rectangle','rect'),tool('ellipse','Зууван','Ellipse','ellipse'),
    tool('triangle','Гурвалжин','Triangle','triangle'),tool('line','Шулуун','Line','line'),tool('pen','Үзэг','Pen','path'),
    tool('connector','Холбоос','Connector','connector'),tool('brace','Муруй хаалт','Brace','brace'),
    scene('round-rect','Дугуй булантай тэгш өнцөгт','Rounded rectangle',roundRect),scene('diamond','Ромб','Diamond',diamond),
    scene('hexagon','Зургаан өнцөгт','Hexagon',hexagon),scene('arrow','Өргөн сум','Block arrow',blockArrow),scene('star','Таван хошуу','Star',star),
    scene('callout','Тайлбарын хайрцаг','Callout',callout)]},
  {id:'diagrams',mn:'Зураглал',en:'Diagrams',items:[
    scene('process','Дараалсан үйлдэл','Process',process,['Гурван алхмыг чиглэлтэй холбоосоор холбоно.','Three stages linked by directional connectors.']),
    scene('branch','Салаалсан үйлдэл','Decision tree',branch,['Нөхцөлийн үр дүнг хоёр салаагаар харуулна.','A branching decision with two outcomes.']),
    scene('cycle','Мөчлөг','Cycle',cycle,['Гурван алхам эхний алхамдаа буцна.','Three stages returning to the first.']),
    scene('hierarchy','Шатлал','Hierarchy',hierarchy,['Үндэс болон хоёр дэд түвшинтэй загвар.','A root and two child blocks.']),
    scene('array','Массив','Array',array),scene('matrix','Матриц','Matrix',matrix)]},
  {id:'charts',mn:'Диаграмм',en:'Charts',items:[scene('bar','Баганан диаграмм','Bar chart',bars),
    scene('pie','Дугуй диаграмм','Pie chart',pie)]},
  {id:'text',mn:'Текст',en:'Text',items:[tool('text','Текст хайрцаг','Text box','text')]},
  {id:'table',mn:'Хүснэгт',en:'Table',items:[scene('table','Хоосон хүснэгт','Blank table',table)]},
  {id:'graph',mn:'Граф',en:'Graph',items:[graph,tool('vertex','Орой','Vertex','node'),tool('edge','Ирмэг','Edge','edge')]},
  {id:'image',mn:'Зураг',en:'Image',items:[item('image-file','Файлаас зураг','Image from file','image',null)]},
  {id:'icons',mn:'Тэмдэг',en:'Icons',items:[icon('check','Зөв','Checkmark'),icon('cross','Чагт','Cross'),icon('play','Тоглуулах','Play'),
    icon('flag','Туг','Flag'),icon('clock','Цаг','Clock'),icon('lock','Цоож','Lock'),icon('bulb','Санаа','Idea'),icon('database','Өгөгдлийн сан','Database'),
    icon('terminal','Терминал','Terminal'),icon('code','Код','Code'),icon('network','Сүлжээ','Network'),icon('link','Холбоосын тэмдэг','Link')]},
];
const modesPreview={
  rect:()=>({shapes:[{type:'rect',x:9,y:15,w:82,h:70,width:2.4}]}),
  ellipse:()=>({shapes:[newShape('ellipse',{x:9,y:11},{x:91,y:89})]}),
  triangle:()=>({shapes:[newShape('triangle',{x:10,y:9},{x:90,y:88})]}),
  line:()=>({shapes:[line(13,82,87,18)]}),
  path:()=>({shapes:[path([[8,75],[50,38,25,38,75,38],[91,24]],false),point(8,75,4),point(50,38,5),point(91,24,4),line(22,38,78,38)]}),
  connector:()=>({shapes:[rect(5,52,25,28,null,1),rect(70,20,25,28)],connectors:[link(0,1)]}),
  brace:()=>({shapes:[{type:'brace',x1:8,y1:32,x2:92,y2:32,depth:12}]}),
  text:()=>({shapes:[{type:'rect',x:7,y:11,w:86,h:78,width:1.6,dash:'dash'},{...text(50,50,'Aa'),size:27}]}),
  node:()=>({shapes:[point(50,50,33)]}),
  edge:()=>({shapes:[point(15,50,11),point(85,50,11)],connectors:[link(0,1)]}),
  image:()=>({shapes:[
    {...rect(9,8,82,84,null,0,11),fill:'none'},
    point(34,32,8),path([[12,76],[42,52],[56,67],[72,43],[89,64]],false,'none',palette.blue,2.4)]}),
  graph:()=>({shapes:[point(13,74,9),point(50,15,9),point(87,74,9),point(50,85,9)],
    connectors:[link(0,1,'none'),link(1,2,'none'),link(0,3,'none'),link(2,3,'none'),link(1,3,'none')]}),
};
export const previewScene=(entry,en,options)=>entry.how==='scene'?entry.value(en,options):modesPreview[entry.how==='graph'||entry.how==='image'?entry.how:entry.value]();

// Only translate and scale known document coordinates, not validated styles.
export function placeInsertScene(scene,{x,y,w,h}){
  const map=(s,key,f)=>Object.hasOwn(s,key)?{[key]:Math.round(f(s[key])*1e6)/1e6}:{};
  const px=v=>x+v*w/100,py=v=>y+v*h/100;
  const shapes=scene.shapes.map(s=>{
    if(s.type==='path')return {...s,points:s.points.map(p=>({...p,...map(p,'x',px),...map(p,'y',py),...map(p,'ix',px),
      ...map(p,'iy',py),...map(p,'ox',px),...map(p,'oy',py)}))};
    if(s.type==='line'||s.type==='brace')return {...s,...map(s,'x1',px),...map(s,'x2',px),...map(s,'y1',py),...map(s,'y2',py)};
    return {...s,...map(s,'x',px),...map(s,'y',py),...map(s,'w',v=>w*v/100),...map(s,'h',v=>h*v/100)};
  });
  return {shapes,connectors:structuredClone(scene.connectors??[])};
}
