// A prerequisite is a directed edge from a published prerequisite to the
// published lesson that requires it. Study order, aliases and related
// lessons are deliberately not dependency sources.
import {view} from './tutorial-model.js?v=112';

const idFormat=/^[a-z0-9-]{1,80}$/;
const treeChain=['dfs','tree-basics','lca','heavy-light-decomposition'];
const eulerSection=/^(?:Repeated traversal, RMQ and distances|Давтан тойролт, RMQ ба зай|Euler[- ]tour\b|Эйлерийн тойролт)/iu;
const eulerLessonId=/^(?:(?:dfs|tree|graph)-)?euler-tour(?:-|$)/;
const eulerLessonTitle=/^(?:Euler[- ]tour|Эйлерийн тойролт)(?:$|\s*[-–—:])/iu;

export function prerequisiteGraph(published){
 const nodes=new Map();
 for(const t of published){if(t?.published!==false&&typeof t?.id==='string'&&idFormat.test(t.id)&&!nodes.has(t.id))nodes.set(t.id,t);}
 const before=new Map(),after=new Map();
 for(const id of nodes.keys()){before.set(id,[]);after.set(id,[]);}
 let edgeCount=0;
 for(const t of nodes.values()){
  if(!Array.isArray(t.prerequisiteIds))continue;
  for(const source of new Set(t.prerequisiteIds)){
   if(!nodes.has(source))continue;
   before.get(t.id).push(source);after.get(source).push(t.id);edgeCount++;
  }
 }
 const degrees=new Map([...before].map(([id,ids])=>[id,ids.length]));
 const queue=[...degrees.keys()].filter(id=>!degrees.get(id));
 for(let i=0;i<queue.length;i++){
  for(const id of after.get(queue[i])){const remaining=degrees.get(id)-1;degrees.set(id,remaining);if(!remaining)queue.push(id);}
 }
 return {nodes,before,after,edgeCount,acyclic:queue.length===nodes.size,
  treeExample:treeChain.every((id,i)=>nodes.has(id)&&(!i||after.get(treeChain[i-1]).includes(id)))?treeChain.slice():[]};
}

export function eulerTourSection(graph,lang){
 if([...graph.nodes.values()].some(t=>eulerLessonId.test(t.id)||eulerLessonTitle.test(t.title||'')||eulerLessonTitle.test(t.translations?.en?.title||'')))return null;
 const lesson=graph.nodes.get('lca');if(!lesson)return null;
 const shown=lang==='en'&&lesson.translations?.en?'en':'mn',doc=view(lesson,shown);
 const part=doc.sections?.findIndex(s=>eulerSection.test(s.title||''))??-1;
 return part<0?null:{id:lesson.id,part,title:doc.sections[part].title,lang:shown};
}

const el=(tag,text,cls)=>{const item=document.createElement(tag);if(text!==undefined)item.textContent=text;if(cls)item.className=cls;return item;};
const openLesson=(id,caption,lang,part)=>{const a=el('a',caption);a.href='#tutorial/'+id+(part===undefined?'':'/part/'+part);a.lang=lang;return a;};

