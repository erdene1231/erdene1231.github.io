import {uiIcon} from './ui-icons.js?v=1';
import {csesSections} from './cses-index.js?v=1';
import {bindProblemLink} from './problem-links.js?v=5';

export function indexCsesProblems(problems) {
 const index=new Map();
 for(const problem of problems){
  if(String(problem.source).trim().toLowerCase()!=='cses')continue;
  const match=/^https?:\/\/(?:www\.)?cses\.fi\/problemset\/task\/(\d+)\/?(?:[?#].*)?$/i.exec(problem.url||'');
  const key=match?.[1]||String(problem.sourceId??problem.ref??'');
  if(!/^\d+$/.test(key))continue;
  const id=Number(key);
  // Prefer the canonical catalog entry when an older alias also exists.
  if(!index.has(id)||problem.id==='cses-'+id)index.set(id,problem);
 }
 return index;
}

const nameOrder=new Intl.Collator('en',{numeric:true});
export function sortTasks(rows,mode){
 if(mode==='name')return [...rows].sort((a,b)=>nameOrder.compare(a[1],b[1]));
 if(mode==='solved')return [...rows].sort((a,b)=>b[2]-a[2]);
 return rows;
}

export function createCsesView(root,{siteText:t,openProblem,getStatus}){
 const sort=new Map();
 let catalog,index,builtLang,builtLoading,built=false;
 let marks=[];
 const make=(tag,cls='',text='')=>{
  const element=document.createElement(tag);
  if(cls)element.className=cls;
  if(text)element.textContent=text;
  return element;
 };
 const updateStatus=()=>{
  for(const group of marks){
   let solved=0;
   for(const [mark,id] of group.rows){
    const status=id?getStatus(id):'new';
    if(status==='solved')solved++;
    mark.className='cses-mark '+(status==='solved'||status==='trying'?status:'new');
    mark.textContent=status==='solved'?'✓':status==='trying'?'◐':'–';
    const label=status==='solved'?t('Бодсон','Solved'):status==='trying'?t('Бодож байгаа','In progress'):t('Эхлээгүй','Not started');
    mark.title=label;
    mark.setAttribute('aria-label',label);
   }
   group.badge.textContent=solved+' / '+group.rows.length+' '+t('бодлого',group.rows.length===1?'problem':'problems');
   group.meter.max=group.rows.length;group.meter.value=solved;
  }
 };
 return function render(problems,loading){
  const lang=t('mn','en');
  if(built&&catalog===problems&&builtLang===lang&&builtLoading===loading){updateStatus();return;}
  if(catalog!==problems||!index){catalog=problems;index=indexCsesProblems(problems);}
  builtLang=lang;builtLoading=loading;built=true;marks=[];
  const main=document.createDocumentFragment();
  const header=make('header','cses-header');
  const title=make('h1','','CSES');title.id='cses-title';
  const note=make('p','muted',t('18 ангилал · 400 бодлого','18 categories · 400 problems'));
  const source=make('a','','CSES');source.href='https://cses.fi/problemset/';source.append(uiIcon('external-link',15));
  const stats=make('p','muted cses-source-stats');
  stats.append(t('Бодсон / оролдсон хүний тоо','People who solved / attempted'),source,t('· 2026-12-15-ны мэдээлэл','· Snapshot from 2026-12-15'));
  const jump=make('select','cses-jump');jump.setAttribute('aria-label',t('Ангилал руу очих','Jump to category'));
  jump.append(new Option(t('Ангилал руу очих','Jump to category'),''));
  jump.onchange=()=>{const target=document.getElementById('cses-'+jump.value+'-heading');if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}jump.value='';};
  const headingRow=make('div','cses-heading-row'),identity=make('div','cses-identity'),jumpField=make('label','cses-jump-field',t('Ангилал','Category'));
  identity.append(title,note);jumpField.append(jump);headingRow.append(identity,jumpField);header.append(headingRow,stats);main.append(header);
  for(const [slug,en,mn,tasks] of csesSections){
   const section=make('section','cses-category');
   const bar=make('div','cses-category-bar');
   const heading=make('h2','',t(mn,en));heading.id='cses-'+slug+'-heading';heading.tabIndex=-1;
   section.setAttribute('aria-labelledby',heading.id);
   jump.append(new Option(t(mn,en),slug));
   const badge=make('span','cses-progress');badge.title=t('Таны бодсон бодлого','Your solved problems');
   const select=make('select','cses-sort');select.setAttribute('aria-label',t('Эрэмбэ: ','Sort: ')+heading.textContent);
   select.append(new Option(t('Үндсэн эрэмбэ','Original order'),'official'),new Option(t('Нэрээр','By name'),'name'),new Option(t('Их бодогдсоноор','Most solved'),'solved'));
   select.value=sort.get(slug)||'official';
   const list=make('ul','cses-tasks');
   const meter=make('progress','cses-progress-meter');meter.setAttribute('aria-label',t(mn,en));
   const progressRow=make('span','cses-progress-row');progressRow.append(badge,meter);
   const group={badge,meter,rows:[]};marks.push(group);
   function renderRows(){
    const rows=document.createDocumentFragment();group.rows=[];
    for(const [key,name,solved,attempted] of sortTasks(tasks,select.value)){
     const row=make('li','cses-task');row.dataset.csesId=key;
     const link=make('a','cses-task-link',name);
     const problem=index.get(key);
     if(problem)bindProblemLink(link,problem,openProblem);
     else link.href='https://cses.fi/problemset/task/'+key+'/';
     const counts=make('span','cses-counts',solved+' / '+attempted);
     const mark=make('span','cses-mark');mark.setAttribute('role','img');
     group.rows.push([mark,problem?.id]);
     row.append(link,counts,mark);rows.append(row);
    }
    list.replaceChildren(rows);
   }
   select.onchange=()=>{sort.set(slug,select.value);renderRows();updateStatus();};
   const sortField=make('label','cses-sort-field',t('Эрэмбэ','Sort'));sortField.append(select);bar.append(heading,progressRow,sortField);renderRows();section.append(bar,list);main.append(section);
  }
  root.replaceChildren(main);updateStatus();
 };
}
