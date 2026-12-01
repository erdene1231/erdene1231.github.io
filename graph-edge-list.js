import {MAX_GRAPH_NODES,MAX_ARTBOARD_NODES} from './graph-limits.js?v=130';
import {arrangeInputForest} from './graph-edge-list-layout.js?v=134';
import {defaultCanvasBoard,defaultCanvasVertex} from './graph-height.js?v=158';
// Contest input only; never evaluates code, never changes the open graph itself.
const integer = value => /^\d{1,3}$/.test(value) ? Number(value) : NaN;
const round = value => Math.round(value * 100) / 100;
const MAX_CHARS = 16000;
const split = line => line.split(/\s+/);

export function parseWeightedEdgeList(text, {base=1,directed=false,custom='auto',artboard=false}={}) {
 if(typeof text!=='string'||text.length>MAX_CHARS)throw Error('Оролтын хэмжээ хэтэрсэн.');
 if(base!==0&&base!==1)throw Error('Дугаарлалтыг 0 эсвэл 1-ээс эхлүүлнэ.');
 if(!['auto','vertices','weights','ignore'].includes(custom))throw Error('Утгын мөрийн тохиргоо буруу.');
 const lines=[];
 for(const [i,raw] of text.split(/\r\n?|\n/).entries()){
  const comment=raw.indexOf('//');
  const body=(comment<0?raw:raw.slice(0,comment)).trim();
  if(body)lines.push({body,number:i+1,custom:comment>=0&&/^\s*custom(?:[\s:]|$)/i.test(raw.slice(comment+2))});
 }
 const header=lines.length?split(lines.shift().body):[];
 const n=integer(header[0]),m=header.length===1?null:integer(header[1]),large=artboard===true;
 const limit=large?MAX_ARTBOARD_NODES:MAX_GRAPH_NODES;
 if(![1,2].includes(header.length)||!Number.isInteger(n)||n<1||n>limit||(m!==null&&(!Number.isInteger(m)||m<0||m>100))){
  throw Error(large?'Эхний мөрөнд n эсвэл n m бичнэ. n: 1–64, m: 0–100.':'Эхний мөрөнд n эсвэл n m бичнэ. n: 1–32, m: 0–100.');
 }
 const endpoints=(fields)=>{
  const a=integer(fields[0]),b=integer(fields[1]);
  return fields.length>=2&&fields.length<=3&&a>=base&&a<base+n&&b>=base&&b<base+n?[a,b]:null;
 };
 // Infer only with an extra row that cannot itself be an edge. Otherwise keep strict m.
 const unambiguous=m!==null&&lines.length===m+1&&!endpoints(split(lines[0].body));
 const expectsValues=lines[0]?.custom||custom!=='auto'||unambiguous;
 const use=custom==='auto'?'vertices':custom;
 let values=[];
 if(expectsValues){
  if(m===null)throw Error('Утгын мөр ашиглах бол эхний мөрөнд n m бичнэ.');
  if(lines.length!==m+1)throw Error('n m-ийн дараа нэг утгын мөр, дараа нь яг m ирмэгийн мөр оруулна.');
  const row=lines.shift();
  if(use!=='ignore'){
   values=split(row.body);
   if(use==='vertices'&&values.length>n)throw Error(row.number+'-р мөр: оройн утга n-ээс олон байж болохгүй.');
   if(use==='weights'&&values.length!==m)throw Error(row.number+'-р мөр: ирмэгийн жингийн тоо m-тэй тэнцүү байна.');
   if(values.some(x=>x.length>100))throw Error(row.number+'-р мөр: нэг утга 100 тэмдэгтээс урт байна.');
  }
 }else if(m!==null&&lines.length!==m){
  const hint=lines.length===m+1?' Хэрэв эхнийх нь утгын мөр бол ард нь // custom бичих эсвэл доорх тохиргооноос сонгоно уу.':'';
  throw Error('Ирмэгийн мөрийн тоо m-тэй тэнцүү байна.'+hint);
 }else if(lines.length>100){
  throw Error('Нэг графд 100 хүртэл ирмэг оруулна.');
 }
 const cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
 const spread=(i,count)=>count===1?50:8+84*i/(count-1);
 const nodes=Array.from({length:n},(_,i)=>{
  const a=2*Math.PI*i/n-Math.PI/2,r=n>1?38:0,id=String(i+base);
  const [x,y]=large&&n>MAX_GRAPH_NODES?[spread(i%cols,cols),spread(Math.floor(i/cols),rows)]:[50+r*Math.cos(a),50+r*Math.sin(a)];
  return {id,label:id,x:round(x),y:round(y),...(use==='vertices'&&i<values.length?{annotation:values[i]}:{})};
 });
 const edges=[],edgeStyles=[];
 for(const [i,{body,number}] of lines.entries()){
  const fields=split(body),pair=endpoints(fields);
  if(!pair){
   throw Error(number+'-р мөр: '+base+'–'+(base+n-1)+' дугаартай хоёр орой, сонголтоор жин оруулна.');
  }
  if(use==='weights'&&fields.length===3)throw Error(number+'-р мөр: жинг утгын мөрөнд эсвэл ирмэг бүрийн ард бичнэ, хоёуланд нь бичихгүй.');
  const label=use==='weights'?values[i]:fields[2];
  if(label?.length>100)throw Error(number+'-р мөр: жин эсвэл шошго хэт урт.');
  edges.push(pair.map(String));edgeStyles.push(label?{label}:{});
 }
 if(n<=MAX_GRAPH_NODES)arrangeInputForest(nodes,edges,directed===true);
 // Keep small authored imports readable at ordinary phone widths. Dense
 // graphs have a larger design-pixel reference for their many vertices.
 const board=large?(n<=5?defaultCanvasBoard():n<=32?
  {width:600,height:400,heightUnits:100*400/600,fontSize:18}:
  {width:1200,height:800,heightUnits:100*800/1200,fontSize:16}):null;
 if(large)nodes.forEach(node=>Object.assign(node,n<=5?{...defaultCanvasVertex(),size:Math.min(32,Math.round(160/Math.sqrt(n)+4))}:{fill:'none'}));
 return {type:'diagram',kind:'graph',nodes,edges,...(edgeStyles.some(e=>e.label)?{edgeStyles}:{}),...(directed===true?{directed:true}:{}),...(board?{artboard:board}:{})};
}
