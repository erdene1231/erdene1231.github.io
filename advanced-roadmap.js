const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
const localized=(lang,mn,en)=>lang==='en'?en:mn;
export function roadmapNavigation(lang,current,showCourse=true,showAdvanced=true){
 const text=(mn,en)=>localized(lang,mn,en);
 const nav=el('nav',null,'plan-route-nav');
 nav.lang=lang;nav.setAttribute('aria-label',text('Бэлтгэлийн хөтөлбөрүүд','Training plans'));
 for(const [key,label,href] of [['course',text('100 хоногийн үндсэн хөтөлбөр','100-day core course'),'#plan'],['advanced','Advanced / IOI','#plan/advanced']]){
  if(key==='course'&&!showCourse||key==='advanced'&&!showAdvanced)continue;
  const a=link(label,href);if(key===current)a.setAttribute('aria-current','page');nav.append(a);
 }
 return nav;
}
function items(title,list){
 if(!list.length)return null;
 const box=el('div',null,'roadmap-links'),ul=el('ul');box.append(el('h4',title),ul);
 for(const item of list){const li=el('li');li.append(item);ul.append(li);}
 return box;
}
export function renderAdvancedRoadmap({lang,language,tutorials,problems,openProblem,roadmapData,showCourse=true}){
 const text=(mn,en)=>localized(lang,mn,en),t=value=>value[lang==='en'?1:0];
 const roadmap=el('section',null,'advanced-roadmap'),header=el('header',null,'roadmap-header'),
  heading=el('h2',text('Advanced / IOI бэлтгэлийн замын зураг','Advanced / IOI training roadmap'));
 roadmap.lang=lang;roadmap.setAttribute('aria-labelledby','advanced-roadmap-title');heading.id='advanced-roadmap-title';heading.tabIndex=-1;
 const languageLabel=el('label',text('Хөтөлбөрийн хэл','Course language'));languageLabel.append(language);
 header.append(heading,languageLabel);
 roadmap.append(roadmapNavigation(lang,'advanced',showCourse),header,
  el('p',t(roadmapData.intro)),
  el('p',t(roadmapData.instructions),'learning-note'));
 const byId=new Map(tutorials.map(lesson=>[lesson.id,lesson]));
 const tutorialLinks=ids=>ids.flatMap(id=>{
  const lesson=byId.get(id);if(!lesson)return [];
  const english=lang==='en'&&lesson.translations?.en?.title;
  const a=link(english||lesson.title,'#tutorial/'+id);a.lang=english?'en':'mn';return [a];
 });
 const cards=el('ol',null,'roadmap-tracks');cards.setAttribute('role','list');
 for(const track of roadmapData.tracks){
  const card=el('li',null,'roadmap-track'),title=el('h3',t(track.title));
  card.dataset.roadmapTrack=track.id;card.append(title,el('p',t(track.goal)));
  const review=items(text('Эхлээд сэргээх хичээл','Prerequisites to review'),tutorialLinks(track.prerequisites));
  const lessons=items(text('Үргэлжлүүлж үзэх хичээл','Next lessons'),tutorialLinks(track.lessons));
  if(review)card.append(review);if(lessons)card.append(lessons);
  if(!lessons)card.append(el('p',text('Энэ чиглэлийн хичээлийн холбоос одоогоор алга. Доорх дасгалаар өөрийгөө шалгаж болно.','Lesson links for this track are not available right now. You can still try the checkpoint.'),'muted'));
  const practice=items(text('Бие дааж бодох','Practice problems'),track.practice.flatMap(key=>{
   const problem=problems.get(key);if(!problem||problem.archived)return [];
   const a=link(problem.source+' · '+problem.title,'#problem/'+encodeURIComponent(problem.id));
   a.onclick=e=>{if(!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();openProblem(problem);}};
   return [a];
  }));
  if(practice)card.append(practice);
  card.append(el('h4',text('Өөрийгөө шалгах','Checkpoint')),el('p',t(track.checkpoint)));cards.append(card);
 }
 const review=el('section',null,'roadmap-virtual');
 review.append(el('h3',text('Өмнөх олимпиадаар өөрийгөө шалгах','Try a past olympiad round')),
  el('p',t(roadmapData.debrief)),
  link(text('Бодлогын сангаас эх сурвалжаар хайх','Find problems by source in the library'),'#library'));
 roadmap.append(cards,review);return roadmap;
}
