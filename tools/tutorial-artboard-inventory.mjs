// Offline only. Generate a reversible artboard review from a published guest
// reader export. No RPC, storage or mutation of the input snapshot.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {artboardDimensions} from '../graph-height.js';
import {inspectArtboardCompatibility,deferArtboard,LEGACY_ARTBOARD_GATE} from './tutorial-artboard-compatibility.mjs';
import {validateTutorial} from '../tutorial-model.js';
import {protectedIds} from './tutorial-visual-batch.mjs';

function sorted(value){
  if(Array.isArray(value))return value.map(sorted);
  if(value&&typeof value==='object')
    return Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])]));
  return value;
}
const hash=value=>createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex');
const snapshot=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(!Array.isArray(snapshot))throw Error('Pass the guest get_tutorials response.');
const ids=new Set(),counts={},plans=[],compatibilityCounts={},compatibilityReview=[];
function replace(target,path,expected,next){
  const parent=path.slice(0,-1).reduce((o,k)=>o[k],target),key=path.at(-1);
  if(!isDeepStrictEqual(parent[key],expected))throw Error('Source block mismatch at '+path.join('/'));
  parent[key]=structuredClone(next);
}
for(const {body,revision} of snapshot){
  if(!body?.id||ids.has(body.id)||!Number.isSafeInteger(revision)||revision<1)
    throw Error('Missing or duplicate published lesson revision.');
  ids.add(body.id);
  const positions=[],reviewed=[],protectedSource=protectedIds.has(body.id);
  let sourceValid=true;
  try{validateTutorial(body);}catch{sourceValid=false;}
  const beforeLessonHash=hash(body);
  for(const [language,version] of [['mn',body],['en',body.translations?.en]]){
    if(!Array.isArray(version?.sections))continue;
    for(const [section,s] of version.sections.entries()){
      if(!Array.isArray(s?.blocks))continue;
      for(const [index,before] of s.blocks.entries()){
        if(before?.type!=='diagram')continue;
        const sourceBefore=hash(before),path=[...(language==='en'?['translations','en']:[]),'sections',section,'blocks',index];
        const {plan,projection,span,compatibility:staticResult}=inspectArtboardCompatibility(before,{protectedSource});
        if(hash(before)!==sourceBefore)throw Error('Artboard planner mutated its source.');
        const group=before.lessonGrid?'native-lesson-grid':before.kind;
        const status=protectedSource?'protected-'+plan.kind:projection?'compact-projection':plan.kind;
        const range=span===null?(Object.hasOwn(before,'artboard')?'invalid':'responsive'):
          !Number.isFinite(span)?'invalid':span<50?'below-50':span>1000?'above-1000':'in-range';
        const bucket=counts[[group,status,range].join('/')]??={mn:0,en:0};bucket[language]++;
        const compatibility=!sourceValid&&staticResult.status==='legacy-safe-candidate'?
          deferArtboard('invalid-source-lesson','The complete published source lesson fails validation; no candidate can be approved.'):staticResult;
        const review={language,path,planKind:plan.kind,heightUnits:plan.heightUnits,beforeSha256:sourceBefore,compatibility};
        reviewed.push(review);
        if(protectedSource||!sourceValid||before.lessonGrid||!['exact','padded'].includes(plan.kind))continue;
        const after=plan.document;
        const old=artboardDimensions(before.artboard),next=artboardDimensions(after.artboard);
        if(old.width!==next.width||Math.abs(next.height-next.width*plan.heightUnits/100)>1e-8||
          (plan.kind==='exact'&&Math.abs(old.height-next.height)>1e-8)||next.height+1e-8<old.height)
          throw Error('Design-pixel or aspect mismatch at '+body.id+'/'+path.join('/'));
        const afterSha256=hash(after);review.afterSha256=afterSha256;
        positions.push({path,kind:plan.kind,heightUnits:plan.heightUnits,beforeSha256:sourceBefore,
          afterSha256,before,after,compatibility});
      }
    }
  }
  if(positions.length){
    const copy=structuredClone(body);
    for(const {path,before,after} of positions)replace(copy,path,before,after);
    let candidateValid=true;try{validateTutorial(copy);}catch{candidateValid=false;}
    const afterSha256=hash(copy);
    for(const {path,before,after} of positions)replace(copy,path,after,before);
    if(!isDeepStrictEqual(copy,body))throw Error('Artboard rollback mismatch at '+body.id);
    if(candidateValid)plans.push({id:body.id,revision,beforeSha256:beforeLessonHash,afterSha256,positions});
    else{
      for(const review of reviewed)if(review.afterSha256)review.compatibility=deferArtboard(
        'invalid-candidate-lesson','The complete candidate lesson fails validation; preserve the original.');
    }
  }
  if(reviewed.length){
    compatibilityReview.push({id:body.id,revision,beforeSha256:beforeLessonHash,protected:protectedSource,positions:reviewed});
    for(const {language,compatibility:{status,reasonCode}} of reviewed){
      const bucket=compatibilityCounts[status+'/'+reasonCode]??={mn:0,en:0};bucket[language]++;
    }
  }
}
process.stdout.write(JSON.stringify({format:1,mode:'offline-review',publicLessons:ids.size,counts,plans,
  compatibilityPolicy:LEGACY_ARTBOARD_GATE,compatibilityCounts,compatibilityReview})+'\n');
