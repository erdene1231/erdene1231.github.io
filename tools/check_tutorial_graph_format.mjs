// Offline preview only. No database clients, credentials, or publication calls.
// node tools/check_tutorial_graph_format.mjs PUBLIC_GET_TUTORIALS.json [--preview FILE] [--report FILE]
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {canonicalGraphDiagram,isGraphDiagram,splitGraphForLibrary,restoreTutorialGraph,graphIndependentReadingSize} from '../graph-format.js';
import {edgeMode,edgeRoutes} from '../graph-edge-routes.js';
import {graphPoint} from '../graph-studio-layout.js';
import {validateTutorial} from '../tutorial-model.js';

const bytes=v=>Buffer.byteLength(JSON.stringify(v));
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?
 Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const digest=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
const add=(record,key,n=1)=>record[key]=(record[key]??0)+n;
const pointer=path=>path.map(k=>'/'+String(k).replaceAll('~','~0').replaceAll('/','~1')).join('');
const has=(value,key)=>Object.hasOwn(value,key);

function* graphsIn(value,path=[]){
 if(isGraphDiagram(value)){yield {path,block:value};return;}
 if(value&&typeof value==='object'){
  for(const [key,child] of Object.entries(value))yield* graphsIn(child,[...path,key]);
 }
}
function graphLocale(path){
 if(path.length===6&&path[0]==='translations'&&path[1]==='en'&&path[2]==='sections'&&path[4]==='blocks')return 'en';
 if(path.length===4&&path[0]==='sections'&&path[2]==='blocks')return 'mn';
 return null;
}
function at(root,path){return path.reduce((v,key)=>v[key],root);}
function write(root,path,value){at(root,path.slice(0,-1))[path.at(-1)]=value;}
function assertConversion(before,after){
 const {directed,edgeStyles,...orig}=before,{edgeStyles:newStyles,...rest}=after;
 assert.deepEqual(rest,orig,'Non-direction diagram fields changed');
 assert.equal(newStyles.length,before.edges.length,'Missing explicit edge styles');
 newStyles.forEach((style,i)=>{
  const {direction,...unchanged}=style,{direction:originalDirection,...existing}=edgeStyles?.[i]??{};
  assert.deepEqual(unchanged,existing,'Edge weight/style metadata changed');
  if(originalDirection!==undefined)assert.equal(direction,originalDirection,'Explicit mode changed');
  assert.equal(edgeMode(after,i),edgeMode(before,i),'Effective edge direction changed');
 });
 // Both diagrams use the same nodes and edge order. Explicitly compare drawn
 // paths on desktop and mobile to catch loop/parallel routing regressions.
 for(const [w,h] of [[800,450],[360,400]]){
  const points=doc=>doc.nodes.map((n,i)=>{
   const {x,y}=graphPoint(n,i,doc.nodes.length);return {x:x*w/100,y:y*h/100,rx:18};
  });
  assert.deepEqual(edgeRoutes(after,points(after)),edgeRoutes(before,points(before)),'Edge geometry changed');
 }
 assert.deepEqual(canonicalGraphDiagram(after),after,'Conversion is not idempotent');
}

function intersection(a,b){
 let count=0;for(const [key,n] of a)count+=Math.min(n,b.get(key)??0);return count;
}
function signatures(b){
 const copy=canonicalGraphDiagram(b),{caption,key,...visual}=copy;
 // English may translate text, but must keep its own occurrence and metadata.
 const geometry={kind:b.kind,nodes:b.nodes.map(({id,x,y})=>({id,x,y})),edges:b.edges,directions:visual.edgeStyles.map(s=>s.direction)};
 return {exact:digest(copy),visualIgnoringCaption:digest(visual),geometry:digest(geometry)};
}

