// Offline conservative classification, NOT a migration authorization. v150
// validated integer canvas heights 100..1000. Keep the broader v151+ geometry
// plan for review but never mistake its padded / short / fractional cases for
// old-reader candidates.
import {isDeepStrictEqual} from 'node:util';
import {planGraphHeight,artboardDimensions,canvasGeometrySpan} from '../graph-height.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';

const own=(value,key)=>value!=null&&Object.hasOwn(value,key);
// The publication candidate subset is deliberately narrower than v150's
// supported editor schema: only the simple topology surface proven by the
// exact old/current reader comparisons, not arbitrary drawings/connectors.
const candidateGraphFields=new Set(['type','kind','key','caption','highlights','directed','nodes','edges','edgeStyles','artboard']);
const oldBoardFields=new Set(['width','height','font','fontSize']);
const oldNodeFields=new Set(['id','label','x','y','color','textColor','labelSize','annotationSize','annotation',
  'annotationColor','annotationDx','annotationDy','form','size','height','radius']);
const oldEdgeFields=new Set(['label','color','labelDx','labelDy','labelSize','direction','width','arrowhead','arrowSize','curve']);
const allowed=(value,fields)=>value&&Object.keys(value).every(key=>fields.has(key));
export const LEGACY_ARTBOARD_GATE=Object.freeze({
  baseline:'v150 (a91afab)',
  meaning:'Structural candidate only, not permission to modify a lesson.',
  requires:['Old/current browser reader parity at the exact candidate geometry.',
    'Whole published lesson revision and source hash unchanged; confirm no active draft on the owner side.',
    'Explicit owner approval and separate reversible migration batch.']
});
export const deferArtboard=(reasonCode,reason)=>({status:'deferred',reasonCode,reason});
const safeArtboard=()=>({status:'legacy-safe-candidate',reasonCode:'exact-v150-schema-and-geometry',
  reason:'Only one integer heightUnits field is added, and v150/current design-pixel geometry and authored fields are unchanged.'});
const v150Height=height=>Number.isInteger(height)&&height>=100&&height<=1000;
const malformed=()=>({
  plan:{kind:'blocked',heightUnits:null,reason:'Invalid diagram or geometry; preserve original.'},
  projection:null,
  compatibility:deferArtboard('malformed-diagram','Source or planned diagram does not pass complete current validation.')
});

export function inspectArtboardCompatibility(before,{protectedSource=false}={}){
  const span=before?.artboard?canvasGeometrySpan(before.artboard):null;
  let plan,projection;
  const failed=()=>({...malformed(),span,...(protectedSource?{compatibility:deferArtboard('protected-source','Protected lesson; reader-only review, no candidate publication.')}: {})});
  try{
    if(!before||before.type!=='diagram'||!validateExtendedBlock(before))return failed();
    plan=planGraphHeight(before);
    projection=compactNativeLessonGrid(before);
    if(['exact','padded'].includes(plan.kind)&&(!plan.document||!validateExtendedBlock(plan.document)))return failed();
  }catch{return failed();}
  const result=compatibility=>({plan,projection,span,compatibility});
  const defer=(code,reason)=>result(deferArtboard(code,reason));
  if(protectedSource)return defer('protected-source','Protected lesson; reader-only review, no candidate publication.');
  if(own(before,'lessonGrid')||own(before,'segmentTree')||projection)
    return defer('semantic-projection','Reader projection has authored semantics that must not be changed by artboard normalization.');
  if(own(before,'layers'))
    return defer('managed-layers','Managed layer visibility/locking is not represented by the v150 reader.');
  if(Array.isArray(before.nodes)&&before.nodes.some(n=>own(n,'fixed')))
    return defer('fixed-vertices','Explicit vertex pin state is outside the v150 authoring contract.');
  if(own(before,'shapesOnly')||own(before,'groups')||own(before,'layerOrder'))
    return defer('authored-visibility-or-stack','Deliberately defer explicit topology visibility and paint stacks/groups until separately verified.');
  if(own(before,'shapes')||own(before,'connectors'))
    return defer('non-topology-drawing','Native shapes and connectors are outside the strictly reviewed simple topology candidate subset.');
  if(plan.kind==='legacy-responsive')
    return defer('legacy-responsive','No fixed design-pixel aspect can be reproduced at all legacy viewports.');
  if(plan.kind==='canonical'){
    if(!v150Height(plan.heightUnits))
      return defer('existing-v150-incompatible-height','Existing heightUnits is not an integer in the v150 range; no automatic rewrite.');
    return defer('already-canonical','An existing unit-height artboard is unchanged; not a normalization candidate.');
  }
  if(plan.kind==='padded')
    return defer('padding-required','Changing the outer canvas height requires padding; the v150 reader cannot accept the short target.');
  if(plan.kind!=='exact'||!plan.document)
    return defer('planner-blocked',plan.reason??'No lossless artboard normalization was planned.');
  if(!Number.isFinite(plan.heightUnits)||plan.heightUnits<100||plan.heightUnits>1000)
    return defer('height-outside-v150-range','Exact aspect is outside the v150 100–1000 heightUnits range.');
  if(!Number.isInteger(plan.heightUnits))
    return defer('fractional-height','Exact aspect is fractional; v150 requires integer heightUnits.');
  if(!allowed(before,candidateGraphFields)||!allowed(before.artboard,oldBoardFields)||!before.nodes.every(n=>allowed(n,oldNodeFields))||
    (before.edgeStyles??[]).some(e=>!allowed(e,oldEdgeFields)))
    return defer('unknown-legacy-fields','Authored fields outside the verified v150 native reader surface require individual review.');
  // Adding a height field may not change other artwork or metadata. Compare
  // both complete source shapes and actual rendered design-pixel dimensions
  // without rounding/tolerance. Within the v150 integer schema, this also
  // preserves the viewBox, physical font scale, edge ports and path geometry.
  if(own(before.artboard,'heightUnits'))return defer('planner-blocked','Source is not a legacy fixed artboard.');
  const after=plan.document,rest=structuredClone(after);delete rest.artboard.heightUnits;
  const old=artboardDimensions(before.artboard),next=artboardDimensions(after.artboard);
  if(!isDeepStrictEqual(before,rest)||!isDeepStrictEqual(old,next)||
    after.artboard.heightUnits!==plan.heightUnits||!v150Height(after.artboard.heightUnits))
    return defer('geometry-or-field-change','The planned result changes more than one exact, old-reader-compatible height field.');
  return result(safeArtboard());
}

// The generator passes the actual reviewed before/after pair. Never accept a
// caller-supplied height alone, approximate equality, or extra field edits.
export function classifyArtboardReaderCompatibility(before,after,options={}){
  const {plan,compatibility}=inspectArtboardCompatibility(before,options);
  if(compatibility.status!=='legacy-safe-candidate')return compatibility;
  try{
    if(!isDeepStrictEqual(after,plan.document)||!validateExtendedBlock(after))
      return deferArtboard('candidate-mismatch','The proposed block is not the exact reviewed one-field normalization.');
  }catch{return deferArtboard('candidate-mismatch','The proposed block is not a valid exact normalization.');}
  return compatibility;
}
