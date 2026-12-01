// A visual in progress belongs to its original edition and exact insertion
// anchor, not whichever lesson happens to be open when Graph Studio returns.
const signature=value=>JSON.stringify(value);
const descriptor=value=>typeof value?.key==='string'&&value.key?{key:value.key}:{signature:signature(value)};
function uniqueMatch(values,ref){
 if(!ref)return -1;
 const matches=[];values.forEach((value,index)=>{
  if(ref.key?value.key===ref.key:signature(value)===ref.signature)matches.push(index);
 });
 return matches.length===1?matches[0]:-1;
}
export function visualDestination(section,index,after){
 const blocks=section.blocks;
 if(after&&blocks.indexOf(after)+1===index&&blocks.includes(after))return {section:descriptor(section),anchor:descriptor(after),side:'after'};
 if(index<blocks.length)return {section:descriptor(section),anchor:descriptor(blocks[index]),side:'before'};
 return {section:descriptor(section),side:'end'};
}
export function restoreVisualDestination(sections,origin){
 const section=uniqueMatch(sections,origin?.section);
 if(section<0)return null;
 const blocks=sections[section].blocks;
 if(origin.side==='end')return {section,index:blocks.length,side:'end'};
 const anchor=uniqueMatch(blocks,origin.anchor);
 return {section,index:anchor<0?null:anchor+(origin.side==='after'?1:0),side:origin.side};
}
