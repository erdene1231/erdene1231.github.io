// A bounded, read-only explanation of common semantic-table publication holds.
// Call only after the server rejects a publish with the compatibility sentinel;
// these observations never grant permission to publish or change draft data.
export const NATIVE_TABLE_PUBLICATION_HELD='PUBLIC_READER_COMPATIBILITY_REQUIRED';
const MAX_HINTS=6,MAX_ADDRESSES=8,MAX_SECTIONS=80,MAX_BLOCKS=100,MAX_ROWS=20,MAX_COLS=30;
const blank=value=>typeof value==='string'&&!value.trim();
const list=value=>Array.isArray(value)?value:[];
const columnName=col=>{
 let result='';for(let n=col+1;n>0;n=Math.floor((n-1)/26))result=String.fromCharCode(65+(n-1)%26)+result;
 return result;
};
const address=(row,col)=>columnName(col)+(row+1);
function locations(body){
 const results=[];let limited=false;
 const add=hint=>{if(results.length<MAX_HINTS)results.push(hint);else limited=true;};
 const table=(block,location)=>{
  if(block?.type!=='diagram'||!['graph','tree'].includes(block.kind)||block.lessonGrid?.kind!=='table'||
     !Array.isArray(block.shapes)||block.shapes.length!==1||block.shapes[0]?.type!=='table')return;
  const s=block.shapes[0],rows=list(s.rows),headers=list(s.colLabels),merges=list(s.merges);
  // Malformed/out-of-range data still gets the generic server hold rather
  // than an invented coordinate or an unbounded scan.
  if(rows.length>MAX_ROWS||headers.length>MAX_COLS||rows.some(row=>!Array.isArray(row)||row.length>MAX_COLS)||merges.length>MAX_ROWS*MAX_COLS)return;
  const headerAddresses=[],cellAddresses=[];
  let headerCount=0,cellCount=0;
  headers.forEach((v,c)=>{if(blank(v)){headerCount++;if(headerAddresses.length<MAX_ADDRESSES)headerAddresses.push(columnName(c));}});
  rows.forEach((row,r)=>row.forEach((v,c)=>{if(blank(v)){cellCount++;if(cellAddresses.length<MAX_ADDRESSES)cellAddresses.push(address(r,c));}}));
  if(headerCount){add({location,kind:'header',addresses:headerAddresses,more:headerCount>headerAddresses.length});}
  if(cellCount){add({location,kind:'body',addresses:cellAddresses,more:cellCount>cellAddresses.length});}
  if(results.length>=MAX_HINTS){limited=true;return;}
  const fontAt=(r,c)=>s.cellFontSizes?.[r+','+c];
  let examined=0;
  for(const merge of merges){
   if(!Array.isArray(merge)||merge.length!==4||!merge.every(Number.isInteger))continue;
   const [r,c,h,w]=merge;
   if(r<0||c<0||h<1||w<1||r+h>rows.length||c+w>MAX_COLS||
      rows.slice(r,r+h).some(row=>c+w>row.length))continue;
   // Valid merges do not overlap; malformed repeated merges cannot keep
   // the guidance generator busy past the maximum number of native cells.
   if(examined+h*w>MAX_ROWS*MAX_COLS){limited=true;return;}
   examined+=h*w;
   const anchor=rows[r][c],anchorFont=fontAt(r,c);
   if(typeof anchor!=='string')continue;
   for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++){
    if(y===r&&x===c||typeof rows[y][x]!=='string')continue;
    const textDiff=rows[y][x]!==anchor,fontDiff=fontAt(y,x)!==anchorFont;
    if(!textDiff&&!fontDiff)continue;
    add({location,kind:'merge',anchor:address(r,c),covered:address(y,x),textDiff,fontDiff});
    if(results.length>=MAX_HINTS){limited=true;return;}
   }
  }
 };
 for(const [edition,part] of [['mn',body],['en',body?.translations?.en]]){
  const sections=list(part?.sections);
  if(sections.length>MAX_SECTIONS)limited=true;
  for(let s=0;s<Math.min(sections.length,MAX_SECTIONS);s++){
   const blocks=list(sections[s]?.blocks);
   if(blocks.length>MAX_BLOCKS)limited=true;
   for(let b=0;b<Math.min(blocks.length,MAX_BLOCKS);b++){
    table(blocks[b],{edition,section:s+1,block:b+1});
    if(results.length>=MAX_HINTS)return {results,limited:true};
   }
  }
 }
 return {results,limited};
}
const messages={
 en:{intro:'Publication is on hold for compatibility with older tutorial readers. Your saved draft is unchanged.',
  generic:'Check the held visual in Graph Studio before trying to publish again.',
  specific:'Check these table locations in Graph Studio, then try publishing again. Other compatibility checks may still apply.',
  location:({edition,section,block})=>`${edition==='mn'?'Mongolian':'English'} edition · Section ${section} · Block ${block}`,
  header:a=>`Blank column headers: ${a}. Fill in the headers.`,body:a=>`Blank body cells: ${a}. Fill in the cells.`,
  merge:({anchor,covered,textDiff,fontDiff})=>`Merge anchor ${anchor}, covered cell ${covered}: ${textDiff&&fontDiff?'text and font size differ':textDiff?'text differs':'font size differs'}. Make ${textDiff&&fontDiff?'both match the anchor exactly (including automatic font sizing)':textDiff?'the text match the anchor':'the font size match the anchor (including automatic sizing)'}, or unmerge.`,
  limited:'Additional table locations may need attention.'},
 mn:{intro:'Хуучин хичээл уншигчтай нийцүүлэх шаардлагатай дүрс байгаа тул нийтлээгүй. Хадгалсан ноорог өөрчлөгдөөгүй.',
  generic:'Graph Studio-д тухайн дүрсээ шалгаад дахин нийтлэхээр оролдоно уу.',
  specific:'Graph Studio-д доорх хүснэгтийн хэсгүүдийг засаад дахин нийтлэхээр оролдоно уу. Нийцлийн бусад шаардлага мөн хамаарч болно.',
  location:({edition,section,block})=>`${edition==='mn'?'Монгол':'Англи'} хувилбар · ${section}-р хэсэг · ${block}-р блок`,
  header:a=>`Хоосон баганын толгой: ${a}. Толгойг бөглөнө үү.`,body:a=>`Хоосон нүд: ${a}. Нүдний утгыг бөглөнө үү.`,
  merge:({anchor,covered,textDiff,fontDiff})=>`Нэгтгэлийн үндсэн нүд ${anchor}, хамрагдсан нүд ${covered}: ${textDiff&&fontDiff?'бичвэр, үсгийн хэмжээ ялгаатай':textDiff?'бичвэр ялгаатай':'үсгийн хэмжээ ялгаатай'}. ${textDiff&&fontDiff?'Бичвэр болон үсгийн хэмжээг (автомат тохиргоог оролцуулан) үндсэн нүдтэй ижил болгоно уу':textDiff?'Бичвэрийг үндсэн нүдтэй ижил болгоно уу':'Үсгийн хэмжээг (автомат тохиргоог оролцуулан) үндсэн нүдтэй ижил болгоно уу'}, эсвэл нэгтгэлийг цуцална уу.`,
  limited:'Шалгах шаардлагатай өөр хүснэгтийн хэсэг байж болно.'}
};

export function nativeTablePublicationGuidance(body,locale='mn'){
 const text=messages[locale==='en'?'en':'mn'],{results,limited}=locations(body);
 const lead=NATIVE_TABLE_PUBLICATION_HELD+': '+text.intro;
 if(!results.length)return lead+' '+text.generic;
 const lines=results.map(issue=>{
  const details=issue.kind==='merge'?text.merge(issue):text[issue.kind](issue.addresses.join(', ')+(issue.more?', …':''));
  return text.location(issue.location)+': '+details;
 });
 return [lead+' '+text.specific,...lines,...(limited?[text.limited]:[])].join('\n');
}
