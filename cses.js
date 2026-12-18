import {uiIcon} from './ui-icons.js?v=1';
import {csesSections} from './cses-index.js?v=1';
import {createRowMenu} from './studio-row-menu.js?v=1';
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
const validCount = value => Number.isSafeInteger(value) && value >= 0;
const validRatio = ([,,solved,attempted]) => validCount(solved) && validCount(attempted) && attempted > 0 && solved <= attempted;
export function formatAcceptance(row){
 return validRatio(row) ? ((row[2] / row[3]) * 100).toFixed(1) + '%' : '—';
}

export function sortTasks(rows,mode){
 if(mode==='name')return [...rows].sort((a,b)=>nameOrder.compare(a[1],b[1]));
 if(mode==='solved')return [...rows].sort((a,b)=>(validCount(b[2])?b[2]:-1)-(validCount(a[2])?a[2]:-1));
 if(mode==='ac-asc'||mode==='ac-desc')return [...rows].sort((a,b)=>{
  const av=validRatio(a),bv=validRatio(b);
  if(!av||!bv)return Number(bv)-Number(av);
  // Cross-multiply exact integers: neither displayed rounding nor floating-point ties affect rank.
  const left=BigInt(a[2])*BigInt(b[3]),right=BigInt(b[2])*BigInt(a[3]);
  const cmp=left===right?0:left<right?-1:1;
  return mode==='ac-asc'?cmp:-cmp;
 });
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
    if(mark.dataset.status!==status){
     mark.dataset.status=status;
     mark.replaceChildren(status==='solved'?uiIcon('circle-check',16):status==='trying'?uiIcon('circle-pause',16):document.createTextNode('–'));
    }
    const label=status==='solved'?t('Бодсон','Solved'):status==='trying'?t('Бодож байгаа','In progress'):t('Эхлээгүй','Not started');
    mark.title=label;
    mark.setAttribute('aria-label',label);
   }
   group.badge.textContent=solved+' / '+group.rows.length;
   group.badge.setAttribute('aria-label', t('Таны бодсон бодлого: ','Your solved problems: ')+group.badge.textContent);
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
  const total=csesSections.reduce((count, section)=>count+section[3].length,0);
  const note=make('p','muted',t(csesSections.length+' ангилал · '+total+' бодлого',csesSections.length+' categories · '+total+' problems'));
  const source=make('a','','CSES');source.href='https://cses.fi/problemset/';source.append(uiIcon('external-link',13));
  const stats=make('p','muted cses-source-stats');
  stats.append(source,make('span','',t('· 2026.12.15','· 2026-12-15')));
  const makeJump=(mobile=false)=>{
   const field=make('div','cses-jump-shell '+(mobile?'cses-jump-mobile':'cses-jump-desktop'));
   const jump=make('select','cses-jump');
   jump.setAttribute('aria-label',t('Ангилал руу очих','Jump to category'));
   jump.append(new Option(t(mobile?'Ангилал':'Ангилал руу очих',mobile?'Category':'Jump to category'),''));
   for(const [slug,en,mn] of csesSections)jump.append(new Option(t(mn,en),slug));
   jump.onchange=()=>{
    const target=document.getElementById('cses-'+jump.value+'-heading');
    if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
    jump.value='';
   };
   field.append(uiIcon('layers',16),jump,uiIcon('chevron-down',14));
   return field;
  };
  const headingRow=make('div','cses-heading-row'),identity=make('div','cses-identity');
  identity.append(title,note);headingRow.append(identity,makeJump());header.append(headingRow,stats);main.append(header);
  const formatter=new Intl.NumberFormat(lang==='mn'?'mn-MN':'en',{useGrouping:true});
  const countText=n=>validCount(n)?formatter.format(n).replace(/[,\u00a0\u202f]/g,'\u2009'):'—';
  const columns=[t('Бодлого','Problem'),t('Бодсон / оролдсон хүн','People solved / attempted'),'AC %',t('Төлөв','Status')];
  const ratioHelp=t('CSES-д бодсон хүний тоо / оролдсон хүний тоо × 100. Энэ нь таны хувийн ахиц биш.','People who solved the problem on CSES ÷ people who attempted it × 100. Not your personal progress.');
  const modes=[
   ['official',t('Үндсэн эрэмбэ','Original order'),'list'],
   ['name',t('Нэрээр','By name'),'file-text'],
   ['solved',t('Их бодогдсоноор','Most solved'),'users'],
   ['ac-desc',t('AC % буурах','AC % high to low'),'arrow-down'],
   ['ac-asc',t('AC % өсөх','AC % low to high'),'arrow-up'],
  ];
  for(const [slug,en,mn,tasks] of csesSections){
   const section=make('section','cses-category');
   const bar=make('div','cses-category-bar');
   const heading=make('h2','',t(mn,en));heading.id='cses-'+slug+'-heading';heading.tabIndex=-1;
   section.setAttribute('aria-labelledby',heading.id);
   const badge=make('span','cses-progress');badge.title=t('Таны бодсон бодлого','Your solved problems');
   const meter=make('progress','cses-progress-meter');meter.setAttribute('aria-label',t('Ангиллын ахиц: ','Category progress: ')+heading.textContent);
   const progressRow=make('div','cses-progress-row');progressRow.append(meter,badge);
   const group={badge,meter,rows:[]};marks.push(group);
   const categoryHeading=make('div','cses-category-heading');categoryHeading.append(heading,progressRow);
   const controls=make('div','cses-category-controls');
   if(slug===csesSections[0][0])controls.append(makeJump(true));
   bar.append(categoryHeading,controls);
   const table=make('table','cses-tasks');
   table.setAttribute('role','table');
   table.setAttribute('aria-labelledby',heading.id);
   const head=make('thead'),headRow=make('tr','cses-table-head'),list=make('tbody');
   head.setAttribute('role','rowgroup');list.setAttribute('role','rowgroup');headRow.setAttribute('role','row');
   const [problemHead,peopleHead,acHead,statusHead]=columns.map((label,i)=>{
    const cell=make('th',['cses-task-name','cses-counts','cses-rate','cses-state'][i],i===2?'':label);
    cell.scope='col';cell.setAttribute('role','columnheader');return cell;
   });
   const acToggle=make('button','cses-rate-button');
   acToggle.type='button';acToggle.title=ratioHelp;
   acHead.append(acToggle);
   headRow.append(problemHead,peopleHead,acHead,statusHead);head.append(headRow);table.append(head,list);
   const help=make('span','cses-sr-only',ratioHelp);help.id=heading.id+'-ac-help';section.append(help);
   acToggle.setAttribute('aria-describedby',help.id);
   const sortLabel=t('Эрэмбэ: ','Sort: ')+heading.textContent;
   const menuSupported=typeof HTMLElement.prototype.showPopover==='function';
   let select,trigger,popup,options;
   function applyMode(mode){
    sort.set(slug,mode);
    renderRows();
    updateStatus();
   }
   if(menuSupported){
    const sortMenu=createRowMenu({label:sortLabel,actions:modes.map(([mode,label,icon])=>({label,icon,onSelect:()=>applyMode(mode)}))});
    sortMenu.classList.add('cses-sort-menu');
    trigger=sortMenu.querySelector('button');popup=sortMenu.querySelector('[role=menu]');
    options=[...popup.querySelectorAll('[role=menuitem]')];
    for(const option of options)option.setAttribute('role','menuitemradio');
    controls.append(sortMenu);
   }else{
    select=make('select','cses-sort');select.setAttribute('aria-label',sortLabel);
    select.append(...modes.map(([mode,label])=>new Option(label,mode)));
    select.onchange=()=>applyMode(select.value);controls.append(select);
   }
   const currentMode=()=>sort.get(slug)||'official';
   acToggle.onclick=()=>applyMode(currentMode()==='ac-desc'?'ac-asc':'ac-desc');
   function renderRows(){
    const mode=currentMode();
    const [,,icon]=modes.find(([value])=>value===mode);
    const text=modes.find(([value])=>value===mode)[1];
    if(trigger){
     trigger.replaceChildren(uiIcon(icon,16),make('span','',text),uiIcon('chevron-down',14));
     trigger.setAttribute('aria-label',sortLabel+' · '+text);
     trigger.title=sortLabel+' · '+text;
     for(const [i,option] of options.entries()){
      option.setAttribute('aria-checked',String(modes[i][0]===mode));
     }
    }else select.value=mode;
    const dir=mode==='ac-asc'?'ascending':mode==='ac-desc'?'descending':'none';
    acHead.setAttribute('aria-sort',dir);
    acToggle.replaceChildren(document.createTextNode('AC %'),uiIcon(dir==='none'?'arrow-up-down':dir==='ascending'?'arrow-up':'arrow-down',14));
    acToggle.setAttribute('aria-label',t('AC %: '+(mode==='ac-desc'?'өсөхөөр':'буурахаар')+' эрэмбэлэх','AC %: sort '+(mode==='ac-desc'?'ascending':'descending')));
    const rows=document.createDocumentFragment();group.rows=[];
    for(const task of sortTasks(tasks,mode)){
     const [key,name,solved,attempted]=task;
     const row=make('tr','cses-task');row.dataset.csesId=key;row.setAttribute('role','row');
     const link=make('a','cses-task-link',name);
     const problem=index.get(key);
     if(problem)bindProblemLink(link,problem,openProblem);
     else link.href='https://cses.fi/problemset/task/'+key+'/';
     const nameCell=make('td','cses-task-name');nameCell.append(link);
     const counts=make('td','cses-counts',countText(solved)+' / '+countText(attempted));
     const rate=make('td','cses-rate',formatAcceptance(task));
     const state=make('td','cses-state');
     const mark=make('span','cses-mark');mark.setAttribute('role','img');state.append(mark);
     for(const cell of [nameCell,counts,rate,state])cell.setAttribute('role','cell');
     group.rows.push([mark,problem?.id]);
     row.append(nameCell,counts,rate,state);rows.append(row);
    }
    list.replaceChildren(rows);
   }
   renderRows();section.append(bar,table);main.append(section);
  }
  root.replaceChildren(main);updateStatus();
 };
}
