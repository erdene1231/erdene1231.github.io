// Optional follow-on to the 100-day course (Package 05 / D12). No progress state.
export const roadmapTracks=[
 {
  id:'range-queries',
  title:['Завсрын шинэчлэлт ба асуулт','Range updates and queries'],
  prerequisites:['fenwick-tree','segment-tree'],
  lessons:['lazy-segment-tree','sqrt-algorithms'],
  practice:['cses|1735','cses|1736'],
  goal:['Завсарт өөрчлөлт хийхэд lazy үйлдлүүдийг зөв дарааллаар нэгтгээд, хэзээ блокчилсон арга илүү энгийн болохыг ялга.','Compose lazy operations in the correct order and recognize when block decomposition is simpler.'],
  checkpoint:['Ижил тест дээр нэмэх, утга оноох, нийлбэр асуух үйлдлийг холь. Богино массив дээр энгийн давталттай тулгаж, оноосны дараа нэмэх ба нэмсний дараа оноохын ялгааг тайлбарла.','Mix add, assign and sum queries. Compare against a direct loop on small arrays and explain why add-after-assign differs from assign-after-add.']
 },
 {
  id:'trees',
  title:['Өөрчлөлттэй модон зам ба зай','Dynamic tree paths and distances'],
  prerequisites:['lca','tree-dp','segment-tree'],
  lessons:['heavy-light-decomposition','centroid-decomposition'],
  practice:['cses|2134','cses|2080'],
  goal:['HLD-ээр модон замын асуулт, centroid decomposition-оор хамгийн ойрын тэмдэглэсэн оройг олж сур. Нэмэлт дасгалд centroid-ийн хуваалтыг тогтмол зайтай хос тоолоход тохируул.','Use HLD for tree path queries and study centroid decomposition through the nearest-marked-node example. As an extension, adapt the centroid split to count pairs at a fixed distance.'],
  checkpoint:['Гинж, од хэлбэрийн модон дээр замын максимум болон яг K зайтай хосын тоог жижиг шууд шийдлүүдтэй тулга. Хос бүрийг centroid-ийн аль алхамд нэг удаа тоолохоо тайлбарла.','On chain and star trees, check path maxima and exact-distance-K pair counts against brute force. Explain which centroid step counts each unordered pair once.']
 },
 {
  id:'graphs',
  title:['Графын бүтэц ба урсгал','Graph structure and flow'],
  prerequisites:['dfs','topological-sort','bipartite'],
  lessons:['scc','bridges-articulation','flows-cuts'],
  practice:['cses|1684','cses|1694'],
  goal:['Чиглэлтэй графт SCC ба 2-SAT, чиглэлгүй графт гүүр, багтаамжтай сүлжээнд урсгал ба огтлолыг ялгаж загварчил.','Model directed dependencies with SCC/2-SAT, undirected failures with bridges, and capacity limits with flow and cuts.'],
  checkpoint:['Зэрэгцээ ирмэгтэй жижиг графын гүүрийг ирмэг тус бүрийг хасаж шалга. Жижиг урсгалын сүлжээнд бүх s–t огтлолыг тоочиж, хамгийн бага огтлолыг олсон урсгалтай тулга.','Verify bridges by removing one edge at a time, including parallel edges. On a tiny flow network, enumerate s–t cuts and check the smallest cut against the computed flow.']
 },
 {
  id:'dp',
  title:['Төлөв загварчлах ба DP оновчлол','DP modeling and optimization'],
  prerequisites:['dynamic-programming','bitmask-dp','interval-dp'],
  lessons:['digit-dp','dp-optimizations'],
  practice:['cses|2220','cses|2088'],
  goal:['Digit DP-д төлөвөө дутуу орхихгүй бич. Хувааж эзлэх DP болон Knuth оновчлолыг нөхцөлийг нь баталсан үед л хэрэглэ.','Define digit DP states explicitly. Apply divide-and-conquer DP or Knuth optimization only after proving the required conditions.'],
  checkpoint:['Цифрийн тооллыг жижиг интервалд шууд тоололтой, нэгтгэх бодлогыг куб DP-тэй тулга. Тэнцүү optimum ба нөхцөл зөрчсөн эсрэг жишээг тусад нь шалга.','Check digit counts by enumeration and merge costs against cubic DP. Test tied optima and a counterexample where the optimization assumptions fail.']
 },
 {
  id:'strings',
  title:['Олон загвар ба дэд мөр','Multiple patterns and substrings'],
  prerequisites:['kmp','string-hashing','sorting'],
  lessons:['aho-corasick','suffix-array'],
  practice:['cses|2102','cses|2106'],
  goal:['Олон загварыг зэрэг хайх ба нэг мөрийн давтагдсан дэд мөр олох хоёр өөр зорилгод тохирох бүтцийг сонго.','Choose the right structure for matching many patterns versus finding repeated substrings in one text.'],
  checkpoint:['Давхцсан болон ижил загваруудтай жижиг мөрийг энгийн хайлттай тулга. Эрэмбэлсэн хөрш suffix-үүдийн LCP яагаад хамгийн урт давтагдсан дэд мөрийг өгдгийг тайлбарла.','Compare overlapping and duplicate pattern matches with naive search. Explain why the largest LCP of adjacent sorted suffixes gives the longest repeated substring.']
 },
 {
  id:'geometry',
  title:['Бүхэл тоон геометр ба sweep line','Integer geometry and sweep line'],
  prerequisites:['sorting','fenwick-tree'],
  lessons:['geometry','sweep-line'],
  practice:['cses|2190','cses|1740'],
  goal:['Чиглэл ба огтлолцлыг бүхэл тоогоор шалга. Sweep line-д ижил координаттай үйл явдлын дарааллыг бодлогын нөхцөлөөс гарга.','Use exact integer orientation and intersection tests. Derive the order of equal-coordinate sweep events from the problem’s boundary rules.'],
  checkpoint:['Нэг шулуун дээрх цэгүүд, хүрэлцсэн төгсгөл, давхардал, том координатыг турш. Жижиг тохиолдолд sweep-ийн тооллогыг бүх хос шалгадаг шийдэлтэй тулга.','Test collinear points, endpoint touches, duplicates and large coordinates. Compare sweep counts with all-pairs checks on small inputs.']
 },
 {
  id:'task-formats',
  title:['Дэд бодлого, интерактив ба мэдээлэл дамжуулалт','Subtasks, interactive tasks and communication'],
  prerequisites:['binary-search','bit-operations','debugging'],
  lessons:['subtask-strategy','interactive-communication'],
  practice:['cses|3112'],
  goal:['Жижиг хязгаараас ажиллах дэд бодлого эхлүүл. Асуулт эсвэл дамжуулах битийн төсвийг хэмжих энгийн локал grader бич.','Start with a working small-constraint subtask. Write a small local grader that measures your query or transmitted-bit budget.'],
  checkpoint:['Хоёртын хайлтын интерактив жишээг жижиг бүх нууц утгаар турш. Дамжуулалтын дасгалд кодлох, тайлах хэсгийг тусад нь ажиллуулж, хязгаараас хэтрэхэд тест унадаг болго.','Test an interactive binary search on every small hidden value. Run the encoder and decoder separately and make your harness fail if the budget is exceeded.']
 }
];

