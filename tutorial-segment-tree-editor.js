import {validateSegmentTree} from './tutorial-segment-tree.js?v=128';

const make=(tag,text,cls)=>{
  const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;
};
const list=value=>value.trim().split(/[\s,]+/).filter(Boolean);
function indices(value){
  const items=list(value);
  if(items.some(x=>!/^(?:0|[1-9]\d*)$/.test(x)))throw Error('Индексүүдийг сөрөг бус бүхэл тоогоор оруулна уу.');
  return items.map(Number);
}
function levels(nodes){
  const lines=[];
  for(let count=1,i=0;i<nodes.length;i+=count,count*=2)lines.push(nodes.slice(i,i+count).join(' '));
  return lines.join('\n');
}
export function segmentTreeControls(parent,block,commit){
  const tools=make('details',undefined,'segment-tree-editor');
  tools.append(make('summary','Сегментийн модны өгөгдөл'),
    make('p','Навч болон оройг зүүнээс баруун тийш оруулна. Орой бүр нийлбэр/хойшлуулсан нэмэлт хэлбэртэй. Навчны тоо 2, 4, 8 эсвэл 16 байж болно.','muted'));
  const tree=block.segmentTree;
  function field(label,value,rows){
    const group=make('label',label), input=make(rows?'textarea':'input');
    input.value=value;input.maxLength=500;input.spellcheck=false;if(rows)input.rows=rows;
    group.append(input);tools.append(group);return input;
  }
  const leaves=field('Массивын хадгалсан утгууд',block.rows[0].join(' '),2),
    nodes=field('Оройн нийлбэр/нэмэлт (түвшин дарааллаар)',levels(tree.nodes),4),
    path=field('Улаан сумны төгсгөлийн оройн дугаар (үндэс 1)',tree.path.join(' ')),
    changed=field('Өөрчлөгдсөн навчны индексүүд (0-ээс)',tree.changed.join(' ')),
    range=field('Хаалтын хоёр хязгаар [a, b) (хоосон бол нуух)',tree.range?.join(' ')??'');
  const apply=make('button','Модны өгөгдлийг хэрэглэх'),status=make('p',undefined,'muted');
  apply.type='button';status.setAttribute('role','status');
  apply.addEventListener('click',()=>{
    try{
      const segmentTree={version:1,nodes:list(nodes.value),path:indices(path.value),changed:indices(changed.value)};
      if(range.value.trim())segmentTree.range=indices(range.value);
      const candidate={...block,rows:[list(leaves.value)],segmentTree};
      validateSegmentTree(candidate);
      if(JSON.stringify([candidate.rows,candidate.segmentTree])===JSON.stringify([block.rows,block.segmentTree])){
        status.textContent='Өөрчлөлт алга.';return;
      }
      if(commit(candidate,apply))status.textContent='Модны өгөгдөл шинэчлэгдлээ.';
    }catch(e){status.textContent=e.message;}
  });
  tools.append(apply,status);parent.append(tools);
}
