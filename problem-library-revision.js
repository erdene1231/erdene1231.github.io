import {validateProblem} from './problem-store.js?v=167';
import {assertNewProblemRatingReady,assertProblemContentReady} from './problem-content-policy.js?v=167';
import {assertProblemStatementReady} from './problem-statement-policy.js?v=167';
import {prepareProblemSave} from './problem-backend.js?v=86';
import {siteText} from './site-i18n.js?v=165';

const approvedManifest='f476fde5fc04d5900cc74cd77579cf7516b978ab16d4667cdc321be84b5e2863';
const fields=['editorial','statement','statementProvenance'];
const controls=new Set([...fields,'revision','archived','hasEditorial','hasStatement']);
const ownKeys=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===keys.join(',');
const sha256=/^[a-f0-9]{64}$/;
function canonical(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
}
const equal=(a,b)=>canonical(a)===canonical(b);
const metadata=row=>Object.fromEntries(Object.entries(row).filter(([key])=>!controls.has(key)));
const languages=doc=>[doc,doc.translations.en];
const codeBlocks=doc=>doc.sections.flatMap(section=>section.blocks.filter(block=>block.type==='code'));
const samples=doc=>languages(doc).map(version=>codeBlocks({sections:[version.sections[4]]}));
const solutions=doc=>languages(doc).map(codeBlocks);
async function digest(bytes){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');
}
const documentDigest=value=>digest(new TextEncoder().encode(canonical(value)));
function check(value,message){if(!value)throw Error(message);}
function parse(raw){
 check(ownKeys(raw,['baselineSHA256','byId','byRef'])&&sha256.test(raw.baselineSHA256),'Unsupported revision manifest.');
 check(raw.byId&&raw.byRef&&!Array.isArray(raw.byId)&&!Array.isArray(raw.byRef),'Missing identity maps.');
 check(Object.keys(raw.byId).length===100&&Object.keys(raw.byRef).length===100,'Expected exactly 100 approved Original revisions.');
 return Array.from({length:100},(_,index)=>{
  const number=2242+index,id='task-'+number,ref='ec-starter-'+String(index+1).padStart(3,'0');
  const references=raw.byId[id],entry=references?.[ref];
  check(raw.byRef[ref]===id&&ownKeys(references,[ref]),'Unexpected Original problem identity.');
  check(ownKeys(entry,['expected','replace'])&&ownKeys(entry.expected,fields)&&ownKeys(entry.replace,fields)&&fields.every(key=>sha256.test(entry.expected[key])&&entry.replace[key]),ref+': expected exactly three reviewed document fields.');
  return {id,number,ref,...entry};
 });
}
function assertIdentity(row,entry){
 check(row?.id===entry.id&&row.ref===entry.ref&&row.source==='Original'&&!row.archived&&row.number===entry.number&&Number.isInteger(row.revision)&&row.revision>0,entry.ref+': identity, archive status or revision mismatch.');
}
function assertCopyPreserved(previous,next){
 for(const key of ['statement','editorial']){
  check(previous[key].id===next[key].id&&equal(languages(previous[key]).map(x=>x.title),languages(next[key]).map(x=>x.title)),'A document ID or title has changed.');
 }
 check(equal(samples(previous.statement),samples(next.statement)),'Literal samples changed.');
 check(equal(solutions(previous.editorial),solutions(next.editorial)),'Editorial solution bytes changed.');
}
function prepare(row,entry,capabilities){
 const before=metadata(row);
 const merged={...before,...entry.replace};
 const payload=prepareProblemSave(validateProblem(merged),row,capabilities);
 assertNewProblemRatingReady(payload);assertProblemContentReady(payload);assertProblemStatementReady(payload);
 for(const doc of languages(payload.editorial))check(doc.title?.trim()&&doc.sections?.some(section=>section.blocks.some(block=>block.text?.trim()||block.content?.length||block.tex||block.items?.length||block.rows?.length)),'Editorial needs Mongolian and English content.');
 for(const [key,value] of Object.entries(metadata(payload)))check(equal(value,before[key]),'Validation would change metadata field '+key+'.');
 return payload;
}
async function verifySource(entry){
 const provenance=entry.replace.statementProvenance;
 const path='/original/v3/'+entry.ref+'.json';
 check(provenance.sourceUrl==='https://erdeneclub.com'+path,'Unexpected public provenance URL.');
 const response=await fetch(path,{cache:'no-cache',redirect:'error',mode:'same-origin',credentials:'omit'});
 check(response.ok,'Public provenance source unavailable.');
 const bytes=await response.arrayBuffer();
 check(await digest(bytes)===provenance.sourceSha256&&equal(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),entry.replace.statement),'Public provenance hash or statement differs.');
}
export function createProblemRevisionBatch(api){
 let plan=[],cursor=0,blocked=false,ran=false;
 const active=()=>check(api.current(),'The administrator session changed.');
 async function open(row,entry){
  active();assertIdentity(row,entry);
  const [s,e]=await Promise.all([api.readStatement(entry.id),api.readEditorial(entry.id)]);
  active();
  check(s?.problemRevision===row.revision&&e?.problemRevision===row.revision&&s.body&&s.provenance&&e.body,entry.ref+': could not read both documents at one revision.');
  return {statement:s.body,statementProvenance:s.provenance,editorial:e.body};
 }
 return{
  async preview(bytes,progress=()=>{}){
   check(!ran,'A started batch must be re-opened before another preview.');
   plan=[];cursor=0;blocked=false;
   active();
   check(bytes instanceof ArrayBuffer&&bytes.byteLength===1197034&&await digest(bytes)===approvedManifest,'This file does not match the approved r4 manifest (SHA-256).');
   const entries=parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
   active();
   const rows=await api.catalog();
   const next=[];
   for(let i=0;i<entries.length;i+=6){
    const group=await Promise.all(entries.slice(i,i+6).map(async entry=>{
     try{
      const row=rows.find(p=>p.id===entry.id),before=await open(row,entry);
      await verifySource(entry);active();
      if(equal(before,entry.replace))return {...entry,status:'already applied'};
      const actual=await Promise.all(fields.map(key=>documentDigest(before[key])));
      check(fields.every((key,index)=>actual[index]===entry.expected[key]),'Reviewed baseline changed.');
      assertCopyPreserved(before,entry.replace);
      prepare(row,entry,api.capabilities);
      return {...entry,status:'ready',row,before};
     }catch(error){throw Error(entry.ref+': '+error.message);}
    }));
    next.push(...group);progress(next.length,entries.length);
   }
   active();plan=next.filter(p=>p.status==='ready');
   return next.map(({id,ref,status})=>({id,ref,status}));
  },
  get remaining(){return plan.length-cursor;},
  get checkpointSize(){return Math.min(ran?10:1,plan.length-cursor);},
  async applyNext(progress=()=>{}){
   check(!blocked&&cursor<plan.length,'No reviewed checkpoint is ready.');
   active();const limit=this.checkpointSize;ran=true;blocked=true;
   const rows=await api.catalog();
   active();await api.requireNative();active();
   for(let i=0;i<limit;i++){
    const entry=plan[cursor];
    let writeStarted=false;
    try{
     const fresh=rows.find(r=>r.id===entry.id),before=await open(fresh,entry);
     check(equal(fresh,entry.row)&&equal(before,entry.before),'Catalog or documents drifted since the dry run.');
     const payload=prepare(fresh,entry,api.capabilities);
     active();
     writeStarted=true;
     const saved=await api.save(payload,fresh.number,fresh.revision);
     active();assertIdentity(saved,entry);
     check(saved.revision===fresh.revision+1&&equal(metadata(saved),metadata(fresh)),'Save receipt differs in metadata or revision.');
     const after=await open(saved,entry);
     check(equal(after,entry.replace),'Read-back did not match the three approved documents.');
     cursor++;progress(entry.ref,cursor,plan.length);
    }catch(error){
     let result='No save was sent.';
     if(writeStarted){
      result='Save outcome unknown.';
      if(api.current()){
       try{
        const current=(await api.catalog()).find(p=>p.id===entry.id);
        const documents=await open(current,entry);
        if(equal(metadata(current),metadata(entry.row))&&current.revision===entry.row.revision+1&&equal(documents,entry.replace))result='Read-back confirms the update was applied.';
        else if(equal(current,entry.row)&&equal(documents,entry.before))result='Read-back still shows the reviewed baseline.';
        else result='Read-back differs from the baseline and the approved update.';
       }catch{ /* Keep the unknown result when read-back fails. */ }
      }
     }
     throw Error(entry.ref+': '+error.message+' '+result+' Stopped. No automatic retry. Reopen and check the catalog before continuing.');
    }
   }
   blocked=false;
  }
 };
}

