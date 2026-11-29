// Contest input only; never evaluates code, never changes the open graph itself.
const integer = value => /^\d{1,3}$/.test(value) ? Number(value) : NaN;
const round = value => Math.round(value * 100) / 100;
const MAX_CHARS = 16000;

export function parseWeightedEdgeList(text, {base=1,directed=false}={}) {
 if(typeof text!=='string'||text.length>MAX_CHARS)throw Error('Оролтын хэмжээ хэтэрсэн.');
 if(base!==0&&base!==1)throw Error('Дугаарлалтыг 0 эсвэл 1-ээс эхлүүлнэ.');
 const lines=text.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const header=lines.shift()?.split(/\s+/)??[],n=integer(header[0]),m=integer(header[1]);
 if(header.length!==2||!Number.isInteger(n)||n<1||n>30||!Number.isInteger(m)||m<0||m>100){
  throw Error('Эхний мөрөнд n m бичнэ. n: 1–30, m: 0–100.');
 }
 if(lines.length!==m)throw Error('Ирмэгийн мөрийн тоо m-тэй тэнцүү байна.');
 const nodes=Array.from({length:n},(_,i)=>{
  const a=2*Math.PI*i/n-Math.PI/2,r=n>1?38:0,id=String(i+base);
  return {id,label:id,x:round(50+r*Math.cos(a)),y:round(50+r*Math.sin(a))};
 });
 const edges=[],edgeStyles=[];
 for(const [i,line] of lines.entries()){
  const fields=line.split(/\s+/),a=integer(fields[0]),b=integer(fields[1]);
  if(fields.length<2||fields.length>3||!Number.isInteger(a)||!Number.isInteger(b)||a<base||a>=base+n||b<base||b>=base+n){
   throw Error((i+2)+'-р мөр: '+base+'–'+(base+n-1)+' дугаартай хоёр орой, сонголтоор жин оруулна.');
  }
  const label=fields[2];if(label?.length>100)throw Error((i+2)+'-р мөр: жин эсвэл шошго хэт урт.');
  edges.push([String(a),String(b)]);edgeStyles.push(label?{label}:{});
 }
 return {type:'diagram',kind:'graph',nodes,edges,...(edgeStyles.some(e=>e.label)?{edgeStyles}:{}),...(directed===true?{directed:true}:{})};
}
