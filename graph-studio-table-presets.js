import {TABLE_DESIGN_GROUPS,TABLE_DESIGNS,applyTableDesign,recognisableTableDesign,TABLE_THEME_PAIRS} from './graph-table-presets.js?v=2';

// Only the table's style layer changes; rows, merges, highlights and track widths are untouched.
export function renderTablePresets({container,shape,apply,refresh}){
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const en=document.documentElement.lang==='en',current=recognisableTableDesign(shape);
 const section=el('details','gs-table-designs');section.dataset.tableDesignGallery='';
 const title=el('summary','',en?'Table designs':'Хүснэгтийн загвар');
 const selected=TABLE_DESIGNS.find(p=>p.id===current);
 const detail=el('small','gs-muted',selected?(en?selected.en:selected.mn):current==='custom'?(en?'Custom colors':'Өөрийн өнгө'):(en?'Plain':'Энгийн'));
 title.append(detail);
 section.append(title);
 const hint=el('small','gs-table-design-pair-tip',en?'Light ↔ Dark · follows the site theme':'Цайвар ↔ Бараан · сайтын горимыг дагана');section.append(hint);
 const tile=(id,label,pair)=>{
  const button=el('button','gs-table-design-tile');button.type='button';
  button.dataset.siteNoTranslate='';button.dataset.tableDesign=id??'plain';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(current===id));
  const previews=el('span','gs-table-design-pair');previews.setAttribute('aria-hidden','true');
  for(const mode of ['light','dark']){
   const preview=el('span','gs-table-design-preview');preview.dataset.paletteMode=mode;
   for(let i=0;i<9;i++){const cell=el('span');if(pair)cell.style.backgroundColor=pair[mode][Math.floor(i/3)];preview.append(cell);}
   previews.append(preview);
  }
  button.append(previews);
  button.onclick=()=>{
   if(current===id)return;
   const panel=container.closest('.gs-data-editor');
   const next=applyTableDesign(shape,id);
   if(!next||apply(next)===false)return;
   refresh?.();
   const nextButton=panel?.querySelector('[data-table-design="'+button.dataset.tableDesign+'"]');
   if(nextButton){nextButton.closest('details').open=true;nextButton.focus({preventScroll:true});}
  };
  return button;
 };
 const plain=el('div','gs-table-design-grid');plain.append(tile(null,en?'Plain · no cell fill':'Энгийн · дүүргэлтгүй'));section.append(plain);
 for(const [group,mn,label] of TABLE_DESIGN_GROUPS){
  const groupNode=el('div','gs-table-design-grid');groupNode.setAttribute('role','group');groupNode.setAttribute('aria-label',en?label:mn);
  for(const p of TABLE_DESIGNS.filter(p=>p.group===group))groupNode.append(tile(p.id,en?p.en:p.mn,TABLE_THEME_PAIRS[p.id]));
  section.append(el('div','gs-table-design-caption',en?label:mn),groupNode);
 }
 container.append(section);
}
