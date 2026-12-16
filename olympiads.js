import {uiIcon} from './ui-icons.js?v=1';
import {bindProblemLink} from './problem-links.js?v=5';

const families = ['IOI', 'APIO', 'EGOI', 'JOI', 'JOIG', 'ICPC', 'BOI', 'CEOI', 'COCI', 'USACO'];
const rootHash = '#olympiads';
const collator = new Intl.Collator('en', {numeric: true});
const slug = name => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const twoDigitYear = value => String(Number(value) + (Number(value) >= 80 ? 1900 : 2000));
const branch = (id, name = id, en = name) => ({id, name, en});
const unknownYear = branch('undated', 'Он тодорхойгүй', 'Year not listed');

export function olympiadPath(problem) {
  const source = String(problem.source ?? '').trim().toUpperCase();
  if (!families.includes(source)) return null;
  const ref = String(problem.ref ?? '').trim();
  const top = branch(source.toLowerCase(), source);
  if (source === 'ICPC') {
    const match = /^ICPC\s+Asia East\s+(\d{4})\s+(.+?)\s+([A-Z]\d*)$/i.exec(ref);
    if (!match || !slug(match[2])) return [top, branch('other', 'Бусад', 'Other')];
    return [top, branch('east-asia', 'Зүүн Ази', 'East Asia'), branch(match[1]), branch(slug(match[2]), match[2])];
  }
  if (source === 'USACO') {
    const match = /^(19\d{2}|20\d{2})(?:\s+(.+))?$/.exec(String(problem.sourceCategory ?? '').trim())
      || /^USACO\s+(19\d{2}|20\d{2})(?:\s+(.+?))?\s+[—–]/i.exec(String(problem.title ?? ''));
    if (match) {
      const year = branch(match[1]);
      const category = match[2] && slug(match[2]);
      return category ? [top, year, branch(category, match[2])] : [top, year];
    }
  }
  if (source === 'JOIG') {
    const match = /\b(20\d{2})\s*[/–-]\s*(20\d{2})\b/.exec(ref);
    if (match) {
      const season = branch(match[1]+'-'+match[2], match[1]+'/'+match[2]);
      const round = /spring training/i.test(ref) ? branch('spring-training', 'Хаврын бэлтгэл', 'Spring Training')
        : /spring practice/i.test(ref) ? branch('spring-practice', 'Хаврын дадлага', 'Spring Practice')
        : /semifinal/i.test(ref) ? branch('semifinal', 'Хагас шигшээ', 'Semifinal')
        : branch('final', 'Шигшээ', 'Final');
      return [top, season, round];
    }
  }
  const year = /(?:^|\b)(19\d{2}|20\d{2})(?=\b|[a-z_])/i.exec(ref)?.[1]
    || new RegExp('^'+source+'[ -]?(19\\d{2}|20\\d{2})(?=\\b|[a-z_])','i').exec(ref)?.[1];
  const short = new RegExp('^'+source+'[ -]?(\\d{2})(?=\\b|_)','i').exec(ref)?.[1];
  return [top, year || short ? branch(year || twoDigitYear(short)) : unknownYear];
}

export function olympiadTree(problems) {
  const node = label => ({...label, count: 0, children: new Map(), problems: []});
  const root = node(branch('olympiads','Олимпиадууд','Olympiads'));
  const seen = new Set();
  for (const problem of problems) {
    if (!problem.id || problem.archived || seen.has(problem.id)) continue;
    const path = olympiadPath(problem);
    if (!path) continue;
    seen.add(problem.id);
    let current = root;
    current.count++;
    for (const step of path) {
      if (!current.children.has(step.id)) current.children.set(step.id, node(step));
      current = current.children.get(step.id);
      current.count++;
    }
    current.problems.push(problem);
  }
  return root;
}

