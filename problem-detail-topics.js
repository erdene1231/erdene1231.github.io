import {uiIcon} from './ui-icons.js?v=1';

const element=(tag,cls,text)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
};

// null follows catalog spoiler preferences and solved status. Explicit toggles
// affect only this visit to the current problem and never edit those preferences.
export function detailTagVisibility(override,showTags,status){
 return override??Boolean(showTags||status==='solved');
}

export function renderDetailTopics({problem,tagsVisible,siteText:t,learning,bookmarked,filterTag}){
 const section=document.getElementById('problem-topic-section');
 const toggle=document.getElementById('reveal-detail-tags');
 const tags=document.getElementById('detail-tags');
 const links=document.getElementById('detail-learning-links');
 const actions=document.getElementById('problem-bookmark-action');
 const tagList=problem.tags||[];
 const focusBookmark=actions.contains(document.activeElement);
 const open=tagsVisible&&tagList.length>0;
 section.setAttribute('aria-label',t('Сэдэв ба холбоотой хичээл','Tags and related lessons'));
 toggle.setAttribute('aria-expanded',String(open));
 toggle.disabled=!tagList.length;
 const toggleName=open?t('Шошго нуух','Hide tags'):t('Шошго харуулах','Show tags');
 const noTags=t('Шошго байхгүй','No tags');
 toggle.title=tagList.length?toggleName:noTags;
 toggle.setAttribute('aria-label',toggle.title);
 toggle.replaceChildren(uiIcon('tags',16),element('span','problem-topic-label',t('Шошго','Tags')),
  element('span','problem-topic-hint',tagList.length?(open?t('Нуух','Hide'):t('Харуулах','Show')):noTags),uiIcon('chevron-down',15));

 if(!open&&tags.contains(document.activeElement))toggle.focus({preventScroll:true});
 const focusedTag=open&&tags.contains(document.activeElement)?document.activeElement.dataset.problemTag:null;
 tags.hidden=!open;
 tags.replaceChildren();
 if(open)for(const tag of tagList){
  const chip=element('button','tag-chip',tag);chip.type='button';chip.dataset.problemTag=tag;
  chip.title=t('Энэ шошгоор шүүх: ','Filter by tag: ')+tag;
  chip.addEventListener('click',()=>filterTag(tag));
  tags.append(chip);
  if(tag===focusedTag)chip.focus({preventScroll:true});
 }

 const focusedHref=links.contains(document.activeElement)?document.activeElement.getAttribute('href'):null;
 links.replaceChildren();
 for(const lesson of learning?.linksForProblem(problem)||[]){
  const a=element('a',null,(lesson.primary?t('Үндсэн · ','Core · '):'')+lesson.title);
  a.href='#tutorial/'+lesson.id;links.append(a);
 }
 learning?.renderProblemLinks(problem,links,actions);
 for(const a of links.querySelectorAll('a')){
  const href=a.getAttribute('href')||'',day=/^#plan\/(\d+)$/.exec(href);
  if(day)a.textContent=t('Өдөр ','Day ')+day[1];
  const name=element('span','problem-related-title',a.textContent);
  a.replaceChildren(uiIcon('book-open',15),name);
  if(href===focusedHref)a.focus({preventScroll:true});
 }
 const bookmark=actions.querySelector('button');
 if(bookmark){
  const label=bookmark.textContent.trim();
  bookmark.replaceChildren(uiIcon('bookmark',17));
  bookmark.title=label;
  bookmark.setAttribute('aria-label',label);
  bookmark.setAttribute('aria-pressed',String(Boolean(bookmarked)));
  if(focusBookmark)bookmark.focus({preventScroll:true});
 }
}
