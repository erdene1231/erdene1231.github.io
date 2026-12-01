// Offline only. Generate a reversible artboard review from a published guest
// reader export. No RPC, storage or mutation of the input snapshot.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {planGraphHeight,artboardDimensions,canvasGeometrySpan} from '../graph-height.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';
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
const ids=new Set(),counts={},plans=[];
function replace(target,path,expected,next){
  const parent=path.slice(0,-1).reduce((o,k)=>o[k],target),key=path.at(-1);
  if(!isDeepStrictEqual(parent[key],expected))throw Error('Source block mismatch at '+path.join('/'));
  parent[key]=structuredClone(next);
}
for(const {body,revision} of snapshot){
  if(!body?.id||ids.has(body.id)||!Number.isSafeInteger(revision)||revision<1)
    throw Error('Missing or duplicate published lesson revision.');
  ids.add(body.id);
  const positions=[];
  for(const [language,version] of [['mn',body],['en',body.translations?.en]]){
    for(const [section,s] of (version?.sections??[]).entries()){
      for(const [index,before] of (s.blocks??[]).entries()){
        if(before.type!=='diagram')continue;
        const sourceBefore=hash(before),path=[...(language==='en'?['translations','en']:[]),'sections',section,'blocks',index];
        const plan=planGraphHeight(before),projection=compactNativeLessonGrid(before);
        if(hash(before)!==sourceBefore)throw Error('Artboard planner mutated its source.');
        const group=before.lessonGrid?'native-lesson-grid':before.kind;
        const span=before.artboard?canvasGeometrySpan(before.artboard):null;
        const status=protectedIds.has(body.id)?'protected-'+plan.kind:projection?'compact-projection':plan.kind;
        const range=span===null?'responsive':span<50?'below-50':span>1000?'above-1000':'in-range';
        const bucket=counts[[group,status,range].join('/')]??={mn:0,en:0};bucket[language]++;
        if(protectedIds.has(body.id)||before.lessonGrid||!['exact','padded'].includes(plan.kind))continue;
        const after=plan.document;
        validateExtendedBlock(before);validateExtendedBlock(after);
        const old=artboardDimensions(before.artboard),next=artboardDimensions(after.artboard);
        if(old.width!==next.width||Math.abs(next.height-next.width*plan.heightUnits/100)>1e-8||
          (plan.kind==='exact'&&Math.abs(old.height-next.height)>1e-8)||next.height+1e-8<old.height)
          throw Error('Design-pixel or aspect mismatch at '+body.id+'/'+path.join('/'));
        positions.push({path,kind:plan.kind,heightUnits:plan.heightUnits,beforeSha256:sourceBefore,
          afterSha256:hash(after),before,after});
      }
    }
  }
  if(!positions.length)continue;
  const copy=structuredClone(body);
  validateTutorial(body);
  for(const {path,before,after} of positions)replace(copy,path,before,after);
  validateTutorial(copy);
  const afterSha256=hash(copy);
  for(const {path,before,after} of positions)replace(copy,path,after,before);
  if(!isDeepStrictEqual(copy,body))throw Error('Artboard rollback mismatch at '+body.id);
  plans.push({id:body.id,revision,beforeSha256:hash(body),afterSha256,positions});
}
process.stdout.write(JSON.stringify({format:1,mode:'offline-review',publicLessons:ids.size,counts,plans})+'\n');