export function olympiadTrail(root, hash) {
  const parts = hash.replace(/^#olympiads\/?/, '').split('/').filter(Boolean);
  const trail = [root];
  for (const id of parts) {
    const next = trail.at(-1).children.get(id);
    if (!next) return {trail, missing: true};
    trail.push(next);
  }
  return {trail, missing: false};
}

const sortedBranches = current => [...current.children.values()].sort((a,b)=>{
  if(current.id==='olympiads') return families.indexOf(a.id.toUpperCase())-families.indexOf(b.id.toUpperCase());
  if(/^\d/.test(a.id)&&/^\d/.test(b.id)) return collator.compare(b.id,a.id);
  if(/^\d/.test(a.id)!==/^\d/.test(b.id)) return /^\d/.test(a.id)?-1:1;
  return collator.compare(a.en,b.en);
});
const problemOrder = (a,b) => collator.compare(a.ref ?? '',b.ref ?? '') || a.number-b.number;
const make = (tag, name, value) => Object.assign(document.createElement(tag), {className:name||'', textContent:value??''});
const countLabel = (n,t) => t(n+' бодлого',n+' '+(n===1?'problem':'problems'));
const href = trail => rootHash+trail.slice(1).map(n=>'/'+n.id).join('');

export function renderOlympiads({root, tree, hash, loading, siteText:t, openProblem, getStatus, ratingLabel}) {
  if (!/^#olympiads(?:\/|$)/.test(hash)) return;
  const {trail, missing} = olympiadTrail(tree,hash);
  const current = trail.at(-1);
  const label = item => t(item.name,item.en);
  const header = make('header','olympiad-header');
  const crumbs = make('nav','olympiad-crumbs');
  crumbs.setAttribute('aria-label',t('Олимпиадын зам','Olympiad navigation'));
  for (const [i,item] of trail.entries()) {
    const leaf = i===trail.length-1 && !missing;
    const el = make(leaf?'span':'a','',label(item));
    if(leaf) el.setAttribute('aria-current','page');
    else {
      el.href=href(trail.slice(0,i+1));
      if(i===trail.length-2&&!missing){el.classList.add('olympiad-parent');el.prepend(uiIcon('arrow-left'));}
    }
    crumbs.append(el);
  }
  const title = make('h1','',label(current));
  title.id='olympiads-title';
  document.title=label(current)+' | '+label(tree)+' · Erdene Club';
  const titleRow=make('div','olympiad-title-row');
  titleRow.append(title);
  if (!missing && !loading) titleRow.append(make('span','muted olympiad-title-count',countLabel(current.count,t)));
  header.append(crumbs,titleRow);
  if (current===tree) header.append(make('p','muted',t('Тэмцээн, он, бүсээр бодлогуудыг үзэх.','Browse problems by contest, year, and region.')));
  root.replaceChildren(header);
  if (missing || !tree.count) {
    const message = make('p','muted',loading?t('Бодлогуудыг ачаалж байна…','Loading problems…')
      : missing?t('Энэ ангилалд одоогоор бодлого байхгүй.','There are no problems in this category.')
        :t('Олимпиадын бодлого олдсонгүй.','No olympiad problems found.'));
    message.setAttribute('role','status');
    root.append(message);
    return;
  }
  if (current.children.size) {
    const grid = make('ul','olympiad-grid');
    for (const child of sortedBranches(current)) {
      const li=make('li');
      const a=make('a','olympiad-card');
      a.href=href([...trail,child]);
      a.append(make('strong','',label(child)),make('span','muted',countLabel(child.count,t)));
      li.append(a);grid.append(li);
    }
    root.append(grid);
  }
  if (current.problems.length) {
    const list=make('ul','olympiad-tasks');
    for(const p of [...current.problems].sort(problemOrder)){
      const li=make('li');
      const letter=current.id!=='other'&&trail[1]?.id==='icpc'?/\s([A-Z]\d*)$/i.exec(p.ref)?.[1]:null;
      const link=bindProblemLink(make('a','',p.title),p,openProblem);
      link.dataset.siteNoTranslate='';
      const status=getStatus(p.id);
      li.append(make('span','muted',letter||'#'+p.number),link,make('span','muted',ratingLabel(p)));
      if(status==='solved'||status==='trying') {
        const mark=make('span','olympiad-status '+status,status==='solved'?'✓':'◐');
        mark.title=status==='solved'?t('Бодсон','Solved'):t('Оролдож байгаа','In progress');
        mark.setAttribute('aria-label',mark.title);
        li.append(mark);
      }
      list.append(li);
    }
    root.append(list);
  }
}