// Keep the native disclosure and its keyboard focus. Render the full link
// index only if opened; ordinary tutorial searches do not rebuild the map.
export function mountPrerequisiteMap(placement){
 if(!placement)return ()=>{};
 placement.parentElement.querySelector('#tutorial-prerequisite-map')?.remove();
 const shell=el('details',undefined,'tutorial-prerequisite-map'),summary=el('summary'),panel=el('div',undefined,'prerequisite-map-panel');
 shell.id='tutorial-prerequisite-map';shell.dataset.siteNoTranslate='';shell.append(summary,panel);placement.after(shell);
 let topics,lang,graph,selected,needsRender=true;
 const text=(mn,en)=>lang==='en'?en:mn;
 const arrow=(visible=true)=>{const a=el('span',visible?'→':'','prerequisite-map-arrow');a.setAttribute('aria-hidden','true');return a;};
 function title(t){return view(t,lang).title;}
 function titleLanguage(t){return lang==='en'&&t.translations?.en?.title?'en':'mn';}
 function lessonLink(id){const t=graph.nodes.get(id);return openLesson(id,title(t),titleLanguage(t));}
 function render(){
  if(!shell.open||!needsRender)return;
  needsRender=false;
  const refocus=panel.contains(document.activeElement)&&document.activeElement.id==='prerequisite-map-lesson';
  const hadAll=!!panel.querySelector('[data-prerequisite-all][open]');
  panel.replaceChildren();
  if(!graph?.nodes.size){panel.append(el('p',text('Нийтлэгдсэн хичээлүүдийн урьдчилсан холбоос баталгаажаагүй байна.','Published prerequisite data is not available.')));return;}
  panel.append(el('p',text('Сум нь эхэлж үзэх хичээлээс түүнийг шаарддаг хичээл рүү заана. Зөвхөн шууд урьдчилсан холбоосыг харуулдаг.','Arrows point from the lesson to read first to the lesson that requires it. Only direct prerequisites are shown.')));
  if(!graph.acyclic){const warning=el('p',text('Зарим холбоос тойрог үүсгэж байна. Ийм холбоосыг сургалтын дараалал гэж бүү ашиглаарай.','Some prerequisites form a cycle. Do not treat those links as a study order.'),'prerequisite-map-warning');warning.setAttribute('role','status');panel.append(warning);}
  if(graph.treeExample.length){
   const example=el('section',undefined,'prerequisite-map-example'),chain=el('ol',undefined,'prerequisite-map-chain');
   chain.setAttribute('role','list');
   example.append(el('h3',text('Модны алгоритмын жишиг дараалал','Example: tree algorithms')));
   graph.treeExample.forEach((id,i)=>{const item=el('li');if(i)item.append(arrow());item.append(lessonLink(id));chain.append(item);});
   example.append(chain);
   const euler=eulerTourSection(graph,lang);
   if(euler){
    const p=el('p',undefined,'muted');
    p.append(document.createTextNode(text('Euler тойролт нь тусдаа хичээл биш, LCA доторх хэсэг: ','Euler tour is covered in a section of LCA, not a separate lesson: ')),openLesson(euler.id,euler.title,euler.lang,euler.part));
    example.append(p);
   }
   panel.append(example);
  }
  const label=el('label',text('Хичээл сонгох','Choose a lesson')),pick=el('select'),diagram=el('div',undefined,'prerequisite-map-diagram');
  diagram.id='prerequisite-map-connections';pick.id='prerequisite-map-lesson';label.htmlFor=pick.id;pick.setAttribute('aria-controls',diagram.id);label.append(pick);panel.append(label,diagram);
  if(!graph.nodes.has(selected))selected=graph.nodes.has('tree-basics')?'tree-basics':graph.nodes.keys().next().value;
  for(const [id,t] of graph.nodes){const option=el('option',title(t));option.value=id;option.lang=titleLanguage(t);pick.append(option);}
  pick.value=selected;
  function lane(heading,ids,empty,cls){
   const section=el('section',undefined,'prerequisite-map-lane '+cls);section.append(el('h4',heading));
   if(!ids.length)section.append(el('p',empty,'muted'));
   else{const list=el('ul');for(const id of ids){const item=el('li');item.append(lessonLink(id));list.append(item);}section.append(list);}
   return section;
  }
  function connections(){
   const before=graph.before.get(selected),after=graph.after.get(selected);
   diagram.replaceChildren(
    lane(text('Эхэлж үзэх','Read first'),before,text('Урьдчилсан хичээлгүй.','No direct prerequisites.'),'prerequisite-map-before'),
    arrow(before.length>0),
    lane(text('Сонгосон хичээл','Selected lesson'),[selected],'','prerequisite-map-selected'),
    arrow(after.length>0),
    lane(text('Энэ хичээлийг шаарддаг','Requires this lesson'),after,text('Шууд холбоотой дараагийн хичээлгүй.','No lessons require this one directly.'),'prerequisite-map-after')
   );
  }
  pick.onchange=()=>{if(graph.nodes.has(pick.value)){selected=pick.value;connections();}};
  connections();
  if(refocus)pick.focus({preventScroll:true});
  const all=el('details'),allHeading=el('summary',text('Бүх шууд холбоос','All direct links')+' ('+graph.edgeCount+')');all.dataset.prerequisiteAll='';all.append(allHeading);panel.append(all);
  all.ontoggle=()=>{
   if(!all.isConnected||!all.open||all.children.length>1)return;
   if(!graph.edgeCount){all.append(el('p',text('Шууд холбоосгүй.','No direct links.')));return;}
   const edges=el('ul',undefined,'prerequisite-map-edge-list');
   edges.setAttribute('role','list');
   for(const [to,ids] of graph.before)for(const from of ids){const row=el('li');row.dataset.prerequisite=from;row.dataset.lesson=to;
    const meaning=el('span',text(' нь урьдчилсан хичээл: ',' is a prerequisite for '),'prerequisite-map-sr');
    row.append(lessonLink(from),arrow(),meaning,lessonLink(to));edges.append(row);
   }
   all.append(edges);
  };
  all.open=hadAll;
 }
 shell.ontoggle=render;
 return (published,nextLang)=>{
  if(topics!==published){topics=published;graph=prerequisiteGraph(published);needsRender=true;}
  if(lang!==nextLang){lang=nextLang;shell.lang=lang;summary.textContent=text('Урьдчилсан хичээлийн зураглал','Prerequisite map');needsRender=true;}
  render();
 };
}
