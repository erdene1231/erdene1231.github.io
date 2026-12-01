// Offline only. Redraw public tutorial visual blocks without changing text,
// topology, identity or original source bytes. External QA and revision-CAS
// publication are separate; this tool never accesses an account or database.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {asTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid,markNativeLessonGrid} from '../tutorial-native-grid.js';
import {splitGraphForLibrary,restoreTutorialGraph,canonicalGraphDiagram} from '../graph-format.js';
import {scaleEdgeCurve} from '../graph-edge-curves.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {validateTutorial} from '../tutorial-model.js';
import {graphPoint} from '../graph-studio-layout.js';

const font='serif';
const clone=v=>structuredClone(v);
const byWidth=(v)=>Math.round(v*1e8)/1e8;
const comparableGrid=block=>Object.fromEntries(Object.entries(block).filter(([k,v])=>
  k!=='key'&&k!=='caption'&&!(k==='highlights'&&Array.isArray(v)&&!v.length)));

function fitPlain(s,point){
 if(s.type==='path')return {...s,points:s.points.map(p=>{
   const q={...p};
   for(const k of ['','i','o'])if(Object.hasOwn(p,k+'x')){
     q[k+'x']=point(p[k+'x']);q[k+'y']=point(p[k+'y']);
   }
   return q;
 })};
 if(s.type==='line'||s.type==='brace')return {...s,x1:point(s.x1),x2:point(s.x2),y1:point(s.y1),y2:point(s.y2)};
 return {...s,x:point(s.x),y:point(s.y),...(s.w===undefined?{}:{w:byWidth(s.w*.8),h:byWidth(s.h*.8)})};
}

export function redrawTutorialDiagram(src){
 try {
  validateExtendedBlock(src);
  let dst,work;
  if(src.segmentTree)return {reason:'Interactive diagram requires its own native Studio representation'};
  if(src.kind==='array'||src.kind==='dp'){
   const table=asTable(src);
   if(!table)return {reason:'Legacy grid is not losslessly projected yet'};
   // Keep legacy table markup/intrinsic overflow for assistive technology;
   // the graphic itself now lives in an editable native Studio document.
   dst=markNativeLessonGrid({...canonicalGraphDiagram(table),artboard:{...table.artboard,font}},src);
   const compact=compactNativeLessonGrid(dst);
   if(!compact||!isDeepStrictEqual(comparableGrid(compact),comparableGrid(src)))return {reason:'Legacy grid exact projection differs'};
   work='legacy-grid';
  }else if(src.kind==='graph'||src.kind==='tree'){
   const scene=canonicalGraphDiagram(src);
   if(scene.artboard){
    dst={...scene,artboard:{...scene.artboard,font}};
    if(scene.lessonGrid){
     if(!compactNativeLessonGrid(scene)||!isDeepStrictEqual(compactNativeLessonGrid(scene),compactNativeLessonGrid(dst)))
      return {reason:'Native grid compact rendering must be preserved'};
     work='existing-native-grid';
    }else work='existing-artboard';
   }else{
    // Match positioning conventions of the old HTML graph at its 600×320
    // design reference. The new artwork uses a single width-relative frame.
    const inset=!!src.shapes?.length||src.nodes.some(n=>[n.x,n.y].some(n=>n<5||n>95));
    const point=x=>inset?byWidth(10+x*.8):x;
    const nodes=scene.nodes.map((n,i)=>{
     const {x,y}=graphPoint(n,i,scene.nodes.length);
     const pill=n.form===undefined&&n.size===undefined&&n.height===undefined?
       {form:'rect',size:Math.max(36,Math.min(200,[...n.label].length*7.2+22)),height:36,radius:18}:null;
     return {...n,...pill,x:point(x),y:point(y)};
    });
    const styles=inset?scene.edgeStyles.map(e=>e.curve?{...e,curve:scaleEdgeCurve(e.curve,.8,.8)}:e):scene.edgeStyles;
    dst={...scene,nodes,edgeStyles:styles,artboard:{width:600,height:320,font,fontSize:14},
      ...(inset&&scene.shapes?.length?{shapes:scene.shapes.map(s=>fitPlain(s,point))}:{})};
    work='responsive-graph';
   }
  }else return {reason:'Unrecognized diagram type'};
  validateExtendedBlock(dst);
  const {document,tutorialFields}=splitGraphForLibrary(dst);
  if(!isDeepStrictEqual(restoreTutorialGraph(document,tutorialFields),dst))return {reason:'Graph Library round trip differs'};
  return isDeepStrictEqual(dst,src)?{kind:'already-native',document:dst}:{kind:work,document:dst};
 }catch(error){return {reason:error.message};}
}

export function tutorialRedrawReview(snapshot){
 if(!Array.isArray(snapshot))throw Error('Pass a raw published canonical get_tutorials response.');
 const ids=new Set(),counts={},exceptions=[],lessons=[];
 for(const {body,revision} of snapshot){
  if(!body?.id||ids.has(body.id)||!Number.isInteger(revision)||revision<1)throw Error('Invalid source tutorial revision.');
  ids.add(body.id);const clean=clone(body),changes=[];
  const editions=[['mn',body,clean,[]],...Object.entries(body.translations??{}).map(([k,v])=>[k,v,clean.translations[k],['translations',k]])];
  for(const [language,source,target,root] of editions){
   for(const [i,section] of (source.sections??[]).entries())for(const [j,block] of (section.blocks??[]).entries()){
    if(block.type!=='diagram')continue;
    const result=redrawTutorialDiagram(block),path=[...root,'sections',i,'blocks',j];
    counts[result.kind??'held']=(counts[result.kind??'held']??0)+1;
    if(!result.document){exceptions.push({id:body.id,language,path,reason:result.reason});continue;}
    if(result.kind==='already-native')continue;
    target.sections[i].blocks[j]=result.document;
    changes.push({path,kind:result.kind,source:block,document:result.document});
   }
  }
  if(changes.length){
   try{validateTutorial(clean);}catch(error){
    exceptions.push({id:body.id,reason:'Complete lesson validation: '+error.message});
    continue;
   }
   const inverse=clone(clean);
   for(const change of changes){
    const parent=change.path.slice(0,-1).reduce((v,k)=>v[k],inverse);parent[change.path.at(-1)]=change.source;
   }
   if(!isDeepStrictEqual(inverse,body))throw Error('Unexpected nonvisual change in '+body.id);
   lessons.push({id:body.id,revision,changes});
  }
 }
 return {format:1,mode:'offline-review',publicLessons:ids.size,counts,exceptions,lessons};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));
 process.stdout.write(JSON.stringify(tutorialRedrawReview(doc))+'\n');
}