const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
const localized=(lang,mn,en)=>lang==='en'?en:mn;
export function roadmapNavigation(lang,current,showCourse=true){
 const text=(mn,en)=>localized(lang,mn,en);
 const nav=el('nav',null,'plan-route-nav');
 nav.lang=lang;nav.setAttribute('aria-label',text('Бэлтгэлийн хөтөлбөрүүд','Training plans'));
 for(const [key,label,href] of [['course',text('100 хоногийн үндсэн хөтөлбөр','100-day core course'),'#plan'],['advanced','Advanced / IOI','#plan/advanced']]){
  if(key==='course'&&!showCourse)continue;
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
export function renderAdvancedRoadmap({lang,language,tutorials,problems,openProblem,showCourse=true}){
 const text=(mn,en)=>localized(lang,mn,en),t=value=>value[lang==='en'?1:0];
 const roadmap=el('section',null,'advanced-roadmap'),header=el('header',null,'roadmap-header'),
  heading=el('h2',text('Advanced / IOI бэлтгэлийн замын зураг','Advanced / IOI training roadmap'));
 roadmap.lang=lang;roadmap.setAttribute('aria-labelledby','advanced-roadmap-title');heading.id='advanced-roadmap-title';heading.tabIndex=-1;
 const languageLabel=el('label',text('Хөтөлбөрийн хэл','Course language'));languageLabel.append(language);
 header.append(heading,languageLabel);
 roadmap.append(roadmapNavigation(lang,'advanced',showCourse),header,
  el('p',text('100 хоногийн үндсэн хөтөлбөрөөс тусдаа, ахисан шатны нэмэлт бэлтгэл. Үндсээ эзэмшсэн бол сонирхсон чиглэлээсээ шууд эхэлж болно. Энд ахиц тэмдэглэхгүй.','Optional training beyond the 100-day course. If you have the foundations, start with any track. This roadmap does not record progress.')),
  el('p',text('Нэг чиглэл сонго. Эхний удаа 60–90 минут төлөвлөж, хичээлээ уншаад дор хаяж нэг бодлогыг өөрөө оролд. Дараагийн удаа шалгах даалгавраа хий. Уншсан нь эзэмшсэн гэсэн үг биш.','Pick one track. Set aside 60–90 minutes to start a lesson and attempt at least one task independently. Use the next session for its checkpoint. Reading alone is not mastery.'),'learning-note'));
 const byId=new Map(tutorials.map(lesson=>[lesson.id,lesson]));
 const tutorialLinks=ids=>ids.flatMap(id=>{
  const lesson=byId.get(id);if(!lesson)return [];
  const english=lang==='en'&&lesson.translations?.en?.title;
  const a=link(english||lesson.title,'#tutorial/'+id);a.lang=english?'en':'mn';return [a];
 });
 const cards=el('ol',null,'roadmap-tracks');cards.setAttribute('role','list');
 for(const track of roadmapTracks){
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
  el('p',text('Холимог бэлтгэлд IOI, APIO эсвэл EGOI-ийн өмнө нь үзээгүй нэг тойргийг сонго. Тухайн тойргийн албан хугацааг ашигла. Дуусахад баталгаатай дэд бодлого, гацсан ажиглалт, дараа нь нөхөж бодох нэг бодлогоо тэмдэглэ.','For mixed practice, choose an unseen IOI, APIO or EGOI round and use its official time limit. Afterwards, note the subtasks you verified, the key observation you missed, and one problem to upsolve.')),
  link(text('Бодлогын сангаас эх сурвалжаар хайх','Find problems by source in the library'),'#library'));
 roadmap.append(cards,review);return roadmap;
}
