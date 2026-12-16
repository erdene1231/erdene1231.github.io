// Studio and tutorials share a diagram shape. Legacy graph-wide direction is
// read once per edge when writing the canonical explicit-direction format.
import {validateExtendedBlock} from './tutorial-blocks.js?v=168';
import {compactNativeLessonGrid} from './tutorial-native-grid.js?v=158';

const graphFields=new Set(['type','kind','caption','highlights','nodes','edges','edgeStyles','shapes','shapesOnly','artboard','connectors','groups','layerOrder','layers']);
const nodeFields=new Set(['id','label','x','y','color','textColor','labelSize','annotationSize','annotation','annotationColor','annotationDx','annotationDy','form','size','height','radius','fixed','fill','stroke','strokeWidth']);
const edgeFields=new Set(['label','hideLabel','color','labelDx','labelDy','labelSize','direction','width','arrowhead','arrowSize','curve']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export const isGraphDiagram=v=>object(v)&&v.type==='diagram'&&(v.kind==='graph'||v.kind==='tree');

export function canonicalGraphDiagram(block){
 if(!isGraphDiagram(block))throw Error('Граф эсвэл модны зураглал сонгоно уу.');
 // Reject invalid input rather than concealing it with a default or guessed ID.
 validateExtendedBlock(block);
 const out=structuredClone(block);
 const fallback=out.directed?'forward':'none';
 out.edgeStyles=out.edges.map((_,i)=>{
  const style=out.edgeStyles?.[i];
  return {...style,direction:style?.direction??fallback};
 });
 delete out.directed;
 validateExtendedBlock(out);
 return out;
}

function assertAllowed(items,fields,label){
 for(const [index,item] of items.entries()){
  const unsupported=Object.keys(item).filter(k=>!fields.has(k));
  if(unsupported.length)throw Error(label+' '+(index+1)+': '+unsupported.join(', '));
 }
}

// The private Graph Library has a stricter allowlist than a tutorial block.
// Preserve tutorial-only metadata *outside* the private document payload;
// reject unknown node/edge fields (rather than silently discarding them).
export function splitGraphForLibrary(block){
 const canonical=canonicalGraphDiagram(block);
 const document=Object.fromEntries(Object.entries(canonical).filter(([k])=>graphFields.has(k)));
 const tutorialFields=Object.fromEntries(Object.entries(canonical).filter(([k])=>!graphFields.has(k)));
 assertAllowed(document.nodes,nodeFields,'Дэмжигдээгүй оройн талбар');
 assertAllowed(document.edgeStyles,edgeFields,'Дэмжигдээгүй ирмэгийн талбар');
 const bytes=new TextEncoder().encode(JSON.stringify(document)).length;
 if(bytes>100000)throw Error('Графын хэмжээ 100KB-ээс ихгүй байна.');
 return {document,tutorialFields};
}

export function restoreTutorialGraph(document,tutorialFields={}){
 if(!object(tutorialFields)||Object.keys(tutorialFields).some(k=>graphFields.has(k)||k==='directed'))
  throw Error('Хичээлийн нэмэлт талбар графын агуулгыг давхардах ёсгүй.');
 const split=splitGraphForLibrary(document);
 if(Object.keys(split.tutorialFields).length)throw Error('Сангийн графт дэмжигдээгүй талбар байна.');
 return {...structuredClone(tutorialFields),...split.document};
}

// Keep the legacy estimate's treatment of prose and visual styles. Only omit
// direction encoding and empty per-edge styles, so equivalent drawings cost
// the same whether direction is inherited or materialized. Embedded picture
// bytes are not text; picture annotations still count.
export function graphIndependentReadingSize(sections){
 const comparable=sections.map(section=>{
  if(!Array.isArray(section.blocks)||!section.blocks.some(isGraphDiagram))return section;
  return {...section,blocks:section.blocks.map(block=>{
   if(!isGraphDiagram(block))return block;
   // A reviewed native semantic table has an exact legacy table projection.
   // Count that semantic content, not the extra Studio serialization fields,
   // so old/default and canonical readers keep the same reading estimate.
   if(block.lessonGrid?.kind==='table'){
    const table=compactNativeLessonGrid(block);
    if(table?.type==='table')return {...table,...(block.captionAbove===undefined?{}:{captionAbove:block.captionAbove}),...(block.caption===undefined?{}:{caption:block.caption})};
   }
   const {directed,edgeStyles,...copy}=block;
   if(Array.isArray(edgeStyles)){
    const styles=edgeStyles.map(style=>{
     if(!object(style))return style;
     const {direction,...rest}=style;return rest;
    }).filter(style=>!object(style)||Object.keys(style).length);
    if(styles.length)copy.edgeStyles=styles;
   }else if(Object.hasOwn(block,'edgeStyles'))copy.edgeStyles=edgeStyles;
   if(Array.isArray(copy.shapes)&&copy.shapes.some(shape=>shape?.type==='image')){
    copy.shapes=copy.shapes.map(shape=>{
     if(shape?.type!=='image')return shape;
     const {src,...annotation}=shape;
     return annotation;
    });
   }
   return copy;
  })};
 });
 return JSON.stringify(comparable).length;
}