export function revisionDialog(api,form){
 const node=(tag,text)=>{const result=document.createElement(tag);if(text)result.textContent=text;return result;};
 const file=node('input'),label=node('label',siteText('Шинэчлэлийн JSON','Revision JSON')),status=node('p'),preview=node('ol'),run=node('button');
 file.type='file';file.accept='.json,application/json';label.append(file);
 status.setAttribute('role','status');run.type='submit';run.disabled=true;
 const batch=createProblemRevisionBatch(api);
 status.role='status';preview.id='ps-library-import-preview';preview.tabIndex=0;
 const paint=()=>{run.textContent=siteText('Дараагийн '+batch.checkpointSize+' шинэчлэлийг баталгаажуулах','Confirm next '+batch.checkpointSize+' revision(s)');};
 paint();
 form.append(node('p',siteText('Эхлээд шалгаж, дараа нь нэг бодлого туршин хадгална. Үлдсэнийг арав хүртэлх багцаар тусад нь баталгаажуулна.','Dry-run first, then confirm one canary. Confirm subsequent checkpoints of up to ten individually.')),label,status,preview,run);
 let generation=0;
 file.onchange=async()=>{
  const turn=++generation,chosen=file.files[0];run.disabled=true;preview.replaceChildren();
  if(!chosen)return;
  file.disabled=true;
  try{
   check(chosen.size<=2097152,'JSON exceeds 2 MiB.');
   const entries=await batch.preview(await chosen.arrayBuffer(),(n,total)=>{if(turn===generation)status.textContent=n+' / '+total;});
   if(turn!==generation||!api.current())return;
   preview.replaceChildren(...entries.map(p=>node('li',p.ref+' · '+p.id+' · '+p.status)));
   status.textContent=siteText('Шинэчлэхэд бэлэн: ','Ready to update: ')+batch.remaining;
   paint();run.disabled=batch.remaining===0;
  }catch(error){if(turn===generation&&api.current())status.textContent=error.message;}
  finally{if(turn===generation&&api.current())file.disabled=false;}
 };
 form.onsubmit=async event=>{
  event.preventDefault();if(run.disabled||!api.current())return;
  file.disabled=run.disabled=true;form.dataset.revisionSaving='';
  try{
   await batch.applyNext((ref,n,total)=>{if(api.current())status.textContent=ref+' · '+n+' / '+total+' verified';});
   if(!api.current())return;
   paint();run.disabled=batch.remaining===0;
  }catch(error){if(api.current())status.textContent=error.message;}
  finally{delete form.dataset.revisionSaving;}
 };
}
