// Original teaching examples inspired by common handbook diagram styles.
// Template factories create fresh documents; no template is a shared draft.
const palette = {
  outline:'#64748B', ink:'#17263A', light:'#F5F8FC', blue:'#2563A6', blueInk:'#164575',
  blueWash:'#DBEAFE', amber:'#A16207', amberWash:'#FEF3C7', green:'#14804F', greenWash:'#DCFCE7',
};
const line=(x1,y1,x2,y2,opts={})=>({type:'line',x1,y1,x2,y2,stroke:palette.outline,width:2,...opts});
const cell=(x,y,w,h,text,opts={})=>({type:'rect',x,y,w,h,stroke:palette.outline,fill:palette.light,
  width:1,text,textColor:palette.ink,...opts});
const label=(x,y,text,opts={})=>({type:'text',x,y,text,size:13,...opts});
const point=(id,label,x,y,extra={})=>({id,label,x,y,...extra});
const diagram=(shapes)=>({
  type:'diagram',kind:'graph',shapesOnly:true,
  // Existing diagram validators expect at least one node. The shape canvas
  // deliberately hides this placeholder rather than drawing a fake vertex.
  nodes:[point('canvas','·',50,50)],edges:[],edgeStyles:[],shapes,
});
const round=n=>Math.round(n*10000)/10000;

function rangeArray(){
  const values=[4,1,7,3,5,2],x=8,w=14,y=36,h=22,lo=1,hi=4;
  const selected={fill:palette.blueWash,stroke:palette.blue};
  const ax=x+lo*w,bx=x+(hi+1)*w;
  return diagram([
    ...values.map((v,i)=>cell(x+i*w,y,w,h,String(v),i>=lo&&i<=hi?selected:{})),
    ...values.map((_,i)=>label(x+(i+.5)*w,29,String(i))),
    line(ax,63,ax,70,{stroke:palette.blue}),
    line(bx,63,bx,70,{stroke:palette.blue}),
    line(ax,70,bx,70,{stroke:palette.blue}),
    label((ax+bx)/2,81,'sum(1, 4) = 16',{size:15}),
  ]);
}

function prefixRectangle(){
  const values=[[2,3,1,4,0],[1,4,2,0,5],[3,1,6,2,1],[0,2,1,3,4],[5,0,2,1,2]];
  // Highlight rows 1..3 / columns 1..3. The four prefix endpoints live in
  // the header-adjacent cells, separate from the numeric values.
  const inRange=(r,c)=>r>=1&&r<=3&&c>=1&&c<=3;
  const bounds=(r,c)=>r===3&&c===3?'A':r===0&&c===3?'B':r===3&&c===0?'C':r===0&&c===0?'D':null;
  const x=24,y=16,w=11,h=12;
  const cells=values.flatMap((row,r)=>row.map((v,c)=>{
    const mark=bounds(r,c);
    return cell(x+c*w,y+r*h,w,h,String(v),inRange(r,c)?{fill:palette.blueWash,stroke:palette.blue}:
      mark?{fill:palette.amberWash,stroke:palette.amber}:{});
  }));
  return diagram([
    ...cells,
    ...values.flatMap((_,i)=>[label(x+(i+.5)*w,10,String(i)),label(x-7,y+(i+.5)*h,String(i))]),
    // Prefix corners are lettered just inside their corresponding cells.
    ...values.flatMap((row,r)=>row.flatMap((_,c)=>bounds(r,c)?
      [label(x+c*w+w*.78,y+r*h+h*.2,bounds(r,c),{size:9,textColor:palette.amber})]:[])),
    label(51,88,'S(A) − S(B) − S(C) + S(D)',{size:13}),
  ]);
}

function segmentTree(){
  // Four leaves keep actual graph vertices separated on portrait phones.
  const leaves=[2,5,1,3],nodes=[],edges=[],edgeStyles=[];
  const insert=(lo,hi,d,parent)=>{
    const id=lo+':'+hi,leaf=lo===hi;
    const sum=leaves.slice(lo,hi+1).reduce((a,b)=>a+b,0);
    nodes.push(point(id,String(sum),round(12+(lo+hi)*76/(2*(leaves.length-1))),16+d*34,{
      color:!d?palette.blueWash:leaf?palette.light:palette.greenWash,textColor:palette.ink,
      ...(!d?{annotation:'[0, 3]',annotationDy:-29}:{}),
    }));
    if(parent!==null){edges.push([parent,id]);edgeStyles.push({direction:'none',color:palette.outline});}
    if(!leaf){const mid=(lo+hi)>>1;insert(lo,mid,d+1,id);insert(mid+1,hi,d+1,id);}
  };
  insert(0,leaves.length-1,0,null);
  return {type:'diagram',kind:'tree',nodes,edges,edgeStyles,highlights:['0:3']};
}

function weightedRoute(){
  const a=point('A','A',12,49,{color:palette.greenWash,textColor:palette.green});
  const b=point('B','B',39,23),c=point('C','C',39,75),d=point('D','D',68,23),e=point('E','E',68,75);
  const f=point('F','F',91,49,{color:palette.blueWash,textColor:palette.blueInk});
  const arcs=[['A','B',3,true],['A','C',7],['B','D',2,true],['B','E',6],['C','E',1],['D','F',4,true],['E','F',3]];
  return {
    type:'diagram',kind:'graph',
    nodes:[a,b,c,d,e,f],
    edges:arcs.map(([u,v])=>[u,v]),
    edgeStyles:arcs.map(([, ,weight,chosen])=>({direction:'forward',label:String(weight),
      color:chosen?palette.blue:palette.outline,labelDy:-12})),
    highlights:['A','F'],
  };
}

