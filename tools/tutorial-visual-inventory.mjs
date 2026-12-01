// Offline review of an exported guest get_tutorials response. Writes the
// position-by-position inventory and reversible candidates to stdout.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {PGlite} from '@electric-sql/pglite';
import {protectedIds,pgBodyHash} from './tutorial-visual-batch.mjs';
import {canonicalGraphDiagram,restoreTutorialGraph,splitGraphForLibrary} from '../graph-format.js';
import {asSemanticTable,asTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';

function sorted(value){
  if(Array.isArray(value))return value.map(sorted);
  if(value&&typeof value==='object')
    return Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])]));
  return value;
}
const hash=value=>createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex');
function classify(block){
  if(block.type==='image')return {status:'preserve-image'};
  if(block.type==='table'){
    const after=asSemanticTable(block);
    if(!after||!isDeepStrictEqual(compactNativeLessonGrid(after),block))return {status:'preserve-semantic-table'};
    const {document,tutorialFields}=splitGraphForLibrary(after);
    if(!isDeepStrictEqual(compactNativeLessonGrid(restoreTutorialGraph(document,tutorialFields)),block))
      return {status:'preserve-semantic-table'};
    return {status:'semantic-table-candidate',after};
  }
  if(block.kind==='array'||block.kind==='dp'){
    if(!asTable(block))return {status:'preserve-legacy-diagram'};
    // Existing public array/DP occurrences are scoped to the protected five.
    // Their read-only Studio projection is already present.
    return {status:'legacy-grid-reader-copy'};
  }
  if(block.kind==='graph'||block.kind==='tree'){
    try{
      const {document,tutorialFields}=splitGraphForLibrary(block);
      if(!isDeepStrictEqual(restoreTutorialGraph(document,tutorialFields),canonicalGraphDiagram(block)))
        return {status:'preserve-legacy-diagram'};
    }catch{return {status:'preserve-legacy-diagram'};}
    return {status:block.lessonGrid?'native-lesson-grid':'native-graph-or-tree'};
  }
  return {status:'preserve-legacy-diagram'};
}

const snapshot=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(!Array.isArray(snapshot))throw Error('Pass the published get_tutorials response as a JSON array.');
const ids=new Set(),entries=[],plans=[],counts={};
const db=new PGlite();
try{
for(const {body,revision} of snapshot){
  if(!body?.id||ids.has(body.id)||!Number.isInteger(revision))throw Error('Missing or duplicate public lesson revision.');
  ids.add(body.id);
  const positions=[];
  for(const [language,version] of [['mn',body],['en',body.translations?.en]]){
    if(!version)continue;
    for(const [section,s] of (version.sections??[]).entries()){
      for(const [index,block] of (s.blocks??[]).entries()){
        if(!['diagram','table','image'].includes(block.type))continue;
        const path=[...(language==='en'?['translations','en']:[]),'sections',section,'blocks',index];
        const {status,after}=classify(block);
        const classification=after&&protectedIds.has(body.id)?'protected-semantic-table':status;
        const key=counts[classification]??={mn:0,en:0};
        key[language]++;
        entries.push({id:body.id,revision,language,path,status:classification,sha256:hash(block)});
        if(after&&!protectedIds.has(body.id)){
          positions.push({path,beforeSha256:hash(block),afterSha256:hash(after),before:block,after});
        }
      }
    }
  }
  if(positions.length){
    const transformed=structuredClone(body);
    const replace=(target,path,expected,next)=>{
      const parent=path.slice(0,-1).reduce((obj,k)=>obj[k],target),key=path.at(-1);
      if(!isDeepStrictEqual(parent[key],expected))throw Error('Public source changed at '+body.id+'/'+path.join('/'));
      parent[key]=structuredClone(next);
    };
    for(const {path,before,after} of positions)replace(transformed,path,before,after);
    const afterSha256=hash(transformed),afterPgSha256=await pgBodyHash(db,transformed);
    for(const {path,before,after} of positions)replace(transformed,path,after,before);
    if(!isDeepStrictEqual(transformed,body))throw Error('Rollback mismatch at '+body.id);
    plans.push({id:body.id,revision,beforeSha256:hash(body),afterSha256,
      beforePgSha256:await pgBodyHash(db,body),afterPgSha256,positions});
  }
}
}finally{await db.close();}
process.stdout.write(JSON.stringify({format:1,publicLessons:ids.size,counts,entries,plans})+'\n');