export function previewTutorialGraphCorpus(rows){
 if(!Array.isArray(rows))throw Error('Expected get_tutorials array');
 const report={
  tutorials:rows.length,affectedTutorials:0,graphOccurrences:0,changedGraphs:0,unchangedGraphs:0,
  alreadyEditable:0,libraryRoundTrips:0,occurrencesByLanguage:{},occurrencesByKind:{},legacyDefault:{},
  edgeStyleBlocks:0,explicitDirections:0,materializedDirections:0,edgesByDirection:{},
  supportedKeys:{block:{},node:{},edgeStyle:{}},unknownLibraryKeys:{},unsupportedLocations:[],
  translationPairs:{exact:0,visualIgnoringCaption:0,geometry:0},alteredReaderEstimate:[],
  invalidTutorials:[],invalidGraphs:[],inputHash:digest(rows),outputHash:null,changes:[],
 };
 const ids=new Set(),out=[];
 for(const row of rows){
  if(!row?.body||typeof row.body.id!=='string'||!Number.isSafeInteger(row.revision)||row.revision<1||ids.has(row.body.id))
   throw Error('Invalid or duplicate get_tutorials row identity/revision');
  const {body}=row,id=body.id;ids.add(id);
  const next=structuredClone(row),updated=next.body;
  let changed=0,found=0;
  const changes=[],dedup={mn:{exact:new Map(),visualIgnoringCaption:new Map(),geometry:new Map()},en:{exact:new Map(),visualIgnoringCaption:new Map(),geometry:new Map()}};
  try{validateTutorial(body);}catch(err){report.invalidTutorials.push({id,phase:'input',error:err.message});}
  for(const {path,block} of graphsIn(body)){
   const location=pointer(path),locale=graphLocale(path);
   report.graphOccurrences++;
   if(!locale){report.unsupportedLocations.push({id,path:location});continue;}
   found++;add(report.occurrencesByLanguage,locale);add(report.occurrencesByKind,block.kind);
   add(report.legacyDefault,has(block,'directed')?String(block.directed):'absent');
   if(has(block,'edgeStyles'))report.edgeStyleBlocks++;
   const keys=report.supportedKeys;
   Object.keys(block).forEach(k=>add(keys.block,k));
   try{
    const converted=canonicalGraphDiagram(block);
    report.alreadyEditable++;
    block.nodes.forEach(n=>Object.keys(n).forEach(k=>add(keys.node,k)));
    block.edgeStyles?.forEach(s=>Object.keys(s).forEach(k=>add(keys.edgeStyle,k)));
    for(const [i,style] of converted.edgeStyles.entries()){
     add(report.edgesByDirection,style.direction);
     if(block.edgeStyles?.[i]?.direction===undefined)report.materializedDirections++;
     else report.explicitDirections++;
    }
    assertConversion(block,converted);
    const {document,tutorialFields}=splitGraphForLibrary(converted);
    Object.keys(tutorialFields).filter(k=>k!=='key').forEach(k=>add(report.unknownLibraryKeys,k));
    assert.deepEqual(restoreTutorialGraph(document,tutorialFields),converted,'Library projection lost data');
    report.libraryRoundTrips++;
    for(const [key,signature] of Object.entries(signatures(block))){
     const counts=dedup[locale][key];counts.set(signature,(counts.get(signature)??0)+1);
    }
    if(digest(converted)!==digest(block)){
     changed++;changes.push(location);write(updated,path,converted);
    }
   }catch(err){report.invalidGraphs.push({id,path:location,error:err.message});}
  }
  if(found)report.affectedTutorials++;
  for(const k of Object.keys(report.translationPairs))report.translationPairs[k]+=intersection(dedup.mn[k],dedup.en[k]);
  report.changedGraphs+=changed;report.unchangedGraphs+=found-changed;
  if(changed){
   // Ensure exactly the intended blocks changed, not keys, translations, or
   // metadata elsewhere. Revisions remain untouched in this file preview.
   const reverted=structuredClone(updated);
   for(const {path,block} of graphsIn(body))if(changes.includes(pointer(path)))write(reverted,path,block);
   assert.deepEqual(reverted,body,'Unrelated tutorial content changed');
   try{validateTutorial(updated);}catch(err){report.invalidTutorials.push({id,phase:'preview',error:err.message});}
   for(const language of ['mn','en']){
    const sectionList=t=>language==='mn'?t.sections:t.translations?.en?.sections;
    const readingSize=t=>graphIndependentReadingSize(sectionList(t)??[]);
    assert.equal(readingSize(body),readingSize(updated),'Direction encoding changed graph-independent reading size');
    const estimate=t=>Math.max(10,Math.round(JSON.stringify(sectionList(t)??[]).length/1500));
    const from=estimate(body),to=estimate(updated);
    if(from!==to)report.alteredReaderEstimate.push({id,language,from,to});
   }
   report.changes.push({id,revision:row.revision,beforeHash:digest(body),afterHash:digest(updated),blockPaths:changes,
    beforeBodyBytes:bytes(body),afterBodyBytes:bytes(updated)});
  }
  out.push(next);
 }
 report.outputHash=digest(out);
 report.blocked=Boolean(report.invalidTutorials.length||report.invalidGraphs.length||report.unsupportedLocations.length);
 return {report,preview:out};
}

async function main(){
 const [input,...args]=process.argv.slice(2);
 if(!input||args.length%2||args.some((k,i)=>i%2===0&&!['--preview','--report'].includes(k)))
  throw Error('Usage: node tools/check_tutorial_graph_format.mjs PUBLIC_GET_TUTORIALS.json [--preview FILE] [--report FILE]');
 const {report,preview}=previewTutorialGraphCorpus(JSON.parse(await readFile(input,'utf8')));
 const destinations=args.filter((_,i)=>i%2===1);
 if(destinations.length!==new Set(destinations).size)throw Error('Report and preview must be separate files');
 for(let i=0;i<args.length;i+=2){
  const [kind,dest]=args.slice(i,i+2);
  if(kind==='--preview'&&report.blocked)continue;
  // Exclusive creation prevents overwriting the original snapshot or an
  // existing preview even when an alias or symlink is supplied.
  await writeFile(dest,JSON.stringify(kind==='--preview'?preview:report,null,2)+'\n',{flag:'wx'});
 }
 const {changes,alteredReaderEstimate,...summary}=report;
 console.log(JSON.stringify({...summary,previewBodies:changes.length,readerEstimateChanges:alteredReaderEstimate.length},null,2));
 if(report.blocked)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