function flowchart(lang){
  const en=lang==='en';
  const arrow={arrow:'end',stroke:palette.blue};
  const start={fill:palette.greenWash,stroke:palette.green,radius:48,width:2};
  const step={fill:palette.blueWash,stroke:palette.blue,radius:11,width:2};
  return diagram([
    line(50,15,50,21,arrow),line(50,32,50,38,arrow),
    line(34,48,50,38),line(50,38,66,48),line(66,48,50,58),line(50,58,34,48),
    line(34,48,22,48,{stroke:palette.blue}),line(22,48,22,64,arrow),
    line(66,48,78,48,{stroke:palette.blue}),line(78,48,78,64,arrow),
    line(22,75,22,83,{stroke:palette.blue}),line(78,75,78,83,{stroke:palette.blue}),
    line(22,83,78,83,{stroke:palette.blue}),line(50,83,50,89,arrow),
    cell(34,5,32,10,en?'Start':'Эхлэх',start),
    cell(34,21,32,11,en?'Read x':'x унших',step),
    label(50,48,'x > 0?',{size:14}),
    label(20,43,en?'Yes':'Тийм'),label(80,43,en?'No':'Үгүй'),
    cell(7,64,30,11,en?'Print x':'x хэвлэх',step),
    cell(63,64,30,11,en?'Print 0':'0 хэвлэх',step),
    cell(34,89,32,10,en?'End':'Дуусах',start),
  ]);
}

function coordinateTriangle(){
  const origin=[20,82],xPos=i=>20+12*i,yPos=i=>82-14*i;
  const dot=(x,y)=>cell(x-1,y-1,2,2,'',{fill:palette.blue,stroke:palette.blue,radius:50});
  const [ax,ay]=[xPos(1),yPos(1)],[bx,by]=[xPos(4),yPos(1)],[cx,cy]=[xPos(3),yPos(3)];
  return diagram([
    line(...origin,93,82,{arrow:'end'}),line(...origin,20,9,{arrow:'end'}),
    ...[1,2,3,4,5].flatMap(i=>[line(xPos(i),81,xPos(i),84,{width:1}),label(xPos(i),89,String(i))]),
    ...[1,2,3,4].flatMap(i=>[line(18,yPos(i),21,yPos(i),{width:1}),label(15,yPos(i),String(i))]),
    label(15,89,'0'),label(93,89,'x',{size:15}),label(15,9,'y',{size:15}),
    line(...origin,ax,ay,{dash:'dot',width:1}),
    line(cx,cy,cx,82,{dash:'dash',width:1}),line(20,cy,cx,cy,{dash:'dash',width:1}),
    line(ax,ay,bx,by,{stroke:palette.blue,width:3}),
    line(bx,by,cx,cy,{stroke:palette.blue,width:3}),
    line(cx,cy,ax,ay,{stroke:palette.blue,width:3}),
    dot(ax,ay),dot(bx,by),dot(cx,cy),
    label(ax-4,ay-6,'A'),label(bx+5,by-4,'B'),label(cx,cy-7,'C'),
  ]);
}

const entries=[
 ['range-array','Массивын муж','Array range','Индекс, утга, тодруулсан муж болон нийлбэрийн жишээ.','Indexed cells, a highlighted range, and its sum.',rangeArray],
 ['prefix-rectangle','2D нийлбэрийн хүснэгт','2D prefix-sum grid','Тодруулсан тэгш өнцөгт, дөрвөн булан, prefix нийлбэрийн томьёо.','A highlighted rectangle, its four prefix corners, and the inclusion–exclusion equation.',prefixRectangle],
 ['segment-tree','Хэрчмийн мод','Segment tree','Дөрвөн утгын нийлбэрийн мод. Орой, ирмэг бүрийг засаж болно.','A sum tree over four values. Each vertex and edge is editable.',segmentTree],
 ['weighted-route','Жинтэй чиглэлтэй граф','Directed weighted graph','Жин болон чиглэлийг харуулж, сонгосон замыг өнгөөр ялгана.','Edge weights and directions with a highlighted route.',weightedRoute],
 ['flowchart','Үйлдлийн бүдүүвч','Flowchart','Нөхцөл шалгаж хоёр салаад нийлдэг энгийн бүдүүвч.','A decision splits into two branches that rejoin at the end.',flowchart],
 ['coordinate-triangle','Координат дээрх гурвалжин','Coordinate triangle','X/Y тэнхлэг, гурван цэг, тасархай проекцын шугам.','X/Y axes, three labeled points, and dashed projection lines.',coordinateTriangle],
];
export const graphTemplates=Object.freeze(entries.map(([id,mn,en,descriptionMn,descriptionEn])=>
  Object.freeze({id,mn,en,descriptionMn,descriptionEn})));

export function makeGraphTemplate(id,language='mn'){
  const selected=entries.find(entry=>entry[0]===id);
  if(!selected)throw new Error('Unknown graph template.');
  const en=language==='en';
  return {...selected[5](en?'en':'mn'),artboard:{width:640,height:384,heightUnits:60},caption:selected[en?2:1]};
}
